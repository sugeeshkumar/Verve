"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Card, MOODS, PageHeading, Reveal, SectionHeading } from "@/components/ui/primitives";
import { addDays, doneCount, fromKey, toKey } from "@/lib/store";

export default function WeekView() {
  const { state, todayKey, selectedDate, setSelectedDate } = usePlanner();
  const router = useRouter();

  const monday = useMemo(() => {
    const d = fromKey(todayKey);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return toKey(d);
  }, [todayKey]);

  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekDone = weekKeys.reduce(
    (sum, k) => sum + (state.days[k] ? doneCount(state, state.days[k]) : 0), 0
  );
  const weekPossible = state.habits.length * 7;
  const moods = weekKeys
    .map((k) => state.days[k]?.mood)
    .filter((m): m is number => typeof m === "number");
  const avgMood = moods.length
    ? MOODS[Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) - 1]
    : "—";
  const waterTotal = weekKeys.reduce((sum, k) => sum + (state.days[k]?.water ?? 0), 0);

  const monthStart = todayKey.slice(0, 8) + "01";
  const first = fromKey(monthStart);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const leadBlanks = (first.getDay() + 6) % 7;

  const openDay = (key: string) => {
    setSelectedDate(key);
    router.push("/today");
  };

  return (
    <>
      <PageHeading eyebrow="Week" title="The week at a glance" sub="Patterns, not pressure." />
      <Reveal>
        <Card>
          <SectionHeading title="Your week" hint="Tap a day to open and edit it. The bar is habits done." />
          <div className="week">
            {weekKeys.map((key) => {
              const d = state.days[key];
              const pct = state.habits.length && d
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
                  <div className="bar"><div style={{ width: `${pct}%` }} /></div>
                </button>
              );
            })}
          </div>
        </Card>
      </Reveal>

      <div className="grid3">
        <Reveal><Card className="widget">
          <div className="widget-label">Habits this week</div>
          <div className="widget-big">{weekDone}<span style={{ fontSize: 17, color: "var(--muted)" }}> / {weekPossible}</span></div>
          <div className="widget-sub">{weekPossible ? Math.round((weekDone / weekPossible) * 100) : 0}% tended</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Average mood</div>
          <div className="widget-big">{avgMood}</div>
          <div className="widget-sub">{moods.length} check-in{moods.length === 1 ? "" : "s"} this week</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Water this week</div>
          <div className="widget-big">{waterTotal} <span style={{ fontSize: 17, color: "var(--muted)" }}>glasses</span></div>
          <div className="widget-sub">goal {state.settings.waterGoal * 7} for the week</div>
        </Card></Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            title="Mood calendar"
            hint={first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          />
          <div className="moodcal">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="mc empty"><span className="num" style={{ fontWeight: 700 }}>{d}</span></div>
            ))}
            {Array.from({ length: leadBlanks }).map((_, i) => (
              <div key={`b${i}`} className="mc empty" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const key = `${monthStart.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
              const mood = state.days[key]?.mood;
              return (
                <button
                  key={key}
                  className="mc"
                  title={key}
                  aria-label={`Open ${key}`}
                  onClick={() => openDay(key)}
                  style={{ cursor: "pointer", font: "inherit", color: "inherit" }}
                >
                  {mood ? MOODS[mood - 1] : <span className="num">{i + 1}</span>}
                </button>
              );
            })}
          </div>
        </Card>
      </Reveal>
    </>
  );
}
