import React, { useEffect, useRef, useState } from "react";
import { Play, Lock } from "lucide-react";

export default function ListeningLab({ onScore }) {
  const audioRef = useRef(null);
  const [preReadLeft, setPreReadLeft] = useState(30); // Official 30s Part A pre-read
  const [playedOnce, setPlayedOnce] = useState(false);
  const [notes, setNotes] = useState({ symptom: "", allergy: "" });

  useEffect(() => {
    if (preReadLeft === 0) return;
    const id = setInterval(() => setPreReadLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [preReadLeft]);

  const triggerSinglePlay = () => {
    if (playedOnce) return;
    setPlayedOnce(true);
    audioRef.current?.play();
  };

  const submitListening = () => {
    // Wire this to your generated TTS consultation answer key
    const hits = (notes.symptom.trim() ? 1 : 0) + (notes.allergy.trim() ? 1 : 0);
    onScore(hits === 2 ? 420 : 320);
  };

  return (
    <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Listening Part A — Consultation Extract</h2>
          <p className="text-xs text-zinc-400">
            Audio plays ONCE only with no rewind or pause, matching real OET exam controls.
          </p>
        </div>
        <button
          disabled={preReadLeft > 0 || playedOnce}
          onClick={triggerSinglePlay}
          className="px-4 py-2 rounded-xl bg-amber-500 text-black font-semibold text-sm disabled:opacity-40 flex items-center gap-2"
        >
          {playedOnce ? <Lock className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {preReadLeft > 0
            ? `Pre-Read Lock (${preReadLeft}s)`
            : playedOnce
            ? "Audio Locked (Played Once)"
            : "Play Extract (1× Only)"}
        </button>
      </div>

      {/* Drop official OET sample MP3 or generated multi-accent TTS clip into /public/audio/ */}
      <audio ref={audioRef} src="/audio/part_a_extract_1.mp3" className="hidden" />

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs text-zinc-400">1. Primary presenting complaint:</label>
          <input
            value={notes.symptom}
            onChange={(e) => setNotes((p) => ({ ...p, symptom: e.target.value }))}
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
            placeholder="Exact word(s) heard..."
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-zinc-400">2. Documented medication allergy:</label>
          <input
            value={notes.allergy}
            onChange={(e) => setNotes((p) => ({ ...p, allergy: e.target.value }))}
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-white"
            placeholder="Exact word(s) heard..."
          />
        </div>
      </div>

      <button
        onClick={submitListening}
        className="px-4 py-2 rounded-xl border border-amber-500/40 text-amber-300 text-sm hover:bg-amber-500/10"
      >
        Score Extract
      </button>
    </div>
  );
}
