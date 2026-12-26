"use client";

// QuickUpdate — one compact widget to update the day in seconds from
// Home: water, mood, energy, habit ticks, and the next calendar event.
// Everything writes to the same day record the rest of Verve reads.

import Link from "next/link";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Card, MOODS } from "@/components/ui/primitives";
import { MOOD_LABELS } from "@/components/planner/widgets";
import { addDays, emptyDay } from "@/lib/store";
import { eventsForDay, fmtTime } from "@/lib/calendar";

export default function QuickUpdate() {
  const { state, patchDay, todayKey } = usePlanner();
  const day = state.days[todayKey] ?? emptyDay();
  const waterGoal = state.settings.waterGoal;

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nextToday = eventsForDay(state.events, todayKey)
    .find((e) => !e.done && e.startMin + e.durationMin > nowMin);
  const nextTomorrow = eventsForDay(state.events, addDays(todayKey, 1))
    .find((e) => !e.done);
  const nextEvent = nextToday
    ? { ev: nextToday, when: nextToday.startMin > nowMin ? `today ${fmtTime(nextToday.startMin)}` : "now" }
    : nextTomorrow
      ? { ev: nextTomorrow, when: `tomorrow ${fmtTime(nextTomorrow.startMin)}` }
      : null;

  const toggleHabit = (id: string, xp: number) =>
    patchDay(todayKey, (d) => {
      if (d.doneHabits.includes(id)) {
        d.doneHabits = d.doneHabits.filter((x) => x !== id);
        if (d.habitXp) delete d.habitXp[id];
      } else {
        d.doneHabits = [...d.doneHabits, id];
        d.habitXp = { ...(d.habitXp ?? {}), [id]: xp };
      }
    });

  return (
    <Card className="quick-update">
      <div className="quick-update-head">
        <span className="widget-label">Quick update ⚡</span>
        {nextEvent ? (
          <Link href="/week" className="quick-next">
            🗓️ {nextEvent.ev.title} · {nextEvent.when}
          </Link>
        ) : (
          <Link href="/week" className="quick-next muted">🗓️ No events — plan one</Link>
        )}
      </div>

      <div className="quick-row">
        <div className="quick-block">
          <span className="quick-label">💧 Water {day.water}/{waterGoal}</span>
          <span className="quick-water">
            <button aria-label="Remove a glass"
              onClick={() => patchDay(todayKey, (d) => { d.water = Math.max(0, d.water - 1); })}>−</button>
            <span className="quick-drops" aria-hidden="true">
              {Array.from({ length: waterGoal }, (_, i) => (
                <i key={i} className={i < day.water ? "on" : ""} />
              ))}
            </span>
            <button aria-label="Add a glass"
              onClick={() => patchDay(todayKey, (d) => { d.water += 1; })}>+</button>
          </span>
        </div>

        <div className="quick-block">
          <span className="quick-label">Mood{day.mood ? ` · ${MOOD_LABELS[day.mood - 1]}` : ""}</span>
          <span className="quick-moods">
            {MOODS.map((face, i) => (
              <button key={i}
                className={day.mood === i + 1 ? "sel" : ""}
                aria-label={`Mood ${MOOD_LABELS[i]}`}
                aria-pressed={day.mood === i + 1}
                onClick={() => patchDay(todayKey, (d) => { d.mood = i + 1; })}>
                {face}
              </button>
            ))}
          </span>
        </div>

        <div className="quick-block">
          <span className="quick-label">Energy{day.energy ? ` · ${day.energy}/5` : ""}</span>
          <span className="quick-energy">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n}
                className={day.energy && day.energy >= n ? "on" : ""}
                style={{ height: 8 + n * 4 }}
                aria-label={`Energy ${n} of 5`}
                aria-pressed={day.energy === n}
                onClick={() => patchDay(todayKey, (d) => { d.energy = n; })} />
            ))}
          </span>
        </div>
      </div>

      {state.habits.length > 0 && (
        <div className="quick-habits">
          {state.habits.map((h) => {
            const done = day.doneHabits.includes(h.id);
            return (
              <button key={h.id}
                className={done ? "quick-habit done" : "quick-habit"}
                aria-pressed={done}
                onClick={() => toggleHabit(h.id, h.xp)}>
                {done ? "✓ " : ""}{h.icon} {h.name}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
