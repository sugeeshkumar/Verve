"use client";

// Life — money (existing feature, extracted Phase 1). Categories, monthly
// overview and Plans arrive in Phase 5 on the v2 fields already in place.

import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, PageHeading, Reveal, SectionHeading, inr,
} from "@/components/ui/primitives";
import { uid } from "@/lib/store";

export default function LifeView() {
  const { state, patch, todayKey } = usePlanner();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"in" | "out" | "save">("out");

  const totals = useMemo(() => {
    const t = { in: 0, out: 0, save: 0 };
    for (const m of state.money) t[m.type] += m.amount;
    return t;
  }, [state.money]);

  const monthTotals = useMemo(() => {
    const prefix = todayKey.slice(0, 7);
    const t = { in: 0, out: 0, save: 0 };
    for (const m of state.money)
      if (m.date.startsWith(prefix)) t[m.type] += m.amount;
    return t;
  }, [state.money, todayKey]);

  return (
    <>
      <PageHeading eyebrow="Life" title="Money, kept light" sub="A gentle nudge, not accounting." />

      <div className="grid3">
        <Reveal><Card className="widget">
          <div className="widget-label">In · this month</div>
          <div className="widget-big">{inr(monthTotals.in)}</div>
          <div className="widget-sub">all time {inr(totals.in)}</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Out · this month</div>
          <div className="widget-big">{inr(monthTotals.out)}</div>
          <div className="widget-sub">all time {inr(totals.out)}</div>
        </Card></Reveal>
        <Reveal><Card className="widget">
          <div className="widget-label">Saved · this month</div>
          <div className="widget-big">{inr(monthTotals.save)}</div>
          <div className="widget-sub">all time {inr(totals.save)}</div>
        </Card></Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading title="Recent entries" hint="Your latest money movements." />
          {state.money.length === 0 && (
            <EmptyState>No entries yet — keep it light, this is a nudge, not accounting.</EmptyState>
          )}
          {state.money.slice(-10).reverse().map((m) => (
            <div key={m.id} className="item">
              <div className="grow">
                <div className="title">{m.label}</div>
                <div className="meta">
                  {m.date} · {m.type}{m.category ? ` · ${m.category}` : ""}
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
          <div className="addrow">
            <input
              type="text" value={label} placeholder="What was it?"
              aria-label="Money entry label"
              onChange={(e) => setLabel(e.target.value)}
            />
            <input
              type="number" value={amount} placeholder="₹"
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
            <Button
              onClick={() => {
                const amt = Number(amount);
                if (!label.trim() || !amt) return;
                patch((s) => {
                  s.money.push({
                    id: uid(), date: todayKey, label: label.trim(),
                    amount: amt, type,
                  });
                  return s;
                });
                setLabel(""); setAmount("");
              }}
            >
              Add
            </Button>
          </div>
        </Card>
      </Reveal>
    </>
  );
}
