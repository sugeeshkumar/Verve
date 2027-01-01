"use client";

// CalendarBoard — week time-grid like Sugeesh's reference screenshots:
// days across, hours down, event blocks, tap a slot to add, drag a
// block to move it (snap 30 min), Day/Week/Month views, quick-add
// parsing ("Dentist Tuesday 9am"). Plans/important dates ride along
// as all-day chips. Botanical Verve styling, not the reference's blue.

import { useEffect, useRef, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";
import {
  EVENT_COLORS, eventColor, eventsForDay, fmtTime, parseQuickEvent, snap30,
} from "@/lib/calendar";
import Link from "next/link";
import { addDays, fromKey, plansForDay, uid, type CalEvent } from "@/lib/store";
import { workoutsOnDay } from "@/features/gym/hub";

const START_HOUR = 5;
const END_HOUR = 23;
const HOUR_PX = 46;
const GRID_H = (END_HOUR - START_HOUR) * HOUR_PX;
const topFor = (min: number) => ((min - START_HOUR * 60) / 60) * HOUR_PX;
const heightFor = (dur: number) => Math.max(24, (dur / 60) * HOUR_PX - 3);

type View = "day" | "week" | "month";

export default function CalendarBoard() {
  const { state, todayKey, patch } = usePlanner();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(todayKey); // any day in shown period
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quick, setQuick] = useState("");
  const [stickerEmoji, setStickerEmoji] = useState("⭐");
  const [stickerText, setStickerText] = useState("");
  const [placing, setPlacing] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const [drag, setDrag] = useState<{
    id: string; dx: number; dy: number; moved: boolean;
  } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Phone opens on Day (week grid is cramped); desktop on Week.
  useEffect(() => {
    if (window.innerWidth < 640) setView("day");
  }, []);

  const monday = (() => {
    const d = fromKey(anchor);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return addDays(anchor, -((fromKey(anchor).getDay() + 6) % 7));
  })();
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const dayKeys = view === "day" ? [anchor] : weekKeys;

  const shift = (by: number) => {
    if (view === "month") {
      const d = fromKey(anchor);
      d.setMonth(d.getMonth() + by);
      setAnchor(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d.getDate(), 28)).padStart(2, "0")}`);
    } else {
      setAnchor(addDays(anchor, by * (view === "week" ? 7 : 1)));
    }
  };

  const addEvent = (ev: Omit<CalEvent, "id">) => {
    const id = uid();
    patch((s) => { s.events.push({ ...ev, id }); return s; });
    setSelectedId(id);
    setAnchor(ev.date);
  };

  const quickAdd = () => {
    const parsed = parseQuickEvent(quick, todayKey);
    if (!parsed) return;
    addEvent({ ...parsed, color: "sage" });
    setQuick("");
  };

  // Tap-to-add fires on pointer UP with almost no movement, so starting
  // a scroll on the calendar never creates an event (same lesson as the
  // petals). Movement or a long press cancels the tap.
  const tapStart = useRef<{ x: number; y: number; t: number } | null>(null);
  const tapSlotDown = (e: React.PointerEvent<HTMLDivElement>) => {
    tapStart.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  };
  const tapSlotUp = (dateKey: string, e: React.PointerEvent<HTMLDivElement>) => {
    const start = tapStart.current;
    tapStart.current = null;
    if (!start) return;
    if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 10) return;
    if (Date.now() - start.t > 600) return;
    if ((e.target as HTMLElement).closest(".cal-event")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const min = snap30(START_HOUR * 60 + ((e.clientY - rect.top) / HOUR_PX) * 60);
    if (placing) { addSticker(dateKey); return; }
    if (moveMode && selectedId) {
      patch((st) => { const t = st.events.find((x) => x.id === selectedId);
        if (t) { t.date = dateKey; t.startMin = min; } return st; });
      setMoveMode(false); return;
    }
    addEvent({ title: "New event", date: dateKey, startMin: min, durationMin: 60, color: "sage" });
  };

  // Drag to move: pointer capture on the block, snap to 30 min + day column.
  const startDrag = (ev: CalEvent, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    let moved = false;
    const colWidth = () => {
      const grid = gridRef.current;
      if (!grid) return 120;
      const cols = grid.querySelectorAll(".cal-daycol");
      return cols[0]?.getBoundingClientRect().width ?? 120;
    };
    const move = (me: PointerEvent) => {
      const dx = me.clientX - startX, dy = me.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (moved) setDrag({ id: ev.id, dx, dy, moved });
    };
    const up = (ue: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDrag(null);
      if (!moved) { setSelectedId(ev.id); return; }
      const dayDelta = Math.round((ue.clientX - startX) / colWidth());
      const minDelta = snap30(((ue.clientY - startY) / HOUR_PX) * 60);
      patch((s) => {
        const target = s.events.find((x) => x.id === ev.id);
        if (target) {
          target.date = addDays(target.date, dayDelta);
          target.startMin = Math.min(1410, Math.max(START_HOUR * 60, snap30(target.startMin + minDelta)));
        }
        return s;
      });
      setSelectedId(ev.id);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const addSticker = (dateKey: string) => {
    patch((st) => { st.bloom.stickers.push({ id: uid(), date: dateKey, emoji: stickerEmoji || "⭐", text: stickerText.trim() }); return st; });
    setPlacing(false); setStickerText("");
  };
  const stickersOn = (key: string) => state.bloom.stickers.filter((x) => x.date === key);
  const stickerChip = (st: { id: string; emoji: string; text: string }) => (
    <span key={st.id} className="cal-sticker" draggable title="Drag to another day"
      onDragStart={(e) => e.dataTransfer.setData("text/sticker", st.id)}
      onPointerDown={(e) => e.stopPropagation()}>
      {st.emoji} {st.text}
      <button aria-label={`Delete sticker ${st.text || st.emoji}`}
        onClick={() => patch((s) => { s.bloom.stickers = s.bloom.stickers.filter((x) => x.id !== st.id); return s; })}>✕</button>
    </span>
  );
  const dropSticker = (dateKey: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/sticker"); if (!id) return;
    patch((st) => { const t = st.bloom.stickers.find((x) => x.id === id); if (t) t.date = dateKey; return st; });
  };
  const selected = state.events.find((e) => e.id === selectedId) ?? null;
  const patchEvent = (fn: (e: CalEvent) => void) =>
    patch((s) => { const t = s.events.find((x) => x.id === selectedId); if (t) fn(t); return s; });

  const monthKeys = (() => {
    const first = fromKey(`${anchor.slice(0, 7)}-01`);
    const lead = (first.getDay() + 6) % 7;
    const start = addDays(`${anchor.slice(0, 7)}-01`, -lead);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  })();

  const title =
    view === "day"
      ? fromKey(anchor).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `${fromKey(monday).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${fromKey(addDays(monday, 6)).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
        : fromKey(anchor).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

  return (
    <Card className="calendar-card">
      <SectionHeading title="Calendar" hint="Tap a slot to add · drag a block to move it · stickers below." />
      <div className="cal-toolbar">
        <div className="cal-views" role="tablist" aria-label="Calendar view">
          {(["day", "week", "month"] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v}
              className={view === v ? "cal-view sel" : "cal-view"}
              onClick={() => setView(v)}>
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <div className="cal-nav">
          <Button variant="ghost" onClick={() => shift(-1)} aria-label="Previous">←</Button>
          <span className="cal-title">{title}</span>
          <Button variant="ghost" onClick={() => shift(1)} aria-label="Next">→</Button>
          {anchor !== todayKey && (
            <Button variant="ghost" onClick={() => setAnchor(todayKey)}>Today</Button>
          )}
        </div>
      </div>

      <div className="cal-quick">
        <input
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") quickAdd(); }}
          placeholder='Quick add — try "Dentist Tuesday 9am" or "Gym tomorrow 7am for 45 min"'
          aria-label="Quick add event"
        />
        <Button onClick={quickAdd}>Add</Button>
      </div>

      <div className="cal-quick" aria-label="Agenda stickers">
        <span aria-hidden="true">🏷️ Stickers</span>
        {["⭐", "🌸", "💜", "🎉", "✈️", "💪"].map((em) => (
          <button key={em} className={stickerEmoji === em ? "chip sel" : "chip"} aria-pressed={stickerEmoji === em}
            onClick={() => setStickerEmoji(em)}>{em}</button>
        ))}
        <input value={stickerText} onChange={(e) => setStickerText(e.target.value)}
          placeholder="Sticker note (optional)" aria-label="Sticker note" />
        <Button variant={placing ? undefined : "ghost"} aria-pressed={placing}
          onClick={() => setPlacing((v) => !v)}>{placing ? "Tap a day to place…" : "Place sticker"}</Button>
      </div>

      {view === "month" ? (
        <div className="cal-month">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="cal-month-dow">{d}</div>
          ))}
          {monthKeys.map((key) => {
            const inMonth = key.slice(0, 7) === anchor.slice(0, 7);
            const evs = eventsForDay(state.events, key);
            const plans = plansForDay(state, key);
            return (
              <button key={key}
                className={`cal-month-day${inMonth ? "" : " out"}${key === todayKey ? " today" : ""}`}
                onDragOver={(e) => e.preventDefault()} onDrop={dropSticker(key)}
                onClick={() => { if (placing) { addSticker(key); return; } setAnchor(key); setView("day"); }}>
                <span className="cal-month-num">{fromKey(key).getDate()}</span>
                {plans.map((p) => <span key={p.id} className="cal-month-chip plan">🗓 {p.title}</span>)}
                {workoutsOnDay(state.gym, key).map((w, i) => (
                  <span key={`w${i}`} className="cal-month-chip workout">
                    🏋️ {w.title} · {w.sets} sets
                  </span>
                ))}
                {evs.slice(0, 3).map((e) => (
                  <span key={e.id} className="cal-month-chip"
                    style={{ background: eventColor(e.color).bg, color: eventColor(e.color).ink }}>
                    {fmtTime(e.startMin)} {e.title}
                  </span>
                ))}
                {stickersOn(key).map(stickerChip)}
                {evs.length > 3 && <span className="cal-month-more">+{evs.length - 3} more</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="cal-scroll">
          <div className={`cal-grid${view === "day" ? " day" : ""}`} ref={gridRef}>
            <div className="cal-corner" />
            {dayKeys.map((key) => (
              <button key={key}
                className={`cal-dayhead${key === todayKey ? " today" : ""}`}
                onDragOver={(e) => e.preventDefault()} onDrop={dropSticker(key)}
                onClick={() => { if (placing) { addSticker(key); return; } setAnchor(key); setView("day"); }}>
                <span>{fromKey(key).toLocaleDateString("en-IN", { weekday: "short" })}</span>
                <strong>{fromKey(key).getDate()}</strong>
              </button>
            ))}
            <div className="cal-allday-label">All day</div>
            {dayKeys.map((key) => (
              <div key={key} className="cal-allday" onDragOver={(e) => e.preventDefault()} onDrop={dropSticker(key)}
                onClick={() => { if (placing) addSticker(key); }}>
                {plansForDay(state, key).map((p) => (
                  <span key={p.id} className="cal-plan-chip">🗓 {p.title}</span>
                ))}
                {stickersOn(key).map(stickerChip)}
                {workoutsOnDay(state.gym, key).map((w, i) => (
                  <Link key={`w${i}`} href="/gym/progress" className="cal-workout-chip"
                    aria-label={`Workout done: ${w.title}, ${w.sets} sets. Open Gym progress`}>
                    🏋️ {w.title} · {w.sets} sets
                  </Link>
                ))}
              </div>
            ))}
            <div className="cal-hours" style={{ height: GRID_H }}>
              {Array.from({ length: END_HOUR - START_HOUR }, (_, i) => (
                <span key={i} style={{ top: i * HOUR_PX }}>{fmtTime((START_HOUR + i) * 60)}</span>
              ))}
            </div>
            {dayKeys.map((key) => (
              <div key={key} className="cal-daycol" style={{ height: GRID_H }}
                onDragOver={(e) => e.preventDefault()} onDrop={dropSticker(key)}
                onPointerDown={tapSlotDown}
                onPointerUp={(e) => tapSlotUp(key, e)}
                onPointerCancel={() => { tapStart.current = null; }}>
                {key === todayKey && nowMin >= START_HOUR * 60 && nowMin <= END_HOUR * 60 && (
                  <div className="cal-now" style={{ top: topFor(nowMin) }} aria-hidden="true" />
                )}
                {eventsForDay(state.events, key).map((ev) => {
                  const c = eventColor(ev.color);
                  const isDragging = drag?.id === ev.id;
                  return (
                    <div key={ev.id}
                      className={`cal-event${ev.done ? " done" : ""}${selectedId === ev.id ? " sel" : ""}`}
                      style={{
                        top: topFor(ev.startMin),
                        height: heightFor(ev.durationMin),
                        background: c.bg, color: c.ink, borderLeftColor: c.edge,
                        transform: isDragging ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
                        zIndex: isDragging ? 5 : undefined,
                      }}
                      onPointerDown={(e) => { e.stopPropagation(); startDrag(ev, e); }}
                      role="button" tabIndex={0}
                      aria-label={`${ev.title}, ${fmtTime(ev.startMin)}`}
                      onKeyDown={(e) => { if (e.key === "Enter") setSelectedId(ev.id); }}>
                      <span className="cal-event-title">{ev.done ? "✓ " : ""}{ev.title}</span>
                      <span className="cal-event-time">{fmtTime(ev.startMin)}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <div className="cal-editor">
          <input
            value={selected.title}
            onChange={(e) => patchEvent((t) => { t.title = e.target.value; })}
            aria-label="Event title" placeholder="Event title"
          />
          <input type="date" value={selected.date}
            onChange={(e) => e.target.value && patchEvent((t) => { t.date = e.target.value; })}
            aria-label="Event date" />
          <input type="time"
            value={`${String(Math.floor(selected.startMin / 60)).padStart(2, "0")}:${String(selected.startMin % 60).padStart(2, "0")}`}
            onChange={(e) => {
              const [h, m] = e.target.value.split(":").map(Number);
              if (Number.isFinite(h)) patchEvent((t) => { t.startMin = h * 60 + (m || 0); });
            }}
            aria-label="Event start time" />
          <select value={selected.durationMin}
            onChange={(e) => patchEvent((t) => { t.durationMin = Number(e.target.value); })}
            aria-label="Event duration">
            {[15, 30, 45, 60, 90, 120, 180, 240].map((d) => (
              <option key={d} value={d}>{d < 60 ? `${d} min` : `${d / 60} hr`}</option>
            ))}
          </select>
          <div className="cal-colors" aria-label="Event colour">
            {EVENT_COLORS.map((c) => (
              <button key={c.id} aria-label={c.label} title={c.label}
                className={selected.color === c.id ? "cal-swatch sel" : "cal-swatch"}
                style={{ background: c.bg, borderColor: c.edge }}
                onClick={() => patchEvent((t) => { t.color = c.id; })} />
            ))}
          </div>
          <Button variant={moveMode ? undefined : "ghost"} aria-pressed={moveMode}
            onClick={() => setMoveMode((v) => !v)}>{moveMode ? "Tap new slot…" : "Tap to move"}</Button>
          <Button variant="ghost" onClick={() => patchEvent((t) => { t.date = addDays(t.date, -1); })}>← Day</Button>
          <Button variant="ghost" onClick={() => patchEvent((t) => { t.date = addDays(t.date, 1); })}>Day →</Button>
          <Button variant="ghost" onClick={() => patchEvent((t) => { t.done = !t.done; })}>
            {selected.done ? "Reopen" : "Done ✓"}
          </Button>
          <Button variant="ghost" onClick={() => {
            patch((s) => { s.events = s.events.filter((x) => x.id !== selected.id); return s; });
            setSelectedId(null);
          }}>Delete</Button>
          <Button variant="ghost" onClick={() => setSelectedId(null)}>Close</Button>
        </div>
      )}
    </Card>
  );
}
