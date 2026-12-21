import asyncio
import json
import logging
import re
import time
from pathlib import Path
from dotenv import load_dotenv

from livekit.agents import Agent, AgentServer, AgentSession, JobContext, cli
from livekit.plugins import deepgram, openai, silero

from oet_assessor import grade_speaking_session

load_dotenv()
logger = logging.getLogger("oet-speaking-agent")

ROLEPLAYS_PATH = Path(__file__).parent / "data" / "roleplays.json"
ROLEPLAYS = {r["id"]: r for r in json.loads(ROLEPLAYS_PATH.read_text())}
FILLER_REGEX = re.compile(r"\b(um+|uh+|er+|erm+|ah+|like)\b", re.IGNORECASE)
CONSULTATION_SECONDS = 300  # Official 5-minute OET Speaking roleplay


def build_interlocutor_prompt(roleplay: dict) -> str:
    ic = roleplay["interlocutor_card"]
    return f"""
You are an OET Nursing Speaking Interlocutor playing {ic['patient_name']} (age {ic['age']}).
SETTING: {roleplay['setting']}
PERSONA: {ic['persona']}

HIDDEN CONCERNS (withhold until the nurse asks open-ended questions or explores your feelings):
- {chr(10).join('- ' + c for c in ic['hidden_concerns'])}

JARGON TRIGGERS (if the nurse says any of these without plain English, act puzzled and ask what it means):
{', '.join(ic['jargon_triggers'])}

RESISTANCE RULE:
{ic['resistance_rule']}

STRICT ROLEPLAY RULES:
1. Stay 100% in character for the entire 5-minute consultation. Never coach, praise, or break character.
2. Keep spoken responses natural and concise (1-3 sentences). Do not dump all background facts at once.
3. Never use markdown, bullet points, or stage directions—your output goes directly to TTS audio.
""".strip()


class OETInterlocutorAgent(Agent):
    def __init__(self, roleplay: dict):
        super().__init__(instructions=build_interlocutor_prompt(roleplay))


server = AgentServer()


@server.rtc_session(agent_name="oet-interlocutor")
async def entrypoint(ctx: JobContext):
    await ctx.connect()

    # Read roleplay_id from room metadata (fallback to first roleplay)
    meta = json.loads(ctx.room.metadata or "{}")
    roleplay_id = meta.get("roleplay_id", next(iter(ROLEPLAYS)))
    roleplay = ROLEPLAYS.get(roleplay_id, next(iter(ROLEPLAYS.values())))

    transcript: list[dict] = []
    start_ts = time.monotonic()
    last_speaker_ts = start_ts
    nurse_words = 0
    filler_count = 0
    lecture_penalties = 0  # Turns > 110 words (~45s monologue without chunk-and-check)
    graded_flag = False

    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(model="nova-3", language="en"),
        llm=openai.LLM.with_groq(model="llama-3.3-70b-versatile", temperature=0.6),
        tts=deepgram.TTS(model=roleplay.get("tts_voice", "aura-2-draco-en")),
    )

    @session.on("conversation_item_added")
    def on_item_added(event):
        nonlocal last_speaker_ts, nurse_words, filler_count, lecture_penalties
        msg = event.item
        text = (msg.text_content or "").strip()
        if not text:
            return

        now = time.monotonic()
        elapsed = round(now - start_ts, 1)
        turn_duration = round(now - last_speaker_ts, 1)
        last_speaker_ts = now

        speaker = "nurse_candidate" if msg.role == "user" else "patient_interlocutor"
        transcript.append({"t_sec": elapsed, "speaker": speaker, "text": text})

        if speaker == "nurse_candidate":
            words = len(text.split())
            nurse_words += words
            filler_count += len(FILLER_REGEX.findall(text))
            if words > 110 or turn_duration > 45:
                lecture_penalties += 1

    async def run_post_call_assessment():
        nonlocal graded_flag
        if graded_flag or len(transcript) < 2:
            return
        graded_flag = True

        total_minutes = max((time.monotonic() - start_ts) / 60.0, 0.25)
        telemetry = {
            "duration_seconds": round(time.monotonic() - start_ts, 1),
            "candidate_total_words": nurse_words,
            "approx_candidate_wpm": round(nurse_words / total_minutes, 1),
            "filler_word_count": filler_count,
            "monologue_lecture_flags": lecture_penalties,
        }

        logger.info("Grading OET Speaking session (%s turns)...", len(transcript))
        assessment = await grade_speaking_session(roleplay, transcript, telemetry)
        payload = json.dumps(
            {
                "assessment": assessment.model_dump(),
                "telemetry": telemetry,
                "transcript": transcript,
            }
        ).encode("utf-8")

        try:
            await ctx.room.local_participant.publish_data(
                payload, reliable=True, topic="oet_scorecard"
            )
        except Exception as exc:
            logger.warning("Could not push scorecard to room (client may have left): %s", exc)

    # Allow frontend to click "End & Grade Early" via LiveKit data packet
    @ctx.room.on("data_received")
    def on_data(packet):
        if packet.topic == "oet_control" and packet.data.decode("utf-8") == "END_AND_GRADE":
            asyncio.create_task(run_post_call_assessment())

    ctx.add_shutdown_callback(run_post_call_assessment)

    await session.start(room=ctx.room, agent=OETInterlocutorAgent(roleplay))

    # Official 5-minute hard bell
    async def five_minute_bell():
        await asyncio.sleep(CONSULTATION_SECONDS)
        await session.say(
            "Thank you, nurse. That is the end of the five-minute role play. Please wait while your assessment is generated.",
            allow_interruptions=False,
        )
        await run_post_call_assessment()

    asyncio.create_task(five_minute_bell())

    # Natural patient opening prompt (waits briefly or greets as if sitting on ward bed)
    await session.generate_reply(
        instructions="Give a brief, realistic 1-sentence patient opening acknowledging the nurse walking up to your bedside."
    )


if __name__ == "__main__":
    cli.run_app(server)
