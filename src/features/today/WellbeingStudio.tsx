"use client";
// Wellbeing Studio: focus timer ring, gratitude, moment-for-me prompts.
// Breathing lives in the card below (existing), mood check-in above.
import { useEffect, useRef, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";

const PROMPTS = ["Make tea slowly, no phone.", "Step outside and name five sounds.",
  "Stretch for two minutes.", "Write one kind sentence to yourself.", "Look at the sky until it changes."];
export default function WellbeingStudio() {
  const { state, patch, todayKey } = usePlanner();
  const [mins, setMins] = useState(25); const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false); const [prompt, setPrompt] = useState(PROMPTS[0]);
  const endRef = useRef<number | null>(null);
  useEffect(() => {
    if (!running) return;
    endRef.current = Date.now() + left * 1000;
    const t = setInterval(() => {
      const remain = Math.max(0, Math.round(((endRef.current ?? Date.now()) - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) { setRunning(false); try { navigator.vibrate?.(200); } catch { /* noop */ } }
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const total = mins * 60; const pct = total ? left / total : 0;
  const day = state.days[todayKey];
  return (
    <div id="wellbeing" className="bloom-anchor"><Card>
      <SectionHeading title="Wellbeing Studio 🧘" hint="A moment for me — focus timer, gratitude, breathing below." />
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
        <svg width="130" height="130" viewBox="0 0 120 120" role="img" aria-label={`Focus timer ${Math.floor(left / 60)} minutes ${left % 60} seconds left`}>
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="9" />
          <circle cx="60" cy="60" r="52" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 52} strokeDashoffset={2 * Math.PI * 52 * (1 - pct)}
            transform="rotate(-90 60 60)" />
          <text x="60" y="66" textAnchor="middle" fill="var(--ink)" fontSize="22" fontWeight="700">
            {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
          </text>
        </svg>
        <div>
          <div className="row" role="group" aria-label="Focus minutes">
            {[5, 10, 25, 50].map((m) => (
              <button key={m} className={mins === m ? "chip sel" : "chip"} aria-pressed={mins === m}
                onClick={() => { setMins(m); setLeft(m * 60); setRunning(false); }}>{m} min</button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Button onClick={() => setRunning((r) => !r)}>{running ? "Pause" : left < total ? "Resume" : "Start focus"}</Button>
            <Button variant="ghost" onClick={() => { setRunning(false); setLeft(total); }}>Reset</Button>
          </div>
          {left === 0 && <p className="hint" role="status">Focus complete 🌸</p>}
        </div>
      </div>
      <p className="journal-quote" style={{ marginTop: 14 }}>“{prompt}”</p>
      <Button variant="ghost" onClick={() => setPrompt(PROMPTS[Math.floor(Math.random() * PROMPTS.length)])}>Another moment</Button>
      <SectionHeading title="Gratitude" hint="Three good things today — saved with your day." />
      {[0, 1, 2].map((i) => (
        <input key={i} type="text" placeholder={`Good thing ${i + 1}`} aria-label={`Good thing ${i + 1}`}
          value={day?.goodThings[i] ?? ""} style={{ marginBottom: 8 }}
          onChange={(e) => patch((s) => {
            const d = s.days[todayKey] ?? (s.days[todayKey] = { mood: null, energy: null, water: 0, sleepMinutes: null, goodThings: ["", "", ""], journal: "", doneHabits: [] });
            d.goodThings[i] = e.target.value; return s;
          })} />
      ))}
      <p className="hint">Mood check-in is at the top of Today · breathing is just below. 🌙</p>
    </Card></div>
  );
}
