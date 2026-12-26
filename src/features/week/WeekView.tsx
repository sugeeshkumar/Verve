"use client";

// Week — Phase 4: navigable weeks, honest stats, habit consistency and
// mood/energy/sleep trends. Patterns, not pressure.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, MOODS, PageHeading, ProgressBar, Reveal,
  SectionHeading, fmtDate,
} from "@/components/ui/primitives";
import { addDays, doneCount, fromKey, habitConsistency, heatLevel, toKey } from "@/lib/store";
import CalendarBoard from "./CalendarBoard";

function mondayOf(key: string) {
  const d = fromKey(key);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toKey(d);
}

export default function WeekView() {
  const { state, todayKey, selectedDate, setSelectedDate } = usePlanner();
  const router = useRouter();
  const thisMonday = useMemo(() => mondayOf(todayKey), [todayKey]);
  const [monday, setMonday] = useState(thisMonday);
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const isThisWeek = monday === thisMonday;

  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const prevKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i - 7));

  const stats = (keys: string[]) => {
    const done = keys.reduce(
      (sum, k) => sum + (state.days[k] ? doneCount(state, state.days[k]) : 0), 0
    );
    const xp = keys.reduce((sum, k) => {
      const d = state.days[k];
      if (!d) return sum;
      return sum + d.doneHabits.reduce(
        (s, id) => s + (d.habitXp?.[id] ?? state.habits.find((h) => h.id === id)?.xp ?? 10), 0
      );
    }, 0);
    const pick = (f: (k: string) => number | null | undefined) =>
      keys.map(f).filter((v): v is number => typeof v === "number");
    const moods = pick((k) => state.days[k]?.mood);
    const energies = pick((k) => state.days[k]?.energy);
    const sleeps = pick((k) => state.days[k]?.sleepMinutes);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    return {
      done, xp, moods, avgMood: avg(moods), avgEnergy: avg(energies), avgSleep: avg(sleeps),
      water: keys.reduce((sum, k) => sum + (state.days[k]?.water ?? 0), 0),
      journalDays: keys.filter((k) => state.days[k]?.journal.trim()).length,
    };
  };
  const cur = stats(weekKeys);
  const prev = stats(prevKeys);
  const possible = state.habits.length * 7;
  const pct = possible ? Math.round((cur.done / possible) * 100) : 0;
  const prevPct = possible ? Math.round((prev.done / possible) * 100) : 0;
  const delta = pct - prevPct;

  const bestDay = weekKeys
    .map((k) => ({ k, n: state.days[k] ? doneCount(state, state.days[k]) : 0 }))
    .sort((a, b) => b.n - a.n)[0];

  const monthStart = `${month}-01`;
  const shiftMonth = (by: number) => {
    const d = fromKey(monthStart);
    d.setMonth(d.getMonth() + by);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const monthKeys = Array.from({ length: 31 }, (_, i) =>
    `${month}-${String(i + 1).padStart(2, "0")}`).filter((k) => fromKey(k).getMonth() === fromKey(monthStart).getMonth());
  const monthStats = stats(monthKeys.filter((k) => k <= todayKey));
  const monthPossible = state.habits.length * monthKeys.filter((k) => k <= todayKey).length;
  const sleepHistory = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(todayKey, i - 13);
    return { key, mins: state.days[key]?.sleepMinutes ?? null };
  });
  const consistency38 = Array.from({ length: 38 * 7 }, (_, i) => {
    const key = addDays(thisMonday, i - 37 * 7);
    const d = state.days[key];
    return { key, level: key > todayKey ? -1 : heatLevel(d ? doneCount(state, d) : 0, state.habits.length) };
  });
  const first = fromKey(monthStart);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const leadBlanks = (first.getDay() + 6) % 7;

  const openDay = (key: string) => {
    setSelectedDate(key);
    router.push("/today");
  };

  const fmtSleep = (mins: number | null) =>
    mins === null ? "—" : `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m`;

  return (
    <>
      <PageHeading eyebrow="Calendar" title="Your days, gently planned" sub="Patterns, not pressure." />

      <Reveal><CalendarBoard /></Reveal>

      <nav className="day-nav" aria-label="Choose week">
        <Button variant="ghost" onClick={() => setMonday(addDays(monday, -7))}>← Previous week</Button>
        <span className="day-nav-label">
          {isThisWeek ? "This week" : `${fmtDate(monday)} – ${fmtDate(addDays(monday, 6))}`}
        </span>
        <span className="row">
          {!isThisWeek && (
            <Button variant="ghost" onClick={() => setMonday(thisMonday)}>This week</Button>
          )}
          <Button
            variant="ghost"
            disabled={monday >= thisMonday}
            onClick={() => setMonday(addDays(monday, 7))}
          >
            Next week →
          </Button>
        </span>
      </nav>

      <Reveal>
        <Card>
          <SectionHeading title="Your week" hint="Tap a day to open and edit it. The bar is habits done." />
          <div className="week">
            {weekKeys.map((key) => {
              const d = state.days[key];
              const dayPct = state.habits.length && d
                ? (doneCount(state, d) / state.habits.length) * 100 : 0;
              return (
                <button
                  key={key}
                  className={`daycell${key === todayKey ? " today" : ""}${key === selectedDate ? " sel" : ""}`}
                  onClick={() => openDay(key)}
                  aria-label={`${key}${key === todayKey ? ", today" : ""}`}
                >
                  <div className="dow">
                    {fromKey(key).toLocaleDateString("en-IN", { weekday: "short" })}
                  </div>
                  <div className="dnum">{fromKey(key).getDate()}</div>
                  <div className="face-sm">{d?.mood ? MOODS[d.mood - 1] : "·"}</div>
                  <div className="bar"><div style={{ width: `${dayPct}%` }} /></div>
                </button>
              );
            })}
          </div>
          <p className="hint" style={{ margin: "14px 0 0" }}>
            {bestDay.n > 0
              ? `Best day: ${fromKey(bestDay.k).toLocaleDateString("en-IN", { weekday: "long" })} with ${bestDay.n}/${state.habits.length} habits 🌷`
              : "No habits tended yet this week — one small thing counts."}
            {prev.done > 0 && (
              <> · {delta === 0
                ? "Same pace as last week."
                : delta > 0
                  ? `${delta}% more tended than last week 🌿`
                  : `${Math.abs(delta)}% less than last week — rest is part of it too.`}</>
            )}
          </p>
        </Card>
      </Reveal>

      <div className="grid3">
        <Reveal><Card className="widget">
          <div className="widget-label">Habits tended</div>
          <div className="widget-big">{cur.done}<span style={{ fontSize: 17, color: "var(--muted)" }}> / {possible}</span></div>
          <div className="widget-sub">{pct}% · +{cur.xp} XP earned</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Average mood</div>
          <div className="widget-big">{cur.avgMood ? MOODS[Math.round(cur.avgMood) - 1] : "—"}</div>
          <div className="widget-sub">
            {cur.moods.length} check-in{cur.moods.length === 1 ? "" : "s"}
            {cur.avgEnergy ? ` · energy ${cur.avgEnergy.toFixed(1)}/5` : ""}
          </div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Water & sleep</div>
          <div className="widget-big">{cur.water} <span style={{ fontSize: 17, color: "var(--muted)" }}>glasses</span></div>
          <div className="widget-sub">avg sleep {fmtSleep(cur.avgSleep)} · journaled {cur.journalDays}/7 days</div>
        </Card></Reveal>
      </div>

      <div className="grid2">
        <Reveal>
          <Card>
            <SectionHeading title="Habit consistency" hint="This week, and the last 30 days." />
            {state.habits.length === 0 && <EmptyState>No habits yet.</EmptyState>}
            {state.habits.map((h) => {
              const n = weekKeys.filter((k) => state.days[k]?.doneHabits.includes(h.id)).length;
              return (
                <div key={h.id} className="consistency-row">
                  <span className="consistency-name">{h.icon} {h.name}</span>
                  <span className="consistency-bar">
                    <ProgressBar value={n / 7} label={`${h.name}: ${n} of 7 days`} />
                  </span>
                  <span className="consistency-count">{n}/7 · {habitConsistency(state, h.id, todayKey, 30)}/30</span>
                </div>
              );
            })}
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading title="Mood & energy trend" hint="Each column is a day, Mon to Sun." />
            <div className="trend" aria-hidden="true">
              {weekKeys.map((k) => {
                const d = state.days[k];
                return (
                  <div key={k} className="trend-col">
                    <div className="trend-bars">
                      <div
                        className="trend-bar mood"
                        style={{ height: d?.mood ? `${(d.mood / 5) * 100}%` : "4%" }}
                      />
                      <div
                        className="trend-bar energy"
                        style={{ height: d?.energy ? `${(d.energy / 5) * 100}%` : "4%" }}
                      />
                    </div>
                    <div className="trend-face">{d?.mood ? MOODS[d.mood - 1] : "·"}</div>
                    <div className="trend-dow">
                      {fromKey(k).toLocaleDateString("en-IN", { weekday: "narrow" })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="row" style={{ gap: 18, marginTop: 12 }}>
              <span className="legend"><span className="swatch mood" /> mood</span>
              <span className="legend"><span className="swatch energy" /> energy</span>
            </div>
            <p className="hint" style={{ margin: "10px 0 0" }}>
              {cur.avgMood && prev.avgMood
                ? cur.avgMood > prev.avgMood + 0.2
                  ? "Mood is trending up from last week 🌤️"
                  : cur.avgMood < prev.avgMood - 0.2
                    ? "A heavier week than last. Be gentle with yourself."
                    : "Mood is holding steady week to week."
                : "Check in a few days and the pattern will appear here."}
            </p>
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            title="Month heatmap"
            hint="Colour is habits tended; the face is mood. Tap a day to open it."
            action={
              <span className="row">
                <Button variant="ghost" onClick={() => shiftMonth(-1)} aria-label="Previous month">←</Button>
                <strong style={{ fontFamily: "var(--serif)" }}>
                  {first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </strong>
                <Button
                  variant="ghost" onClick={() => shiftMonth(1)} aria-label="Next month"
                  disabled={month >= todayKey.slice(0, 7)}
                >→</Button>
              </span>
            }
          />
          <div className="moodcal heatmap">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="mc empty"><span className="num" style={{ fontWeight: 700 }}>{d}</span></div>
            ))}
            {Array.from({ length: leadBlanks }).map((_, i) => (
              <div key={`b${i}`} className="mc empty" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const key = `${monthStart.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
              const d = state.days[key];
              const level = heatLevel(d ? doneCount(state, d) : 0, state.habits.length);
              const future = key > todayKey;
              return (
                <button
                  key={key}
                  className={`mc heat-${level}${key === todayKey ? " today" : ""}`}
                  title={key}
                  aria-label={`Open ${key}`}
                  disabled={future}
                  onClick={() => openDay(key)}
                >
                  <span className="heat-day">{i + 1}</span>
                  <span className="heat-mood">{d?.mood ? MOODS[d.mood - 1] : ""}</span>
                </button>
              );
            })}
          </div>
          <p className="hint" style={{ margin: "12px 0 0" }}>
            This month so far: {monthStats.done}/{monthPossible} habits
            ({monthPossible ? Math.round((monthStats.done / monthPossible) * 100) : 0}%)
            · avg mood {monthStats.avgMood ? monthStats.avgMood.toFixed(1) : "—"}
            · avg sleep {fmtSleep(monthStats.avgSleep)}
            · {monthStats.water} glasses of water
            · journaled {monthStats.journalDays} days
          </p>
        </Card>
      </Reveal>

      <div className="grid2">
        <Reveal>
          <Card>
            <SectionHeading title="Consistency" hint="The last 38 weeks, one square a day." />
            <div className="consistency38" aria-hidden="true">
              {consistency38.map((c) => (
                <span key={c.key} className={`c38 heat-${Math.max(0, c.level)}${c.level < 0 ? " future" : ""}`} title={c.key} />
              ))}
            </div>
            <div className="row" style={{ gap: 6, marginTop: 10 }}>
              <span className="small">less</span>
              {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`c38 heat-${l}`} />)}
              <span className="small">more</span>
            </div>
          </Card>
        </Reveal>
        <Reveal>
          <Card>
            <SectionHeading title="Sleep history" hint="Last 14 nights. The line is 8 hours." />
            <div className="sleep-history" aria-hidden="true">
              {sleepHistory.map((n) => (
                <div key={n.key} className="sleep-col" title={`${n.key}: ${n.mins ? fmtSleep(n.mins) : "not tracked"}`}>
                  <div
                    className="sleep-bar"
                    style={{ height: n.mins ? `${Math.min(100, (n.mins / 600) * 100)}%` : "3%" }}
                  />
                  <div className="sleep-dow">
                    {fromKey(n.key).toLocaleDateString("en-IN", { weekday: "narrow" })}
                  </div>
                </div>
              ))}
              <span className="sleep-goal-line" />
            </div>
            <p className="hint" style={{ margin: "10px 0 0" }}>
              {sleepHistory.some((n) => n.mins)
                ? "Patterns, not pressure — rest counts too 🌙"
                : "Add sleep in Today and your nights will appear here."}
            </p>
          </Card>
        </Reveal>
      </div>
    </>
  );
}
