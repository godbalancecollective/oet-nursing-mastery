import React, { useEffect, useState } from "react";

const PART_A_TEXTS = {
  A: "Paracetamol Overdose Protocol: Measure plasma paracetamol at 4 hours post-ingestion. Start IV N-acetylcysteine (NAC) immediately if staggered overdose.",
  B: "Anaphylaxis Adult Dose: Intramuscular Adrenaline 500 micrograms (0.5 mL of 1:1000) into anterolateral thigh. Repeat every 5 minutes if no improvement.",
};

const PART_A_QS = [
  { id: 1, prompt: "Which text specifies the injection site for emergency adrenaline? (A/B)", answer: "b" },
  { id: 2, prompt: "Exact drug abbreviation given IV for a staggered paracetamol overdose?", answer: "nac" },
  { id: 3, prompt: "Minimum hours post-ingestion before measuring plasma paracetamol?", answer: "4" },
];

export default function ReadingLab({ onScore }) {
  const [secondsLeft, setSecondsLeft] = useState(900); // Strict 15-min Part A lock
  const [locked, setLocked] = useState(false);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);

  useEffect(() => {
    if (locked) return;
    if (secondsLeft === 0) {
      gradePartA();
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [locked, secondsLeft]);

  const gradePartA = () => {
    setLocked(true);
    const correct = PART_A_QS.filter(
      (q) => (answers[q.id] || "").trim().toLowerCase() === q.answer
    ).length;
    const pct = correct / PART_A_QS.length;
    const scaled = Math.round((pct * 500) / 10) * 10;
    setScore({ correct, total: PART_A_QS.length, scaled });
    onScore(scaled);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-900 border border-zinc-800">
        <div>
          <h2 className="text-sm font-semibold text-white">Reading Part A — Expeditious Scanning</h2>
          <p className="text-xs text-zinc-400">Auto-submits at 15:00. Exact spelling enforced.</p>
        </div>
        <span className="font-mono text-lg text-amber-300">
          {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-3">
          {Object.entries(PART_A_TEXTS).map(([key, body]) => (
            <div key={key} className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
              <span className="text-xs font-bold text-amber-400">TEXT {key}</span>
              <p className="text-sm text-zinc-300 mt-1">{body}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {PART_A_QS.map((q) => (
            <div key={q.id} className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
              <label className="text-xs text-zinc-300 block">{q.id}. {q.prompt}</label>
              <input
                disabled={locked}
                spellCheck={false}
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white"
              />
            </div>
          ))}
          <button
            disabled={locked}
            onClick={gradePartA}
            className="px-4 py-2.5 rounded-xl bg-amber-500 text-black font-semibold text-sm disabled:opacity-40"
          >
            Submit Part A
          </button>
          {score && (
            <p className="text-sm text-emerald-400 font-semibold">
              Result: {score.correct}/{score.total} (Projected {score.scaled}/500)
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
