"use client";

// Life — Phase 5: money with categories, monthly overview and history,
// plus Plans (important dates, events, future plans) on the v2 plans field.

import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, PageHeading, ProgressBar, Reveal, SectionHeading,
  fmtDate, inr,
} from "@/components/ui/primitives";
import { fromKey, lifeBalance, nextPlanDate, uid } from "@/lib/store";
import BloomRooms from "./BloomRooms";
import BloomVision from "./BloomVision";

const CATEGORIES = [
  "🍚 Food", "🚌 Travel", "🏠 Home", "🛍️ Shopping", "🎬 Fun",
  "💊 Health", "📚 Learning", "🎁 Gifts", "🧾 Bills", "🌱 Other",
];

function monthLabel(prefix: string) {
  return fromKey(`${prefix}-01`).toLocaleDateString("en-IN", {
    month: "long", year: "numeric",
  });
}
function shiftMonth(prefix: string, by: number) {
  const d = fromKey(`${prefix}-01`);
  d.setMonth(d.getMonth() + by);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function LifeView() {
  const { state, patch, todayKey } = usePlanner();
  const thisMonth = todayKey.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"in" | "out" | "save">("out");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState(todayKey);
  const [filter, setFilter] = useState<"all" | "in" | "out" | "save">("all");

  const [planTitle, setPlanTitle] = useState("");
  const [planDate, setPlanDate] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [planRepeat, setPlanRepeat] = useState(false);

  const monthEntries = useMemo(
    () => state.money.filter((m) => m.date.startsWith(month)),
    [state.money, month]
  );
  const totals = useMemo(() => {
    const t = { in: 0, out: 0, save: 0 };
    for (const m of monthEntries) t[m.type] += m.amount;
    return t;
  }, [monthEntries]);
  const allTotals = useMemo(() => {
    const t = { in: 0, out: 0, save: 0 };
    for (const m of state.money) t[m.type] += m.amount;
    return t;
  }, [state.money]);
  const savingsRate = totals.in > 0 ? Math.round((totals.save / totals.in) * 100) : null;
  const left = totals.in - totals.out - totals.save;

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of monthEntries)
      if (m.type === "out") map.set(m.category || "🌱 Other", (map.get(m.category || "🌱 Other") ?? 0) + m.amount);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthEntries]);

  const history = useMemo(() => {
    const months = [...new Set(state.money.map((m) => m.date.slice(0, 7)))].sort().reverse();
    return months.map((prefix) => {
      const t = { in: 0, out: 0, save: 0 };
      for (const m of state.money) if (m.date.startsWith(prefix)) t[m.type] += m.amount;
      return { prefix, ...t };
    });
  }, [state.money]);

  const visible = monthEntries
    .filter((m) => filter === "all" || m.type === filter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const upcoming = state.plans
    .filter((p) => !p.done)
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const donePlans = state.plans.filter((p) => p.done);
  const daysUntil = (key: string) => {
    if (!key) return null;
    const ms = fromKey(key).getTime() - fromKey(todayKey).getTime();
    return Math.round(ms / 86400000);
  };

  return (
    <>
      <PageHeading eyebrow="Life" title="Money & plans, kept light" sub="A gentle nudge, not accounting." />

      <Reveal>
        <Card>
          <SectionHeading
            title="Life balance"
            hint="The last 30 days, from what you already track. No new homework."
          />
          <div className="life-balance">
            <svg viewBox="0 0 200 200" className="life-rings" aria-hidden="true">
              {lifeBalance(state, todayKey).map((area, i) => {
                const r = 88 - i * 12;
                const c = 2 * Math.PI * r;
                const colours = ["#5da86b", "#2e86c9", "#6b5ca5", "#e0a83c", "#b45a38", "#8a6d4a", "#2e6b6b"];
                return (
                  <g key={area.label}>
                    <circle cx="100" cy="100" r={r} fill="none" stroke="var(--line)" strokeWidth="8" opacity="0.55" />
                    <circle
                      cx="100" cy="100" r={r} fill="none"
                      stroke={colours[i % colours.length]} strokeWidth="8" strokeLinecap="round"
                      strokeDasharray={`${area.value * c} ${c}`}
                      transform="rotate(-90 100 100)"
                    />
                  </g>
                );
              })}
              <text x="100" y="96" textAnchor="middle" className="life-rings-pct">
                {Math.round(
                  (lifeBalance(state, todayKey).reduce((sum, a) => sum + a.value, 0) /
                    lifeBalance(state, todayKey).length) * 100
                )}%
              </text>
              <text x="100" y="116" textAnchor="middle" className="life-rings-label">in balance</text>
            </svg>
            <div className="life-areas">
              {lifeBalance(state, todayKey).map((area) => (
                <div key={area.label} className="life-area">
                  <span aria-hidden="true">{area.icon}</span>
                  <span className="life-area-name">{area.label}</span>
                  <span className="life-area-hint">{area.hint}</span>
                  <strong>{Math.round(area.value * 100)}%</strong>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Reveal>

      <nav className="day-nav" aria-label="Choose month">
        <Button variant="ghost" onClick={() => setMonth(shiftMonth(month, -1))}>← Previous month</Button>
        <span className="day-nav-label">{monthLabel(month)}{month === thisMonth ? " · this month" : ""}</span>
        <span className="row">
          {month !== thisMonth && (
            <Button variant="ghost" onClick={() => setMonth(thisMonth)}>This month</Button>
          )}
          <Button
            variant="ghost"
            disabled={month >= thisMonth}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            Next month →
          </Button>
        </span>
      </nav>

      <div className="grid3">
        <Reveal><Card className="widget">
          <div className="widget-label">In · {monthLabel(month)}</div>
          <div className="widget-big">{inr(totals.in)}</div>
          <div className="widget-sub">all time {inr(allTotals.in)}</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Out · {monthLabel(month)}</div>
          <div className="widget-big">{inr(totals.out)}</div>
          <div className="widget-sub">all time {inr(allTotals.out)}</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Saved · {monthLabel(month)}</div>
          <div className="widget-big">{inr(totals.save)}</div>
          <div className="widget-sub">
            {savingsRate !== null ? `${savingsRate}% of income saved · ` : ""}
            {left >= 0 ? `${inr(left)} still unspent` : `${inr(-left)} over income`}
          </div>
        </Card></Reveal>
      </div>

      <div className="grid2">
        <Reveal>
          <Card>
            <SectionHeading title="Where it went" hint={`Spending by category, ${monthLabel(month)}.`} />
            {byCategory.length === 0 && <EmptyState>No spending logged this month.</EmptyState>}
            {byCategory.map(([cat, amt]) => (
              <div key={cat} className="consistency-row">
                <span className="consistency-name">{cat}</span>
                <span className="consistency-bar">
                  <ProgressBar
                    value={totals.out ? amt / totals.out : 0}
                    label={`${cat}: ${inr(amt)}`}
                  />
                </span>
                <span className="consistency-count" style={{ minWidth: 74 }}>{inr(amt)}</span>
              </div>
            ))}
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading title="Monthly history" hint="Tap a month to look closer." />
            {history.length === 0 && <EmptyState>Your months will gather here.</EmptyState>}
            {history.map((h) => (
              <button
                key={h.prefix}
                className={`month-row${h.prefix === month ? " sel" : ""}`}
                onClick={() => setMonth(h.prefix)}
                aria-pressed={h.prefix === month}
              >
                <span className="month-name">{monthLabel(h.prefix)}</span>
                <span className="month-nums">
                  <span className="pos">+{inr(h.in)}</span>
                  <span className="neg">−{inr(h.out)}</span>
                  <span className="sav">🪴 {inr(h.save)}</span>
                </span>
              </button>
            ))}
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading title="Entries" hint={`${monthLabel(month)} — newest first.`} />
          <div className="filterrow" role="group" aria-label="Filter entries">
            {(["all", "in", "out", "save"] as const).map((f) => (
              <button
                key={f}
                className={filter === f ? "chip sel" : "chip"}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "in" ? "In" : f === "out" ? "Out" : "Saved"}
              </button>
            ))}
          </div>
          {visible.length === 0 && (
            <EmptyState>No entries here yet — keep it light, this is a nudge, not accounting.</EmptyState>
          )}
          {visible.map((m) => (
            <div key={m.id} className="item">
              <div className="grow">
                <div className="title">{m.label}</div>
                <div className="meta">
                  {fmtDate(m.date)} · {m.type === "save" ? "saved" : m.type}
                  {m.category ? ` · ${m.category}` : ""}
                </div>
              </div>
              <strong>{m.type === "out" ? "−" : "+"}{inr(m.amount)}</strong>
              <button
                className="iconbtn"
                aria-label={`Delete entry ${m.label}`}
                onClick={() =>
                  patch((s) => { s.money = s.money.filter((x) => x.id !== m.id); return s; })
                }
              >
                ✕
              </button>
            </div>
          ))}
          <div className="addrow" style={{ flexWrap: "wrap" }}>
            <input
              type="text" value={label} placeholder="What was it?"
              aria-label="Money entry label"
              onChange={(e) => setLabel(e.target.value)}
            />
            <input
              type="number" value={amount} placeholder="₹" min={0}
              aria-label="Amount in rupees" style={{ maxWidth: 120 }}
              onChange={(e) => setAmount(e.target.value)}
            />
            <select
              value={type} aria-label="Entry type" style={{ maxWidth: 120 }}
              onChange={(e) => setType(e.target.value as typeof type)}
            >
              <option value="out">Out</option>
              <option value="in">In</option>
              <option value="save">Save</option>
            </select>
            <select
              value={category} aria-label="Category" style={{ maxWidth: 170 }}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="date" value={date} max={todayKey}
              aria-label="Entry date" style={{ maxWidth: 175 }}
              onChange={(e) => setDate(e.target.value || todayKey)}
            />
            <Button
              onClick={() => {
                const amt = Math.abs(Number(amount));
                if (!label.trim() || !amt) return;
                patch((s) => {
                  s.money.push({
                    id: uid(), date, label: label.trim(), amount: amt, type,
                    ...(type === "out" ? { category } : {}),
                  });
                  return s;
                });
                setLabel(""); setAmount("");
                setMonth(date.slice(0, 7));
              }}
            >
              Add
            </Button>
          </div>
        </Card>
      </Reveal>

      {/* ── plans ─────────────────────────────────────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="Plans & important dates 🗓️"
            hint="Things you're looking forward to. On the day itself, it also appears on your Home dashboard."
          />
          {upcoming.length === 0 && (
            <EmptyState>Nothing planned yet — a trip, a birthday, a small hope?</EmptyState>
          )}
          {upcoming.map((p) => {
            const n = daysUntil(nextPlanDate(p, todayKey) ?? p.date);
            return (
              <div key={p.id} className="item">
                <button
                  className="milestone"
                  aria-pressed={false}
                  aria-label={`Mark plan done: ${p.title}`}
                  onClick={() =>
                    patch((s) => {
                      s.plans.find((x) => x.id === p.id)!.done = true;
                      return s;
                    })
                  }
                >
                  <span className="box" aria-hidden="true" />
                </button>
                <div className="grow">
                  <input
                    type="text" value={p.title} aria-label="Plan title"
                    className="goal-title-input"
                    onChange={(e) => patch((st) => {
                      st.plans.find((x) => x.id === p.id)!.title = e.target.value;
                      return st;
                    })}
                  />
                  <div className="row goal-target-row">
                    <input
                      type="date" value={p.date} aria-label="Plan date"
                      onChange={(e) => patch((st) => {
                        st.plans.find((x) => x.id === p.id)!.date = e.target.value;
                        return st;
                      })}
                    />
                    <button
                      className={p.repeatYearly ? "chip sel" : "chip"}
                      aria-pressed={!!p.repeatYearly}
                      onClick={() => patch((st) => {
                        const plan = st.plans.find((x) => x.id === p.id)!;
                        if (plan.repeatYearly) delete plan.repeatYearly;
                        else plan.repeatYearly = true;
                        return st;
                      })}
                    >
                      🔁 yearly
                    </button>
                    <span className="meta">
                      {p.date ? fmtDate(nextPlanDate(p, todayKey) ?? p.date) : "someday"}
                      {n !== null && (
                        n === 0 ? " · today 🎉"
                        : n === 1 ? " · tomorrow"
                        : n > 1 ? ` · in ${n} days`
                        : ` · ${-n} day${n === -1 ? "" : "s"} ago`
                      )}
                    </span>
                  </div>
                  <input
                    type="text" value={p.note} placeholder="Note (optional)"
                    aria-label="Plan note"
                    onChange={(e) => patch((st) => {
                      st.plans.find((x) => x.id === p.id)!.note = e.target.value;
                      return st;
                    })}
                  />
                </div>
                <button
                  className="iconbtn"
                  aria-label={`Delete plan ${p.title}`}
                  onClick={() =>
                    patch((s) => { s.plans = s.plans.filter((x) => x.id !== p.id); return s; })
                  }
                >
                  ✕
                </button>
              </div>
            );
          })}
          <div className="addrow" style={{ flexWrap: "wrap" }}>
            <input
              type="text" value={planTitle}
              placeholder="Plan, e.g. Amma's birthday, trip to the hills…"
              aria-label="Plan title"
              onChange={(e) => setPlanTitle(e.target.value)}
            />
            <input
              type="date" value={planDate}
              aria-label="Plan date (optional)" style={{ maxWidth: 175 }}
              onChange={(e) => setPlanDate(e.target.value)}
            />
            <input
              type="text" value={planNote}
              placeholder="Note (optional)"
              aria-label="Plan note" style={{ maxWidth: 220 }}
              onChange={(e) => setPlanNote(e.target.value)}
            />
            <button
              className={planRepeat ? "chip sel" : "chip"}
              aria-pressed={planRepeat}
              onClick={() => setPlanRepeat(!planRepeat)}
            >
              🔁 yearly
            </button>
            <Button
              onClick={() => {
                if (!planTitle.trim()) return;
                patch((s) => {
                  s.plans.push({
                    id: uid(), title: planTitle.trim(), date: planDate,
                    note: planNote.trim(), done: false,
                    ...(planRepeat ? { repeatYearly: true } : {}),
                  });
                  return s;
                });
                setPlanTitle(""); setPlanDate(""); setPlanNote(""); setPlanRepeat(false);
              }}
            >
              Add plan
            </Button>
          </div>

          {donePlans.length > 0 && (
            <details className="archived">
              <summary>Done & dusted ({donePlans.length})</summary>
              {donePlans.map((p) => (
                <div key={p.id} className="item">
                  <div className="grow">
                    <div className="title" style={{ opacity: 0.7, textDecoration: "line-through" }}>
                      {p.title}
                    </div>
                    {p.date && <div className="meta">{fmtDate(p.date)}</div>}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      patch((s) => {
                        s.plans.find((x) => x.id === p.id)!.done = false;
                        return s;
                      })
                    }
                  >
                    Reopen
                  </Button>
                  <button
                    className="iconbtn"
                    aria-label={`Delete plan ${p.title}`}
                    onClick={() =>
                      patch((s) => { s.plans = s.plans.filter((x) => x.id !== p.id); return s; })
                    }
                  >
                    ✕
                  </button>
                </div>
              ))}
            </details>
          )}
        </Card>
      </Reveal>
      <BloomRooms />
      <BloomVision />
    </>
  );
}
