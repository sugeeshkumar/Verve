"use client";

// Growth — Phase 4: goals with milestones/archive, a real bookshelf
// (covers, progress, ratings, notes), and Learning: skills with study
// sessions and gentle achievements. All on the v2 fields from Phase 1.

import { useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, PageHeading, ProgressBar, Reveal, SectionHeading,
  fmtDate,
} from "@/components/ui/primitives";
import { uid } from "@/lib/store";

const COVERS = ["📗", "📘", "📕", "📙", "📓", "🌿", "🌊", "🌙", "🦉", "🌸"];
const SKILL_ICONS = ["🌱", "🎹", "💻", "🗣️", "🎨", "📐", "🏃", "🧘", "🍳", "📷"];

function fmtMinutes(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export default function GrowthView() {
  const { state, patch, todayKey } = usePlanner();
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [bookFilter, setBookFilter] = useState<"all" | "want" | "reading" | "finished">("all");
  const [openBook, setOpenBook] = useState<string | null>(null);
  const [skillName, setSkillName] = useState("");
  const [sessionDraft, setSessionDraft] = useState<Record<string, { minutes: string; note: string }>>({});

  const activeGoals = state.goals.filter((g) => !g.archived);
  const archivedGoals = state.goals.filter((g) => g.archived);
  const books = state.books.filter((b) => bookFilter === "all" || b.status === bookFilter);
  const totalStudy = state.skills.reduce(
    (sum, sk) => sum + sk.sessions.reduce((s, x) => s + x.minutes, 0), 0
  );
  const totalSessions = state.skills.reduce((sum, sk) => sum + sk.sessions.length, 0);

  const achievements = [
    { icon: "🌱", label: "First study session", earned: totalSessions >= 1 },
    { icon: "📚", label: "First book finished", earned: state.books.some((b) => b.status === "finished") },
    { icon: "🎯", label: "A goal fully bloomed", earned: state.goals.some(
      (g) => g.milestones.length > 0 && g.milestones.every((m) => m.done)) },
    { icon: "⏳", label: "5 hours of learning", earned: totalStudy >= 300 },
    { icon: "🔁", label: "10 study sessions", earned: totalSessions >= 10 },
    { icon: "🏆", label: "3 books finished", earned: state.books.filter((b) => b.status === "finished").length >= 3 },
    { icon: "🌳", label: "25 hours of learning", earned: totalStudy >= 1500 },
  ];

  return (
    <>
      <PageHeading eyebrow="Growth" title="Where you're headed" sub="Planning softly, growing steadily." />

      {/* ── goals ─────────────────────────────────────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="Goals"
            hint={`${activeGoals.length} active. Press Enter in a milestone box to add it.`}
          />
          {activeGoals.length === 0 && (
            <EmptyState>No goals yet. One gentle goal is enough to start 🌱</EmptyState>
          )}
          {activeGoals.map((g) => {
            const doneMs = g.milestones.filter((m) => m.done).length;
            const complete = g.milestones.length > 0 && doneMs === g.milestones.length;
            return (
              <div key={g.id} className="item" style={{ alignItems: "flex-start" }}>
                <div className="grow">
                  <div className="title">{complete ? "🌳 " : ""}{g.title}</div>
                  {g.target && <div className="meta">by {g.target}</div>}
                  {g.milestones.length === 0 && (
                    <div className="meta">No milestones yet — add the first small step below.</div>
                  )}
                  {g.milestones.length > 0 && (
                    <div style={{ margin: "10px 0 4px", maxWidth: 340 }}>
                      <ProgressBar
                        value={doneMs / g.milestones.length}
                        label={`Goal progress ${doneMs} of ${g.milestones.length} milestones`}
                      />
                      <div className="meta" style={{ marginTop: 5 }}>
                        {doneMs}/{g.milestones.length} milestones
                        {complete ? " · complete — archive it with pride 🎉" : ""}
                      </div>
                    </div>
                  )}
                  {g.milestones.map((m) => (
                    <div key={m.id} className="row" style={{ gap: 4 }}>
                      <button
                        className={m.done ? "milestone done" : "milestone"}
                        aria-pressed={m.done}
                        onClick={() =>
                          patch((s) => {
                            const ms = s.goals.find((x) => x.id === g.id)!
                              .milestones.find((x) => x.id === m.id)!;
                            ms.done = !ms.done;
                            return s;
                          })
                        }
                      >
                        <span className="box" aria-hidden="true">{m.done ? "✓" : ""}</span>
                        {m.title}
                      </button>
                      <button
                        className="iconbtn"
                        aria-label={`Delete milestone ${m.title}`}
                        onClick={() =>
                          patch((s) => {
                            const goal = s.goals.find((x) => x.id === g.id)!;
                            goal.milestones = goal.milestones.filter((x) => x.id !== m.id);
                            return s;
                          })
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <div className="addrow">
                    <input
                      type="text"
                      placeholder="Add a milestone…"
                      aria-label={`Add milestone to ${g.title}`}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        const v = (e.target as HTMLInputElement).value.trim();
                        if (!v) return;
                        patch((s) => {
                          s.goals.find((x) => x.id === g.id)!
                            .milestones.push({ id: uid(), title: v, done: false });
                          return s;
                        });
                        (e.target as HTMLInputElement).value = "";
                      }}
                    />
                  </div>
                </div>
                <button
                  className="iconbtn"
                  aria-label={`Archive goal ${g.title}`}
                  title="Archive goal"
                  onClick={() =>
                    patch((s) => {
                      s.goals.find((x) => x.id === g.id)!.archived = true;
                      return s;
                    })
                  }
                >
                  🗄
                </button>
              </div>
            );
          })}
          <div className="addrow">
            <input
              type="text"
              value={goalTitle}
              placeholder="New goal, e.g. Solo trip somewhere 🌏"
              aria-label="New goal"
              onChange={(e) => setGoalTitle(e.target.value)}
            />
            <input
              type="text"
              value={goalTarget}
              placeholder="By when? (optional)"
              aria-label="Goal target"
              style={{ maxWidth: 180 }}
              onChange={(e) => setGoalTarget(e.target.value)}
            />
            <Button
              onClick={() => {
                if (!goalTitle.trim()) return;
                patch((s) => {
                  s.goals.push({
                    id: uid(), title: goalTitle.trim(), target: goalTarget.trim(), milestones: [],
                  });
                  return s;
                });
                setGoalTitle(""); setGoalTarget("");
              }}
            >
              Add goal
            </Button>
          </div>

          {archivedGoals.length > 0 && (
            <details className="archived">
              <summary>Archived goals ({archivedGoals.length})</summary>
              {archivedGoals.map((g) => (
                <div key={g.id} className="item">
                  <div className="grow">
                    <div className="title" style={{ opacity: 0.7 }}>{g.title}</div>
                    <div className="meta">
                      {g.milestones.filter((m) => m.done).length}/{g.milestones.length} milestones
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      patch((s) => {
                        delete s.goals.find((x) => x.id === g.id)!.archived;
                        return s;
                      })
                    }
                  >
                    Restore
                  </Button>
                  <button
                    className="iconbtn"
                    aria-label={`Delete archived goal ${g.title}`}
                    onClick={() =>
                      patch((s) => { s.goals = s.goals.filter((x) => x.id !== g.id); return s; })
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

      {/* ── bookshelf ─────────────────────────────────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="Bookshelf 📚"
            hint="Tap the tag to move a book along: want → reading → finished. Tap a book for progress, rating and notes."
          />
          <div className="filterrow" role="group" aria-label="Filter books">
            {(["all", "want", "reading", "finished"] as const).map((f) => (
              <button
                key={f}
                className={bookFilter === f ? "chip sel" : "chip"}
                aria-pressed={bookFilter === f}
                onClick={() => setBookFilter(f)}
              >
                {f} ({f === "all" ? state.books.length : state.books.filter((b) => b.status === f).length})
              </button>
            ))}
          </div>
          {books.length === 0 && (
            <EmptyState>
              {state.books.length === 0 ? "Nothing on the shelf yet." : "No books in this pile."}
            </EmptyState>
          )}
          <div className="shelf">
            {books.map((b) => (
              <div key={b.id} className="book">
                <button
                  className="book-cover"
                  aria-label={`${b.title}${b.author ? ` by ${b.author}` : ""}. Tap for details.`}
                  aria-expanded={openBook === b.id}
                  onClick={() => setOpenBook(openBook === b.id ? null : b.id)}
                >
                  <span className="book-emoji" aria-hidden="true">{b.cover || "📗"}</span>
                  <span className="book-title">{b.title}</span>
                  {b.author && <span className="book-author">{b.author}</span>}
                  {b.rating ? (
                    <span className="book-stars" aria-label={`Rated ${b.rating} of 5`}>
                      {"★".repeat(b.rating)}{"☆".repeat(5 - b.rating)}
                    </span>
                  ) : null}
                  {b.status === "reading" && typeof b.progress === "number" && (
                    <span className="book-progress">
                      <span style={{ width: `${b.progress}%` }} />
                    </span>
                  )}
                </button>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <button
                    className="tag"
                    aria-label={`${b.title} status: ${b.status}. Tap to change.`}
                    onClick={() =>
                      patch((s) => {
                        const book = s.books.find((x) => x.id === b.id)!;
                        book.status =
                          book.status === "want" ? "reading"
                          : book.status === "reading" ? "finished" : "want";
                        if (book.status === "finished") book.progress = 100;
                        return s;
                      })
                    }
                  >
                    {b.status}
                  </button>
                  <button
                    className="iconbtn"
                    aria-label={`Delete book ${b.title}`}
                    onClick={() =>
                      patch((s) => { s.books = s.books.filter((x) => x.id !== b.id); return s; })
                    }
                  >
                    ✕
                  </button>
                </div>

                {openBook === b.id && (
                  <div className="book-detail">
                    <label className="small">Cover</label>
                    <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                      {COVERS.map((c) => (
                        <button
                          key={c}
                          className={(b.cover || "📗") === c ? "face sel" : "face"}
                          style={{ width: 38, height: 38, fontSize: 18 }}
                          aria-label={`Cover ${c}`}
                          aria-pressed={(b.cover || "📗") === c}
                          onClick={() =>
                            patch((s) => {
                              s.books.find((x) => x.id === b.id)!.cover = c;
                              return s;
                            })
                          }
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <label className="small" htmlFor={`author-${b.id}`}>Author</label>
                    <input
                      id={`author-${b.id}`}
                      type="text"
                      value={b.author}
                      placeholder="Author"
                      onChange={(e) =>
                        patch((s) => {
                          s.books.find((x) => x.id === b.id)!.author = e.target.value;
                          return s;
                        })
                      }
                    />
                    <label className="small" htmlFor={`progress-${b.id}`}>
                      Progress — {b.progress ?? 0}%
                    </label>
                    <input
                      id={`progress-${b.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={b.progress ?? 0}
                      onChange={(e) =>
                        patch((s) => {
                          const book = s.books.find((x) => x.id === b.id)!;
                          book.progress = Number(e.target.value);
                          if (book.progress > 0 && book.status === "want") book.status = "reading";
                          if (book.progress === 100) book.status = "finished";
                          return s;
                        })
                      }
                    />
                    <label className="small">Rating</label>
                    <div className="row" role="group" aria-label={`Rate ${b.title}`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          className="star"
                          aria-label={`${n} star${n === 1 ? "" : "s"}`}
                          aria-pressed={b.rating === n}
                          onClick={() =>
                            patch((s) => {
                              const book = s.books.find((x) => x.id === b.id)!;
                              book.rating = book.rating === n ? null : n;
                              return s;
                            })
                          }
                        >
                          {(b.rating ?? 0) >= n ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                    <label className="small" htmlFor={`notes-${b.id}`}>Notes</label>
                    <textarea
                      id={`notes-${b.id}`}
                      rows={3}
                      value={b.notes ?? ""}
                      placeholder="A line you loved, a thought it left you with…"
                      onChange={(e) =>
                        patch((s) => {
                          s.books.find((x) => x.id === b.id)!.notes = e.target.value;
                          return s;
                        })
                      }
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="addrow">
            <input
              type="text"
              value={bookTitle}
              placeholder="Book title"
              aria-label="Book title"
              onChange={(e) => setBookTitle(e.target.value)}
            />
            <input
              type="text"
              value={bookAuthor}
              placeholder="Author (optional)"
              aria-label="Book author"
              style={{ maxWidth: 200 }}
              onChange={(e) => setBookAuthor(e.target.value)}
            />
            <Button
              onClick={() => {
                if (!bookTitle.trim()) return;
                patch((s) => {
                  s.books.push({
                    id: uid(), title: bookTitle.trim(), author: bookAuthor.trim(),
                    status: "want", cover: COVERS[s.books.length % COVERS.length],
                  });
                  return s;
                });
                setBookTitle(""); setBookAuthor("");
              }}
            >
              Add book
            </Button>
          </div>
        </Card>
      </Reveal>

      {/* ── learning ──────────────────────────────────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="Learning 🌱"
            hint={
              totalSessions
                ? `${fmtMinutes(totalStudy)} across ${totalSessions} session${totalSessions === 1 ? "" : "s"} so far.`
                : "Skills you're tending, one session at a time."
            }
          />
          {state.skills.length === 0 && (
            <EmptyState>No skills yet — what are you curious about?</EmptyState>
          )}
          {state.skills.map((sk) => {
            const mins = sk.sessions.reduce((s, x) => s + x.minutes, 0);
            const last = [...sk.sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
            const draft = sessionDraft[sk.id] ?? { minutes: "", note: "" };
            const target = sk.targetMinutes ?? 0;
            return (
              <div key={sk.id} className="item" style={{ alignItems: "flex-start" }}>
                <div className="grow">
                  <div className="title">{sk.icon || "🌱"} {sk.name}</div>
                  <div className="meta">
                    {fmtMinutes(mins)} total · {sk.sessions.length} session{sk.sessions.length === 1 ? "" : "s"}
                    {last ? ` · last ${fmtDate(last.date)}` : ""}
                  </div>
                  {target > 0 && (
                    <div style={{ margin: "10px 0 4px", maxWidth: 340 }}>
                      <ProgressBar
                        value={Math.min(1, mins / target)}
                        label={`${sk.name} progress toward ${fmtMinutes(target)}`}
                      />
                      <div className="meta" style={{ marginTop: 5 }}>
                        {fmtMinutes(mins)} of {fmtMinutes(target)} goal
                      </div>
                    </div>
                  )}
                  <div className="row" style={{ flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {SKILL_ICONS.map((icon) => (
                      <button
                        key={icon}
                        className={(sk.icon || "🌱") === icon ? "face sel" : "face"}
                        style={{ width: 34, height: 34, fontSize: 16 }}
                        aria-label={`Icon ${icon} for ${sk.name}`}
                        aria-pressed={(sk.icon || "🌱") === icon}
                        onClick={() =>
                          patch((s) => {
                            s.skills.find((x) => x.id === sk.id)!.icon = icon;
                            return s;
                          })
                        }
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                  <div className="addrow">
                    <input
                      type="number"
                      min={1}
                      value={draft.minutes}
                      placeholder="Minutes"
                      aria-label={`Session minutes for ${sk.name}`}
                      style={{ maxWidth: 120 }}
                      onChange={(e) =>
                        setSessionDraft((d) => ({ ...d, [sk.id]: { ...draft, minutes: e.target.value } }))
                      }
                    />
                    <input
                      type="text"
                      value={draft.note}
                      placeholder="What did you work on? (optional)"
                      aria-label={`Session note for ${sk.name}`}
                      onChange={(e) =>
                        setSessionDraft((d) => ({ ...d, [sk.id]: { ...draft, note: e.target.value } }))
                      }
                    />
                    <Button
                      variant="ghost"
                      onClick={() => {
                        const minutes = Math.round(Number(draft.minutes));
                        if (!minutes || minutes <= 0) return;
                        patch((s) => {
                          s.skills.find((x) => x.id === sk.id)!.sessions.push({
                            id: uid(), date: todayKey, minutes, note: draft.note.trim(),
                          });
                          return s;
                        });
                        setSessionDraft((d) => ({ ...d, [sk.id]: { minutes: "", note: "" } }));
                      }}
                    >
                      Log session
                    </Button>
                  </div>
                  {sk.sessions.length > 0 && (
                    <details className="archived">
                      <summary>Recent sessions</summary>
                      {[...sk.sessions]
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .slice(0, 5)
                        .map((x) => (
                          <div key={x.id} className="item">
                            <div className="grow">
                              <span className="title" style={{ fontSize: 15 }}>{fmtMinutes(x.minutes)}</span>
                              <span className="meta"> · {fmtDate(x.date)}{x.note ? ` · ${x.note}` : ""}</span>
                            </div>
                            <button
                              className="iconbtn"
                              aria-label="Delete this session"
                              onClick={() =>
                                patch((s) => {
                                  const skill = s.skills.find((y) => y.id === sk.id)!;
                                  skill.sessions = skill.sessions.filter((y) => y.id !== x.id);
                                  return s;
                                })
                              }
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                    </details>
                  )}
                </div>
                <button
                  className="iconbtn"
                  aria-label={`Delete skill ${sk.name}`}
                  onClick={() =>
                    patch((s) => { s.skills = s.skills.filter((x) => x.id !== sk.id); return s; })
                  }
                >
                  ✕
                </button>
              </div>
            );
          })}
          <div className="addrow">
            <input
              type="text"
              value={skillName}
              placeholder="New skill, e.g. Piano, Spanish, drawing…"
              aria-label="New skill"
              onChange={(e) => setSkillName(e.target.value)}
            />
            <Button
              onClick={() => {
                if (!skillName.trim()) return;
                patch((s) => {
                  s.skills.push({
                    id: uid(), name: skillName.trim(), sessions: [],
                    icon: SKILL_ICONS[s.skills.length % SKILL_ICONS.length],
                    targetMinutes: 600,
                  });
                  return s;
                });
                setSkillName("");
              }}
            >
              Add skill
            </Button>
          </div>

          <SectionHeading title="Achievements" hint="Quiet milestones, earned by showing up." />
          <div className="achievements">
            {achievements.map((a) => (
              <div key={a.label} className={a.earned ? "achievement earned" : "achievement"}>
                <div className="achievement-icon" aria-hidden="true">{a.icon}</div>
                <div className="achievement-label">{a.label}</div>
                <div className="achievement-state">{a.earned ? "earned ✓" : "growing…"}</div>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>
    </>
  );
}
