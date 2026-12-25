"use client";

// Growth — goals and bookshelf (existing features, extracted in Phase 1).
// Learning/skills and richer book details arrive in Phase 4; the v2 data
// fields for them already exist so no further migration will be needed.

import { useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, PageHeading, ProgressBar, Reveal, SectionHeading,
} from "@/components/ui/primitives";
import { uid } from "@/lib/store";

export default function GrowthView() {
  const { state, patch } = usePlanner();
  const [goalTitle, setGoalTitle] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const activeGoals = state.goals.filter((g) => !g.archived);

  return (
    <>
      <PageHeading eyebrow="Growth" title="Where you're headed" sub="Planning softly, growing steadily." />

      <Reveal>
        <Card>
          <SectionHeading
            title="Goals"
            hint={`${activeGoals.length} active goal${activeGoals.length === 1 ? "" : "s"}. Press Enter in a milestone box to add it.`}
          />
          {activeGoals.length === 0 && (
            <EmptyState>No goals yet. One gentle goal is enough to start 🌱</EmptyState>
          )}
          {activeGoals.map((g) => {
            const doneMs = g.milestones.filter((m) => m.done).length;
            return (
              <div key={g.id} className="item" style={{ alignItems: "flex-start" }}>
                <div className="grow">
                  <div className="title">{g.title}</div>
                  {g.target && <div className="meta">by {g.target}</div>}
                  {g.milestones.length > 0 && (
                    <div style={{ margin: "10px 0 4px", maxWidth: 340 }}>
                      <ProgressBar
                        value={doneMs / g.milestones.length}
                        label={`Goal progress ${doneMs} of ${g.milestones.length} milestones`}
                      />
                      <div className="meta" style={{ marginTop: 5 }}>
                        {doneMs}/{g.milestones.length} milestones
                      </div>
                    </div>
                  )}
                  {g.milestones.map((m) => (
                    <button
                      key={m.id}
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
            <Button
              onClick={() => {
                if (!goalTitle.trim()) return;
                patch((s) => {
                  s.goals.push({ id: uid(), title: goalTitle.trim(), target: "", milestones: [] });
                  return s;
                });
                setGoalTitle("");
              }}
            >
              Add goal
            </Button>
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            title="Bookshelf 📚"
            hint="Tap the tag to move a book along: want → reading → finished."
          />
          {state.books.length === 0 && <EmptyState>Nothing on the shelf yet.</EmptyState>}
          {state.books.map((b) => (
            <div key={b.id} className="item">
              <div className="grow">
                <div className="title">{b.title}</div>
                {b.author && <div className="meta">{b.author}</div>}
                {typeof b.progress === "number" && b.status === "reading" && (
                  <div style={{ marginTop: 8, maxWidth: 260 }}>
                    <ProgressBar value={b.progress / 100} label={`Reading progress ${b.progress}%`} />
                  </div>
                )}
              </div>
              <button
                className="tag"
                aria-label={`${b.title} status: ${b.status}. Tap to change.`}
                onClick={() =>
                  patch((s) => {
                    const book = s.books.find((x) => x.id === b.id)!;
                    book.status =
                      book.status === "want" ? "reading"
                      : book.status === "reading" ? "finished" : "want";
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
          ))}
          <div className="addrow">
            <input
              type="text"
              value={bookTitle}
              placeholder="Book title"
              aria-label="Book title"
              onChange={(e) => setBookTitle(e.target.value)}
            />
            <Button
              onClick={() => {
                if (!bookTitle.trim()) return;
                patch((s) => {
                  s.books.push({ id: uid(), title: bookTitle.trim(), author: "", status: "want" });
                  return s;
                });
                setBookTitle("");
              }}
            >
              Add book
            </Button>
          </div>
        </Card>
      </Reveal>
    </>
  );
}
