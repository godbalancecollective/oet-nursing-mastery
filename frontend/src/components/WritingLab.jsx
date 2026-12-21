import React, { useEffect, useState } from "react";

const SAMPLE_CASE = {
  recipient: "Community District Nurse, Oakwood Health Centre",
  case_notes: `PATIENT: Mrs. Evelyn Brooks, DOB 14/03/1948 (78 yrs). Lives alone; daughter visits Sundays.
ADMISSION: 15 Dec — Right hip hemiarthroplasty following mechanical fall at home.
HISTORY: Osteoarthritis (2018), mild hypertension (Amlodipine 5mg OD). Appendectomy (1972). Enjoys gardening.
DISCHARGE STATUS (20 Dec): Mobilising independently with Zimmer frame. Surgical wound clean, dry, 14 clips in situ — due for removal on 27 Dec. Mild post-op constipation managed with Senna.
DISCHARGE PLAN: Daily Clexane 40mg SC for 21 days (patient cannot self-inject). Wound check + clip removal 27 Dec. Falls-prevention home assessment.`,
};

export default function WritingLab({ onScore }) {
  const [stage, setStage] = useState("reading"); // reading (5m lock) | writing (40m) | done
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [letter, setLetter] = useState("");
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (stage === "done") return;
    if (secondsLeft === 0) {
      if (stage === "reading") {
        setStage("writing");
        setSecondsLeft(2400);
      }
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [stage, secondsLeft]);

  const wordCount = letter.trim() ? letter.trim().split(/\s+/).length : 0;

  const submitLetter = async () => {
    setSubmitting(true);
    const res = await fetch("http://localhost:8000/api/writing/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: SAMPLE_CASE.recipient,
        case_notes: SAMPLE_CASE.case_notes,
        letter_text: letter,
      }),
    });
    const data = await res.json();
    setResult(data);
    setStage("done");
    setSubmitting(false);
    onScore(data.estimated_oet_score);
  };

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs uppercase tracking-widest text-amber-400">
              Nursing Case Notes
            </span>
            <span className="font-mono text-sm text-amber-300">
              {stage === "reading" ? "READ-ONLY: " : "WRITE: "}
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            </span>
          </div>
          <p className="text-xs text-zinc-400">Recipient: {SAMPLE_CASE.recipient}</p>
          <pre className="whitespace-pre-wrap text-xs text-zinc-200 font-sans leading-relaxed bg-zinc-950 p-4 rounded-xl border border-zinc-800">
            {SAMPLE_CASE.case_notes}
          </pre>
          {stage === "reading" && (
            <button
              onClick={() => {
                setStage("writing");
                setSecondsLeft(2400);
              }}
              className="text-xs text-amber-400 underline"
            >
              Skip 5-min reading lock (practice mode)
            </button>
          )}
        </div>

        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 flex flex-col gap-3">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Spellcheck Disabled (Exam Mode)</span>
            <span
              className={
                wordCount >= 180 && wordCount <= 210 ? "text-emerald-400" : "text-amber-300"
              }
            >
              {wordCount} / 180–200 target words
            </span>
          </div>
          <textarea
            disabled={stage === "reading"}
            spellCheck={false}
            autoCorrect="off"
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            placeholder={
              stage === "reading"
                ? "Editor unlocks after the 5-minute case-note selection phase..."
                : "Write your referral letter here..."
            }
            className="flex-1 min-h-[280px] rounded-xl bg-zinc-950 border border-zinc-800 p-4 text-sm text-zinc-100 focus:outline-none focus:border-amber-500/50 disabled:opacity-50"
          />
          <button
            disabled={stage !== "writing" || submitting || wordCount < 40}
            onClick={submitLetter}
            className="px-4 py-2.5 rounded-xl bg-amber-500 text-black font-semibold text-sm disabled:opacity-40"
          >
            {submitting ? "Auditing 6 OET Criteria..." : "Submit Letter for Grade-A Audit"}
          </button>
        </div>
      </div>

      {result && (
        <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 space-y-4">
          <h3 className="text-xl font-bold text-white">
            {result.estimated_oet_score} / 500 — Grade {result.grade}
          </h3>
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-red-950/30 border border-red-500/30">
              <p className="font-semibold text-red-300 mb-2">Missing Critical Clinical Facts</p>
              <ul className="list-disc pl-4 space-y-1 text-zinc-300">
                {result.missing_critical_facts.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/30">
              <p className="font-semibold text-amber-300 mb-2">Irrelevant Noise Included (Trap Detector)</p>
              <ul className="list-disc pl-4 space-y-1 text-zinc-300">
                {result.irrelevant_noise_included.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
