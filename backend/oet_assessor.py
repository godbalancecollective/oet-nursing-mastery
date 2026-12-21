import json
import os
from typing import List, Literal
from groq import AsyncGroq
from pydantic import BaseModel, Field

groq_client = AsyncGroq(api_key=os.environ.get("GROQ_API_KEY"))
ASSESSOR_MODEL = "llama-3.3-70b-versatile"


class CriterionScore(BaseModel):
    name: str
    score: float
    max_score: float
    evidence: str
    upgrade_tip: str


class QuoteRewrite(BaseModel):
    original_quote: str
    issue: str
    grade_a_rewrite: str


class SpeakingAssessment(BaseModel):
    estimated_oet_score: int = Field(..., ge=0, le=500, description="OET 0-500 scale in increments of 10")
    grade: Literal["A", "B", "C+", "C", "D", "E"]
    exam_ready_400_plus: bool
    linguistic_criteria: List[CriterionScore]   # 4 criteria, 0-6 each
    clinical_criteria: List[CriterionScore]     # 5 criteria, 0-3 each
    lecture_penalties_detected: int
    robotic_template_warning: bool
    quote_rewrites: List[QuoteRewrite]
    action_plan: str


class WritingAssessment(BaseModel):
    estimated_oet_score: int = Field(..., ge=0, le=500)
    grade: Literal["A", "B", "C+", "C", "D", "E"]
    exam_ready_400_plus: bool
    word_count: int
    criteria: List[CriterionScore]              # Purpose (0-3) + 5 others (0-7)
    missing_critical_facts: List[str]
    irrelevant_noise_included: List[str]
    corrected_sentences: List[QuoteRewrite]


SPEAKING_ASSESSOR_SYSTEM = """
You are a Senior OET Nursing Speaking Assessor calibrating strictly for Grade A (450-500) so the candidate clears Grade B (350+) safely.

Score ALL 9 official OET criteria:
A. LINGUISTIC CRITERIA (max_score: 6.0 each; 5.0 = Grade B, 6.0 = Grade A):
   1. Intelligibility
   2. Fluency
   3. Appropriateness of Language (warm register, translating jargon into lay English)
   4. Resources of Grammar and Expression
B. CLINICAL COMMUNICATION CRITERIA (max_score: 3.0 each; 2.0 = Grade B, 3.0 = Grade A):
   1. Relationship Building
   2. Understanding & Incorporating Patient's Perspective
   3. Providing Structure (signposting & summarizing)
   4. Information Gathering (open-to-closed questioning, avoiding leading questions)
   5. Information Giving (checking prior knowledge, chunk-and-check, teach-back)

RULES:
- Do NOT penalize running out of time before finishing every task bullet (official OET rule).
- DO penalize unexplained medical jargon, robotic memorized templates, or monologues > 45 seconds without checking patient understanding.
- Quote 3 to 5 EXACT utterances from the candidate's transcript and rewrite each to Grade A nursing phrasing.
- Return ONLY valid JSON matching the exact schema provided.
"""


async def grade_speaking_session(
    roleplay: dict,
    transcript: list[dict],
    telemetry: dict,
) -> SpeakingAssessment:
    payload = {
        "candidate_card": roleplay["candidate_card"],
        "interlocutor_card": roleplay["interlocutor_card"],
        "transcript": transcript,
        "telemetry": telemetry,
        "required_json_schema": SpeakingAssessment.model_json_schema(),
    }

    response = await groq_client.chat.completions.create(
        model=ASSESSOR_MODEL,
        temperature=0.15,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SPEAKING_ASSESSOR_SYSTEM},
            {"role": "user", "content": json.dumps(payload, indent=2)},
        ],
    )
    raw = json.loads(response.choices[0].message.content)
    return SpeakingAssessment.model_validate(raw)


WRITING_ASSESSOR_SYSTEM = """
You are a Senior OET Nursing Writing Assessor grading referral/discharge/transfer letters strictly against the 6 official OET criteria:
1. Purpose (max_score: 3.0)
2. Content (max_score: 7.0)
3. Conciseness & Clarity (max_score: 7.0)
4. Genre & Style (max_score: 7.0)
5. Organisation & Layout (max_score: 7.0)
6. Language (max_score: 7.0)

Benchmark: 350 = Grade B (Purpose 2/3, others 5/7). System Ready Gate: 400+ (Purpose 3/3, others 6+/7).
Explicitly list:
- missing_critical_facts: clinically essential case-note details omitted for the target reader.
- irrelevant_noise_included: irrelevant dates, normal routine vitals, or off-audience history that hurt Conciseness & Clarity.
Return ONLY valid JSON matching the exact schema provided.
"""


async def grade_writing_letter(case_notes: str, recipient: str, letter_text: str) -> WritingAssessment:
    word_count = len(letter_text.strip().split())
    payload = {
        "target_recipient": recipient,
        "case_notes": case_notes,
        "candidate_letter": letter_text,
        "measured_word_count": word_count,
        "required_json_schema": WritingAssessment.model_json_schema(),
    }

    response = await groq_client.chat.completions.create(
        model=ASSESSOR_MODEL,
        temperature=0.1,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": WRITING_ASSESSOR_SYSTEM},
            {"role": "user", "content": json.dumps(payload, indent=2)},
        ],
    )
    raw = json.loads(response.choices[0].message.content)
    return WritingAssessment.model_validate(raw)
