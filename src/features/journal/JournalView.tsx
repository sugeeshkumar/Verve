"use client";

// Journal — Phase 5: write today's reflection right here, rotating
// prompts, search + mood filter, month grouping, and quiet stats.
// Private and peaceful: everything stays on this device.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, MOODS, PageHeading, Reveal, SectionHeading,
  fmtDate,
} from "@/components/ui/primitives";
import { addDays, emptyDay, fromKey } from "@/lib/store";

const PROMPTS = [
  "What felt quietly good today?",
  "What is one small thing you're proud of this week?",
  "What would make tomorrow feel lighter?",
  "Who or what are you grateful for right now?",
  "What did your body ask for today — and did it get it?",
  "What is something you learned, however small?",
  "Describe today in one honest sentence.",
  "What are you carrying that you could set down tonight?",
  "Who made your day easier, and how?",
  "What would you tell yourself from a month ago?",
  "What does rest look like for you right now?",
  "What are you looking forward to, even a little?",
];

export default function JournalView() {
  const { state, patchDay, setSelectedDate, todayKey } = usePlanner();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<number | null>(null);
  const [promptIdx, setPromptIdx] = useState(
    () => fromKey(todayKey).getDate() % PROMPTS.length
  );
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [randomKey, setRandomKey] = useState<string | null>(null);

  const today = state.days[todayKey] ?? emptyDay();
  const prompt = PROMPTS[promptIdx];

  const allEntries = useMemo(
    () =>
      Object.entries(state.days)
        .filter(([, d]) => d.journal.trim() || d.goodThings.some((g) => g.trim()))
        .sort(([a], [b]) => b.localeCompare(a)),
    [state.days]
  );

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter(([, d]) =>
      (!q ||
        d.journal.toLowerCase().includes(q) ||
        d.goodThings.join(" ").toLowerCase().includes(q)) &&
      (moodFilter === null || d.mood === moodFilter)
    );
  }, [allEntries, query, moodFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const e of entries) {
      const month = e[0].slice(0, 7);
      if (!map.has(month)) map.set(month, []);
      map.get(month)!.push(e);
    }
    return [...map.entries()];
  }, [entries]);

  const totalWords = allEntries.reduce(
    (sum, [, d]) => sum + d.journal.trim().split(/\s+/).filter(Boolean).length, 0
  );
  // Journal streak: consecutive days up to today (or yesterday) with writing
  const journalStreak = useMemo(() => {
    const has = (k: string) =>
      Boolean(state.days[k]?.journal.trim() || state.days[k]?.goodThings.some((g) => g.trim()));
    let key = has(todayKey) ? todayKey : addDays(todayKey, -1);
    let n = 0;
    while (has(key)) { n += 1; key = addDays(key, -1); }
    return n;
  }, [state.days, todayKey]);

  const markSaved = () =>
    setSavedAt(new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }));

  const openDay = (key: string) => {
    setSelectedDate(key);
    router.push("/today");
  };

  const randomEntry = randomKey
    ? allEntries.find(([k]) => k === randomKey)
    : undefined;

  return (
    <>
      <PageHeading
        eyebrow="Journal"
        title="How are you, really?"
        sub="Private, peaceful, and only yours — it never leaves this device."
      />
      <div className="narrow">
        <div className="grid3">
          <Reveal><Card className="widget">
            <div className="widget-label">Entries</div>
            <div className="widget-big">{allEntries.length}</div>
            <div className="widget-sub">{totalWords.toLocaleString("en-IN")} words written</div>
          </Card></Reveal>
          <Reveal><Card className="widget">
            <div className="widget-label">Writing streak</div>
            <div className="widget-big">{journalStreak} <span style={{ fontSize: 17, color: "var(--muted)" }}>day{journalStreak === 1 ? "" : "s"}</span></div>
            <div className="widget-sub">a few honest lines count</div>
          </Card></Reveal>
          <Reveal><Card className="widget">
            <div className="widget-label">Revisit</div>
            <div style={{ marginTop: 8 }}>
              <Button
                variant="ghost"
                disabled={allEntries.length === 0}
                onClick={() =>
                  setRandomKey(allEntries[Math.floor(Math.random() * allEntries.length)][0])
                }
              >
                🎲 A random day
              </Button>
            </div>
            <div className="widget-sub">from your own pages</div>
          </Card></Reveal>
        </div>

        <Reveal>
          <Card>
            <SectionHeading
              title="This month in ink"
              hint="A dot for every day you wrote. Tap a day to open it."
            />
            <div className="journal-dots">
              {Array.from({ length: new Date(fromKey(todayKey).getFullYear(), fromKey(todayKey).getMonth() + 1, 0).getDate() }, (_, i) => {
                const key = `${todayKey.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
                const d = state.days[key];
                const wrote = !!(d?.journal.trim() || d?.goodThings.some((g) => g.trim()));
                return (
                  <button
                    key={key}
                    className={`journal-dot${wrote ? " wrote" : ""}${key === todayKey ? " today" : ""}`}
                    disabled={key > todayKey}
                    aria-label={`${key}${wrote ? ", wrote" : ""}`}
                    title={key}
                    onClick={() => { setSelectedDate(key); router.push("/today"); }}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </Card>
        </Reveal>

        {randomEntry && (
          <Reveal>
            <Card className="revisit">
              <div className="row spread">
                <div className="j-date">
                  {fmtDate(randomEntry[0])} {randomEntry[1].mood ? MOODS[randomEntry[1].mood - 1] : ""}
                </div>
                <button className="iconbtn" aria-label="Close revisit" onClick={() => setRandomKey(null)}>
                  ✕
                </button>
              </div>
              {randomEntry[1].goodThings.some((g) => g.trim()) && (
                <div className="j-good">
                  {randomEntry[1].goodThings.filter((g) => g.trim()).join(" · ")}
                </div>
              )}
              {randomEntry[1].journal.trim() && <p className="j-text">{randomEntry[1].journal}</p>}
            </Card>
          </Reveal>
        )}

        <Reveal>
          <Card>
            <SectionHeading
              title="Tonight's page"
              hint={fmtDate(todayKey)}
              action={
                <Button
                  variant="ghost"
                  onClick={() => setPromptIdx((i) => (i + 1) % PROMPTS.length)}
                >
                  ↻ Another prompt
                </Button>
              }
            />
            <p className="journal-prompt">“{prompt}”</p>

            <label className="small">Three good things</label>
            {[0, 1, 2].map((i) => (
              <input
                key={i}
                type="text"
                value={today.goodThings[i]}
                placeholder={`${i + 1}. Something good, however small…`}
                aria-label={`Good thing ${i + 1}`}
                style={{ marginBottom: 8 }}
                onChange={(e) => {
                  patchDay(todayKey, (d) => {
                    d.goodThings = [...d.goodThings] as typeof d.goodThings;
                    d.goodThings[i] = e.target.value;
                  });
                  markSaved();
                }}
              />
            ))}

            <label className="small" htmlFor="journal-today">On your mind</label>
            <textarea
              id="journal-today"
              rows={6}
              value={today.journal}
              placeholder="Write freely — nobody reads this but you…"
              onChange={(e) => {
                patchDay(todayKey, (d) => { d.journal = e.target.value; });
                markSaved();
              }}
            />
            <div className="row spread" style={{ marginTop: 8 }}>
              <span className="saved" style={{ marginTop: 0 }}>
                {savedAt ? `Saved ${savedAt} ✓` : "Saves as you type ✓"}
              </span>
              <Button
                variant="ghost"
                onClick={() => {
                  patchDay(todayKey, (d) => {
                    d.journal = d.journal.trim()
                      ? `${d.journal.trim()}\n\n${prompt}\n`
                      : `${prompt}\n`;
                  });
                  markSaved();
                  document.getElementById("journal-today")?.focus();
                }}
              >
                Start from the prompt
              </Button>
            </div>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading title="Past pages" hint="Search words, moments, people — or filter by mood." />
            <label className="small" htmlFor="journal-search" style={{ marginTop: 0 }}>
              Search past entries
            </label>
            <input
              id="journal-search"
              type="text"
              value={query}
              placeholder="Search your journal…"
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="faces" role="group" aria-label="Filter by mood" style={{ marginTop: 12 }}>
              {MOODS.map((m, i) => (
                <button
                  key={m}
                  className={moodFilter === i + 1 ? "face sel" : "face"}
                  aria-label={`Only mood ${i + 1} days`}
                  aria-pressed={moodFilter === i + 1}
                  onClick={() => setMoodFilter(moodFilter === i + 1 ? null : i + 1)}
                >
                  {m}
                </button>
              ))}
              {moodFilter !== null && (
                <Button variant="ghost" onClick={() => setMoodFilter(null)}>Clear</Button>
              )}
            </div>

            {entries.length === 0 && (
              <EmptyState>
                {query || moodFilter
                  ? "Nothing matches that yet."
                  : "No entries yet — your first reflection will live here 🪶"}
              </EmptyState>
            )}

            {grouped.map(([month, monthEntries]) => (
              <div key={month}>
                <h3 className="journal-month">
                  {fromKey(`${month}-01`).toLocaleDateString("en-IN", {
                    month: "long", year: "numeric",
                  })}
                </h3>
                {monthEntries.map(([key, d]) => (
                  <article key={key} className="journal-entry">
                    <div className="row spread">
                      <div className="j-date">
                        {fmtDate(key)} {d.mood ? MOODS[d.mood - 1] : ""}
                      </div>
                      <Button variant="ghost" onClick={() => openDay(key)}>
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
              </div>
            ))}
          </Card>
        </Reveal>
      </div>
    </>
  );
}
