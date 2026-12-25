"use client";

// Journal — browse past reflections (Phase 1 foundation over existing day
// entries; search + prompts deepen in Phase 5).

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, MOODS, PageHeading, Reveal, fmtDate,
} from "@/components/ui/primitives";

const PROMPTS = [
  "What felt quietly good today?",
  "What is one small thing you're proud of this week?",
  "What would make tomorrow feel lighter?",
  "Who or what are you grateful for right now?",
  "What did your body ask for today — and did it get it?",
];

export default function JournalView() {
  const { state, setSelectedDate, todayKey } = usePlanner();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const prompt = PROMPTS[new Date(todayKey).getDate() % PROMPTS.length];

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.entries(state.days)
      .filter(([, d]) => d.journal.trim() || d.goodThings.some((g) => g.trim()))
      .filter(([, d]) =>
        !q ||
        d.journal.toLowerCase().includes(q) ||
        d.goodThings.join(" ").toLowerCase().includes(q)
      )
      .sort(([a], [b]) => b.localeCompare(a));
  }, [state.days, query]);

  return (
    <>
      <PageHeading
        eyebrow="Journal"
        title="How are you, really?"
        sub="Private, peaceful, and only yours."
      />
      <div className="narrow">
        <Reveal>
          <Card>
            <p className="hint" style={{ marginBottom: 6 }}>Today's prompt</p>
            <p style={{ fontFamily: "var(--serif)", fontSize: 20, fontStyle: "italic" }}>
              {prompt}
            </p>
            <div style={{ marginTop: 16 }}>
              <Link className="btn" href="/today">Write in today's journal</Link>
            </div>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <label className="small" htmlFor="journal-search" style={{ marginTop: 0 }}>
              Search past entries
            </label>
            <input
              id="journal-search"
              type="text"
              value={query}
              placeholder="Search words, moments, people…"
              onChange={(e) => setQuery(e.target.value)}
            />
            {entries.length === 0 && (
              <EmptyState>
                {query
                  ? "Nothing matches that search yet."
                  : "No entries yet — your first reflection will live here 🪶"}
              </EmptyState>
            )}
            {entries.map(([key, d]) => (
              <article key={key} className="journal-entry">
                <div className="row spread">
                  <div className="j-date">
                    {fmtDate(key)} {d.mood ? MOODS[d.mood - 1] : ""}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => { setSelectedDate(key); router.push("/today"); }}
                  >
                    Open day
                  </Button>
                </div>
                {d.goodThings.some((g) => g.trim()) && (
                  <div className="j-good">
                    {d.goodThings.filter((g) => g.trim()).join(" · ")}
                  </div>
                )}
                {d.journal.trim() && <p className="j-text">{d.journal}</p>}
              </article>
            ))}
          </Card>
        </Reveal>
      </div>
    </>
  );
}
