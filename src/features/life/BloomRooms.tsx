"use client";

// BloomRooms — Happiness jar, Dear future me, Year in colour, Savings
// jars (functional), plus honest next-phase rooms (medication, travel,
// home) that route to existing data instead of dead-ending.

import { useState } from "react";
import Link from "next/link";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, SectionHeading, inr } from "@/components/ui/primitives";
import { uid } from "@/lib/store";
import { MOOD_COLOURS, jarPct, letterSealed, yearColourDays } from "@/lib/bloom";

export default function BloomRooms() {
  const { state, patch, todayKey } = usePlanner();
  const [happy, setHappy] = useState("");
  const [random, setRandom] = useState<string | null>(null);
  const [letterTitle, setLetterTitle] = useState("Dear future me");
  const [letterBody, setLetterBody] = useState("");
  const [openDate, setOpenDate] = useState("");
  const [jarName, setJarName] = useState("");
  const [jarTarget, setJarTarget] = useState("");
  const [jarAdd, setJarAdd] = useState<Record<string, string>>({});
  const year = Number(todayKey.slice(0, 4));
  const colourDays = yearColourDays(state.days, year);
  const moodDays = colourDays.filter((d) => d.mood).length;

  return (
    <>
      <div id="happiness-jar" className="bloom-anchor">
        <Card>
          <SectionHeading title="Happiness jar 💜"
            hint="Drop in a good moment. On a grey day, pull one back out." />
          <div className="addrow">
            <input type="text" value={happy} placeholder="Coffee with Mia, evening light…"
              aria-label="A happy moment" onChange={(e) => setHappy(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("happy-add")?.click(); }} />
            <Button id="happy-add" onClick={() => {
              if (!happy.trim()) return;
              patch((s) => { s.bloom.happiness.push({ id: uid(), date: todayKey, text: happy.trim() }); return s; });
              setHappy("");
            }}>Add to jar</Button>
            {state.bloom.happiness.length > 0 && (
              <Button variant="ghost" onClick={() => {
                const list = state.bloom.happiness;
                setRandom(list[Math.floor(Math.random() * list.length)].text);
              }}>Pull one out</Button>
            )}
          </div>
          {random && <p className="journal-quote" role="status">“{random}”</p>}
          <p className="hint">{state.bloom.happiness.length} moment{state.bloom.happiness.length === 1 ? "" : "s"} in the jar.</p>
          {[...state.bloom.happiness].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((h) => (
            <div key={h.id} className="row" style={{ gap: 6 }}>
              <span className="small grow">{h.date} · {h.text}</span>
              <button className="iconbtn" aria-label="Remove happy moment"
                onClick={() => patch((s) => { s.bloom.happiness = s.bloom.happiness.filter((x) => x.id !== h.id); return s; })}>✕</button>
            </div>
          ))}
        </Card>
      </div>

      <div id="future-me" className="bloom-anchor">
        <Card>
          <SectionHeading title="Dear future me ✉️"
            hint="Write it, seal it, open it on the date you choose. Sealed letters stay hidden until then." />
          <input type="text" value={letterTitle} aria-label="Letter title"
            onChange={(e) => setLetterTitle(e.target.value)} />
          <textarea rows={4} value={letterBody} placeholder="Dear future me…"
            aria-label="Letter body" onChange={(e) => setLetterBody(e.target.value)} />
          <div className="addrow">
            <input type="date" value={openDate} min={todayKey} aria-label="Open on date"
              onChange={(e) => setOpenDate(e.target.value)} />
            <Button onClick={() => {
              if (!letterBody.trim() || !openDate) return;
              patch((s) => {
                s.bloom.letters.push({ id: uid(), createdAt: todayKey, openDate,
                  title: letterTitle.trim() || "Dear future me", body: letterBody.trim() });
                return s;
              });
              setLetterBody(""); setOpenDate("");
            }}>Seal letter</Button>
          </div>
          {[...state.bloom.letters].sort((a, b) => a.openDate.localeCompare(b.openDate)).map((l) => {
            const sealed = letterSealed(l.openDate, todayKey) && !l.openedAt;
            return (
              <div key={l.id} className="item">
                <div className="grow">
                  <div className="title">{sealed ? "🔒" : "✉️"} {l.title}</div>
                  <div className="meta">
                    {sealed ? `Sealed until ${l.openDate}` : l.body}
                  </div>
                </div>
                {!sealed && !l.openedAt && (
                  <Button variant="ghost" onClick={() =>
                    patch((s) => { const x = s.bloom.letters.find((y) => y.id === l.id); if (x) x.openedAt = todayKey; return s; })}>
                    Mark opened
                  </Button>
                )}
                <button className="iconbtn" aria-label="Delete letter"
                  onClick={() => patch((s) => { s.bloom.letters = s.bloom.letters.filter((x) => x.id !== l.id); return s; })}>✕</button>
              </div>
            );
          })}
        </Card>
      </div>

      <div id="year-in-colour" className="bloom-anchor">
        <Card>
          <SectionHeading title="My year in colour 🎨"
            hint={`${moodDays} days coloured in ${year}. Mood check-ins paint the year.`} />
          <div className="year-colour" role="img"
            aria-label={`${moodDays} of ${colourDays.length} days have a mood colour`}>
            {colourDays.map((d) => (
              <span key={d.key} title={`${d.key}${d.mood ? ` · mood ${d.mood}/5` : ""}`}
                style={d.mood ? { background: MOOD_COLOURS[d.mood] } : undefined} />
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            {[1, 2, 3, 4, 5].map((m) => (
              <span key={m} style={{ marginRight: 10 }}>
                <span style={{ display: "inline-block", width: 11, height: 11, borderRadius: 3, background: MOOD_COLOURS[m], marginRight: 4 }} />
                {m}
              </span>
            ))}
            · <Link href="/today">Check in today →</Link>
          </p>
        </Card>
      </div>

      <div id="savings-jars" className="bloom-anchor">
        <Card>
          <SectionHeading title="Savings jars 🫙"
            hint="Save for a weekend away — coins in a jar, progress you can see." />
          {state.bloom.savingsJars.map((j) => (
            <div key={j.id} style={{ marginBottom: 16 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b>{j.icon} {j.name}</b>
                <span className="small">{inr(j.saved)} of {inr(j.target)} · {jarPct(j.saved, j.target)}%</span>
              </div>
              <div className="jar-bar" style={{ margin: "7px 0" }}>
                <div style={{ width: `${jarPct(j.saved, j.target)}%` }} />
              </div>
              <div className="addrow">
                <input type="number" min={0} inputMode="numeric" placeholder="Add ₹"
                  aria-label={`Add money to ${j.name}`} value={jarAdd[j.id] ?? ""}
                  onChange={(e) => setJarAdd({ ...jarAdd, [j.id]: e.target.value })} />
                <Button variant="ghost" onClick={() => {
                  const amt = Math.max(0, Number(jarAdd[j.id]) || 0);
                  if (!amt) return;
                  patch((s) => { const x = s.bloom.savingsJars.find((y) => y.id === j.id); if (x) x.saved += amt; return s; });
                  setJarAdd({ ...jarAdd, [j.id]: "" });
                }}>Add</Button>
                <button className="iconbtn" aria-label={`Delete jar ${j.name}`}
                  onClick={() => patch((s) => { s.bloom.savingsJars = s.bloom.savingsJars.filter((x) => x.id !== j.id); return s; })}>✕</button>
              </div>
            </div>
          ))}
          <div className="addrow">
            <input type="text" value={jarName} placeholder="Weekend away" aria-label="Jar name"
              onChange={(e) => setJarName(e.target.value)} />
            <input type="number" min={0} inputMode="numeric" value={jarTarget} placeholder="Target ₹"
              aria-label="Jar target" onChange={(e) => setJarTarget(e.target.value)} />
            <Button onClick={() => {
              if (!jarName.trim()) return;
              patch((s) => {
                s.bloom.savingsJars.push({ id: uid(), name: jarName.trim(),
                  target: Math.max(0, Number(jarTarget) || 0), saved: 0, icon: "🫙" });
                return s;
              });
              setJarName(""); setJarTarget("");
            }}>New jar</Button>
          </div>
        </Card>
      </div>

      <div id="medication" className="bloom-anchor">
        <Card>
          <SectionHeading title="Medication 💊"
            hint="Coming in the next phase — a simple “Did I take it?” log with tablet counts." />
          <p className="hint">Until then, a daily habit works well: <Link href="/today">add it in Habits →</Link></p>
        </Card>
      </div>
      <div id="travel" className="bloom-anchor">
        <Card>
          <SectionHeading title="Travel ✈️"
            hint="Coming in the next phase — trips, packing lists and countdowns." />
          <p className="hint">Plan dates below, save towards them in a jar above.</p>
        </Card>
      </div>
      <div id="home" className="bloom-anchor">
        <Card>
          <SectionHeading title="Home 🏠"
            hint="Coming in the next phase — chores, one less at a time." />
          <p className="hint">Quick to-do on Overview covers sudden jobs today.</p>
        </Card>
      </div>
    </>
  );
}
