import json
import os
import uuid
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from livekit import api as lk_api
from pydantic import BaseModel

from oet_assessor import grade_writing_letter

load_dotenv()

app = FastAPI(title="OET Nursing Mastery API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ROLEPLAYS_PATH = Path(__file__).parent / "data" / "roleplays.json"
ROLEPLAYS = json.loads(ROLEPLAYS_PATH.read_text())


class SpeakingSessionRequest(BaseModel):
    roleplay_id: str
    candidate_name: str = "Candidate"


class WritingGradeRequest(BaseModel):
    recipient: str
    case_notes: str
    letter_text: str


@app.get("/api/roleplays")
def list_roleplays():
    # Never leak the hidden interlocutor_card to the frontend
    return [
        {
            "id": r["id"],
            "title": r["title"],
            "setting": r["setting"],
            "candidate_card": r["candidate_card"],
        }
        for r in ROLEPLAYS
    ]


@app.post("/api/speaking/token")
async def create_speaking_token(req: SpeakingSessionRequest):
    if not any(r["id"] == req.roleplay_id for r in ROLEPLAYS):
        raise HTTPException(status_code=404, detail="Roleplay not found")

    room_name = f"oet-{req.roleplay_id}-{uuid.uuid4().hex[:8]}"
    metadata = json.dumps({"roleplay_id": req.roleplay_id})

    lk = lk_api.LiveKitAPI(
        url=os.environ["LIVEKIT_URL"],
        api_key=os.environ["LIVEKIT_API_KEY"],
        api_secret=os.environ["LIVEKIT_API_SECRET"],
    )
    try:
        await lk.room.create_room(
            lk_api.CreateRoomRequest(name=room_name, metadata=metadata)
        )
        await lk.agent_dispatch.create_dispatch(
            lk_api.CreateAgentDispatchRequest(
                agent_name="oet-interlocutor", room=room_name, metadata=metadata
            )
        )
    finally:
        await lk.aclose()

    token = (
        lk_api.AccessToken(
            os.environ["LIVEKIT_API_KEY"], os.environ["LIVEKIT_API_SECRET"]
        )
        .with_identity(f"nurse-{uuid.uuid4().hex[:6]}")
        .with_name(req.candidate_name)
        .with_grants(lk_api.VideoGrants(room_join=True, room=room_name))
        .to_jwt()
    )

    return {
        "livekit_url": os.environ["LIVEKIT_URL"],
        "token": token,
        "room_name": room_name,
    }


@app.post("/api/writing/grade")
async def grade_writing(req: WritingGradeRequest):
    result = await grade_writing_letter(req.case_notes, req.recipient, req.letter_text)
    return result.model_dump()
    from mock_generator import MOCKS_DIR, generate_listening_mock, generate_reading_mock

@app.get("/api/mocks/{mock_type}")
def list_generated_mocks(mock_type: str):
    prefix = f"{mock_type}_"
    files = sorted(MOCKS_DIR.glob(f"{prefix}*.json"), reverse=True)
    return [json.loads(f.read_text()) for f in files]

@app.post("/api/mocks/generate/reading")
async def trigger_reading_mock(topic: str = "Post-Operative Pain & Opioid Stewardship", article_url: str | None = None):
    mock = await generate_reading_mock(topic=topic, article_url=article_url)
    return mock.model_dump()

@app.post("/api/mocks/generate/listening")
async def trigger_listening_mock(synthesize_audio: bool = True):
    mock = await generate_listening_mock(synthesize_audio=synthesize_audio)
    return mock.model_dump()
