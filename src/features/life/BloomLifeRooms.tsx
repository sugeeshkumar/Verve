"use client";
// Bloom B3 rooms: Medication, Travel, Home chores. Own code/artwork.
import { useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";
import { uid } from "@/lib/store";
import { choreDue, medLow, medTakenToday, tripCountdown } from "@/lib/bloom";

export default function BloomLifeRooms() {
  const { state, patch, todayKey } = usePlanner();
  const [medName, setMedName] = useState(""); const [medTime, setMedTime] = useState("08:00");
  const [medTabs, setMedTabs] = useState("30"); const [medPer, setMedPer] = useState("1");
  const [dest, setDest] = useState(""); const [start, setStart] = useState(""); const [end, setEnd] = useState("");
  const [pack, setPack] = useState<Record<string, string>>({});
  const [chore, setChore] = useState(""); const [rec, setRec] = useState<"daily" | "weekly">("daily");
  const dueChores = state.bloom.chores.filter((c) => choreDue(c, todayKey));
  const doneToday = state.bloom.chores.filter((c) => c.lastDone === todayKey).length;

  return (<>
    <div id="medication" className="bloom-anchor"><Card>
      <SectionHeading title="Medication 💊" hint="Did I take it? A simple log and tablet count — no dosage guidance, just your own record." />
      {state.bloom.medications.map((m) => {
        const taken = medTakenToday(state.bloom.medLog, m.id, todayKey);
        return (<div key={m.id} className="item">
          <div className="grow">
            <div className="title">{m.name} · {m.time}</div>
            <div className="meta">{m.tabletsLeft} tablets left · {m.perDose} per dose{medLow(m) ? " · ⚠️ running low — refill soon" : ""}</div>
          </div>
          <Button variant={taken ? "ghost" : undefined} aria-pressed={taken} onClick={() => patch((s) => {
            const med = s.bloom.medications.find((x) => x.id === m.id); if (!med) return s;
            if (taken) { s.bloom.medLog = s.bloom.medLog.filter((l) => !(l.medId === m.id && l.date === todayKey)); med.tabletsLeft += med.perDose; }
            else { s.bloom.medLog.push({ id: uid(), medId: m.id, date: todayKey }); med.tabletsLeft = Math.max(0, med.tabletsLeft - med.perDose); }
            return s;
          })}>{taken ? "✓ Taken today" : "Did I take it? Tap"}</Button>
          <Button variant="ghost" onClick={() => patch((s) => { const med = s.bloom.medications.find((x) => x.id === m.id); if (med) med.tabletsLeft += 30; return s; })}>Refill +30</Button>
          <button className="iconbtn" aria-label={`Delete ${m.name}`} onClick={() => patch((s) => { s.bloom.medications = s.bloom.medications.filter((x) => x.id !== m.id); return s; })}>✕</button>
        </div>);
      })}
      <div className="addrow">
        <input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medicine name" aria-label="Medicine name" />
        <input type="time" value={medTime} onChange={(e) => setMedTime(e.target.value)} aria-label="Dose time" />
        <input type="number" min={0} value={medTabs} onChange={(e) => setMedTabs(e.target.value)} aria-label="Tablets left" />
        <input type="number" min={1} value={medPer} onChange={(e) => setMedPer(e.target.value)} aria-label="Tablets per dose" />
        <Button onClick={() => { if (!medName.trim()) return;
          patch((s) => { s.bloom.medications.push({ id: uid(), name: medName.trim(), time: medTime || "08:00",
            tabletsLeft: Math.max(0, Number(medTabs) || 0), perDose: Math.max(1, Number(medPer) || 1) }); return s; });
          setMedName(""); }}>Add medicine</Button>
      </div>
      {state.bloom.medLog.length > 0 && <p className="hint">Recent: {[...state.bloom.medLog].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
        .map((l) => `${state.bloom.medications.find((m) => m.id === l.medId)?.name ?? "Medicine"} ${l.date}`).join(" · ")}</p>}
    </Card></div>

    <div id="travel" className="bloom-anchor"><Card>
      <SectionHeading title="Travel ✈️" hint="Pack with me — trips, packing lists and countdowns." />
      {[...state.bloom.trips].sort((a, b) => a.startDate.localeCompare(b.startDate)).map((t) => {
        const n = tripCountdown(t, todayKey);
        return (<div key={t.id} style={{ marginBottom: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <b>✈️ {t.destination}</b>
            <span className="small">{t.startDate} → {t.endDate} · {n > 0 ? `${n} days to go` : n === 0 ? "Today! 🎉" : "Trip done"}</span>
            <button className="iconbtn" aria-label={`Delete trip ${t.destination}`} onClick={() => patch((s) => { s.bloom.trips = s.bloom.trips.filter((x) => x.id !== t.id); return s; })}>✕</button>
          </div>
          {t.packing.map((p) => (<div key={p.id} className="row" style={{ gap: 6 }}>
            <button className="chip" aria-pressed={p.done} onClick={() => patch((s) => {
              const item = s.bloom.trips.find((x) => x.id === t.id)?.packing.find((x) => x.id === p.id);
              if (item) item.done = !item.done; return s; })}>{p.done ? "✓" : "○"} {p.label}</button>
            <button className="iconbtn" aria-label={`Remove ${p.label}`} onClick={() => patch((s) => {
              const trip = s.bloom.trips.find((x) => x.id === t.id);
              if (trip) trip.packing = trip.packing.filter((x) => x.id !== p.id); return s; })}>✕</button>
          </div>))}
          <div className="addrow">
            <input value={pack[t.id] ?? ""} onChange={(e) => setPack({ ...pack, [t.id]: e.target.value })}
              placeholder="Pack: charger, passport…" aria-label={`Packing item for ${t.destination}`} />
            <Button variant="ghost" onClick={() => { const label = (pack[t.id] ?? "").trim(); if (!label) return;
              patch((s) => { s.bloom.trips.find((x) => x.id === t.id)?.packing.push({ id: uid(), label, done: false }); return s; });
              setPack({ ...pack, [t.id]: "" }); }}>Add to pack</Button>
          </div>
        </div>);
      })}
      <div className="addrow">
        <input value={dest} onChange={(e) => setDest(e.target.value)} placeholder="Destination — Paris" aria-label="Destination" />
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Trip start" />
        <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Trip end" />
        <Button onClick={() => { if (!dest.trim() || !start) return;
          patch((s) => { s.bloom.trips.push({ id: uid(), destination: dest.trim(), startDate: start, endDate: end || start, packing: [] }); return s; });
          setDest(""); setStart(""); setEnd(""); }}>Add trip</Button>
      </div>
    </Card></div>

    <div id="home" className="bloom-anchor"><Card>
      <SectionHeading title="Home 🏠" hint={`One less chore. ${dueChores.length} due today · ${doneToday} done today.`} />
      {state.bloom.chores.map((c) => {
        const due = choreDue(c, todayKey); const done = c.lastDone === todayKey;
        return (<div key={c.id} className="item">
          <div className="grow"><div className="title">{done ? "✓ " : ""}{c.name}</div>
            <div className="meta">{c.recurrence}{c.lastDone ? ` · last done ${c.lastDone}` : " · never done"}{due ? " · due today" : ""}</div></div>
          <Button variant={done ? "ghost" : undefined} aria-pressed={done} onClick={() => patch((s) => {
            const x = s.bloom.chores.find((y) => y.id === c.id); if (x) { if (done) delete x.lastDone; else x.lastDone = todayKey; } return s;
          })}>{done ? "✓ One less chore" : "Mark done"}</Button>
          <button className="iconbtn" aria-label={`Delete chore ${c.name}`} onClick={() => patch((s) => { s.bloom.chores = s.bloom.chores.filter((x) => x.id !== c.id); return s; })}>✕</button>
        </div>);
      })}
      <div className="addrow">
        <input value={chore} onChange={(e) => setChore(e.target.value)} placeholder="Water the plants" aria-label="Chore name" />
        <select value={rec} onChange={(e) => setRec(e.target.value as "daily" | "weekly")} aria-label="Chore recurrence">
          <option value="daily">Daily</option><option value="weekly">Weekly</option>
        </select>
        <Button onClick={() => { if (!chore.trim()) return;
          const weekday = (new Date(todayKey + "T12:00:00").getDay() + 6) % 7;
          patch((s) => { s.bloom.chores.push({ id: uid(), name: chore.trim(), recurrence: rec, weekday }); return s; });
          setChore(""); }}>Add chore</Button>
      </div>
    </Card></div>
  </>);
}
