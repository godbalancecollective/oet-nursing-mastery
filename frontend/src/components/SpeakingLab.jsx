import React, { useEffect, useState } from "react";
import { LiveKitRoom, RoomAudioRenderer, useRoomContext } from "@livekit/components-react";
import { Mic, PhoneOff, Clock, AlertTriangle } from "lucide-react";

const API = "http://localhost:8000";

function ActiveCallBridge({ onScorecard, onEnded }) {
  const room = useRoomContext();
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [grading, setGrading] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handleData = (payload, _participant, _kind, topic) => {
      if (topic === "oet_scorecard") {
        const parsed = JSON.parse(new TextDecoder().decode(payload));
        setGrading(false);
        onScorecard(parsed);
      }
    };
    room.on("dataReceived", handleData);
    return () => room.off("dataReceived", handleData);
  }, [room, onScorecard]);

  const endAndGrade = async () => {
    setGrading(true);
    await room.localParticipant.publishData(
      new TextEncoder().encode("END_AND_GRADE"),
      { reliable: true, topic: "oet_control" }
    );
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="p-5 rounded-2xl border border-amber-500/40 bg-zinc-900/80 flex flex-wrap items-center justify-between gap-4">
      <RoomAudioRenderer />
      <div className="flex items-center gap-3">
        <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
        <div>
          <p className="text-sm font-semibold text-white">Live Patient Consultation Active</p>
          <p className="text-xs text-zinc-400">
            Speak naturally. Avoid monologues longer than 45 seconds.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="font-mono text-lg text-amber-300 flex items-center gap-1.5">
          <Clock className="w-4 h-4" />
          {mm}:{ss}
        </div>
        <button
          onClick={endAndGrade}
          disabled={grading}
          className="px-4 py-2 rounded-xl bg-red-500/20 border border-red-500/50 text-red-200 text-sm font-medium hover:bg-red-500/30 flex items-center gap-2"
        >
          <PhoneOff className="w-4 h-4" />
          {grading ? "Assessing 9 Criteria..." : "End & Grade"}
        </button>
        <button onClick={onEnded} className="text-xs text-zinc-500 hover:text-zinc-300">
          Disconnect
        </button>
      </div>
    </div>
  );
}

export default function SpeakingLab({ onScore }) {
  const [roleplays, setRoleplays] = useState([]);
  const [selected, setSelected] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle | prep | live | report
  const [prepLeft, setPrepLeft] = useState(180); // Official 3-minute prep
  const [lkSession, setLkSession] = useState(null);
  const [report, setReport] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/roleplays`)
      .then((r) => r.json())
      .then((data) => {
        setRoleplays(data);
        if (data[0]) setSelected(data[0]);
      });
  }, []);

  useEffect(() => {
    if (phase !== "prep") return;
    if (prepLeft === 0) {
      startLiveCall();
      return;
    }
    const id = setInterval(() => setPrepLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [phase, prepLeft]);

  const startLiveCall = async () => {
    const res = await fetch(`${API}/api/speaking/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleplay_id: selected.id }),
    });
    const data = await res.json();
    setLkSession(data);
    setPhase("live");
  };

  if (!selected) return <p className="text-zinc-500">Loading Nursing roleplay bank...</p>;

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Candidate Card */}
        <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/50 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-widest text-amber-400 font-semibold">
              Candidate Card • {selected.setting}
            </span>
            {phase === "prep" && (
              <span className="font-mono text-sm text-amber-300">
                Prep: {Math.floor(prepLeft / 60)}:{String(prepLeft % 60).padStart(2, "0")}
              </span>
            )}
          </div>
          <h2 className="text-lg font-semibold text-white">{selected.title}</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">
            {selected.candidate_card.patient_summary}
          </p>
          <ul className="space-y-2 text-sm text-zinc-300 list-disc pl-5">
            {selected.candidate_card.tasks.map((task, idx) => (
              <li key={idx}>{task}</li>
            ))}
          </ul>
        </div>

        {/* Controls / Session Status */}
        <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/50 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Roleplay Protocol</h3>
            <p className="text-xs text-zinc-400 mt-1">
              3 minutes silent preparation, followed by a 5-minute live patient consultation. The
              patient's hidden concerns only surface when you use open-ended questioning and lay
              language.
            </p>
          </div>

          {phase === "idle" && (
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setPrepLeft(180);
                  setPhase("prep");
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-black font-semibold text-sm hover:bg-amber-400"
              >
                Start 3-Min Exam Prep
              </button>
              <button
                onClick={startLiveCall}
                className="px-4 py-2.5 rounded-xl border border-zinc-700 text-zinc-200 text-sm hover:bg-zinc-800 flex items-center gap-2"
              >
                <Mic className="w-4 h-4" /> Skip Prep & Call Now
              </button>
            </div>
          )}

          {phase === "prep" && (
            <button
              onClick={startLiveCall}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-semibold text-sm hover:bg-emerald-400"
            >
              Ready Early — Enter Consultation
            </button>
          )}
        </div>
      </div>

      {phase === "live" && lkSession && (
        <LiveKitRoom
          serverUrl={lkSession.livekit_url}
          token={lkSession.token}
          connect={true}
          audio={true}
          video={false}
        >
          <ActiveCallBridge
            onScorecard={(data) => {
              setReport(data);
              setPhase("report");
              onScore(data.assessment.estimated_oet_score);
            }}
            onEnded={() => setPhase("idle")}
          />
        </LiveKitRoom>
      )}

      {report && (
        <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-400">
                9-Criterion OET Assessment
              </p>
              <h3 className="text-2xl font-bold text-white mt-1">
                {report.assessment.estimated_oet_score} / 500 — Grade {report.assessment.grade}
              </h3>
            </div>
            <div className="flex gap-4 text-xs text-zinc-300">
              <span>WPM: {report.telemetry.approx_candidate_wpm}</span>
              <span>Fillers: {report.telemetry.filler_word_count}</span>
              <span className="text-amber-300">
                Lecture Flags: {report.assessment.lecture_penalties_detected}
              </span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs uppercase tracking-wider text-amber-400 mb-3">
                Linguistic Criteria (Target 5.5–6 / 6)
              </h4>
              <div className="space-y-3">
                {report.assessment.linguistic_criteria.map((c) => (
                  <div key={c.name} className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                    <div className="flex justify-between text-sm font-medium">
                      <span>{c.name}</span>
                      <span className="text-amber-300">
                        {c.score} / {c.max_score}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">{c.upgrade_tip}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs uppercase tracking-wider text-emerald-400 mb-3">
                Clinical Communication (Target 3 / 3)
              </h4>
              <div className="space-y-3">
                {report.assessment.clinical_criteria.map((c) => (
                  <div key={c.name} className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                    <div className="flex justify-between text-sm font-medium">
                      <span>{c.name}</span>
                      <span className="text-emerald-300">
                        {c.score} / {c.max_score}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">{c.upgrade_tip}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Exact Lines Upgraded to Grade A Phrasing
            </h4>
            {report.assessment.quote_rewrites.map((q, i) => (
              <div key={i} className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs space-y-1">
                <p className="text-red-300">Said: "{q.original_quote}"</p>
                <p className="text-zinc-400">Why it lost marks: {q.issue}</p>
                <p className="text-emerald-300 font-medium">Grade A: "{q.grade_a_rewrite}"</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
