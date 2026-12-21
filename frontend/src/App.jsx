import React, { useState } from "react";
import { Mic, PenTool, BookOpen, Headphones, ShieldCheck } from "lucide-react";
import SpeakingLab from "./components/SpeakingLab";
import WritingLab from "./components/WritingLab";
import ReadingLab from "./components/ReadingLab";
import ListeningLab from "./components/ListeningLab";

const TABS = [
  { id: "speaking", label: "Speaking", sub: "2× 5m Roleplays", icon: Mic },
  { id: "writing", label: "Writing", sub: "5m + 40m Letter", icon: PenTool },
  { id: "reading", label: "Reading", sub: "15m A + 45m B/C", icon: BookOpen },
  { id: "listening", label: "Listening", sub: "Single-Play Lock", icon: Headphones },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("speaking");
  const [scores, setScores] = useState({
    speaking: null,
    writing: null,
    reading: null,
    listening: null,
  });

  const passedCount = Object.values(scores).filter((s) => s !== null && s >= 400).length;

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100 font-sans selection:bg-amber-500/30">
      <header className="border-b border-zinc-800/80 bg-[#0e0e12]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-amber-400/90 font-semibold">
              OET Nursing • Target 400+ (High B / Grade A)
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Clinical Exam Simulator
            </h1>
          </div>

          <div className="flex items-center gap-3 px-4 py-2 rounded-xl border border-zinc-800 bg-zinc-900/70">
            <ShieldCheck
              className={`w-5 h-5 ${passedCount === 4 ? "text-emerald-400" : "text-amber-400"}`}
            />
            <div className="text-xs">
              <p className="text-zinc-400">400+ Readiness Gate</p>
              <p className="font-semibold text-white">{passedCount} / 4 Sub-Tests Cleared</p>
            </div>
          </div>
        </div>

        <nav className="max-w-6xl mx-auto px-6 flex gap-2 overflow-x-auto pb-3">
          {TABS.map(({ id, label, sub, icon: Icon }) => {
            const active = activeTab === id;
            const sc = scores[id];
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-left transition ${
                  active
                    ? "bg-amber-500/10 border-amber-500/50 text-amber-300"
                    : "bg-zinc-900/50 border-zinc-800/80 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-sm font-medium leading-none">{label}</div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    {sc !== null ? `Last: ${sc}/500` : sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {activeTab === "speaking" && (
          <SpeakingLab onScore={(s) => setScores((p) => ({ ...p, speaking: s }))} />
        )}
        {activeTab === "writing" && (
          <WritingLab onScore={(s) => setScores((p) => ({ ...p, writing: s }))} />
        )}
        {activeTab === "reading" && (
          <ReadingLab onScore={(s) => setScores((p) => ({ ...p, reading: s }))} />
        )}
        {activeTab === "listening" && (
          <ListeningLab onScore={(s) => setScores((p) => ({ ...p, listening: s }))} />
        )}
      </main>
    </div>
  );
}
