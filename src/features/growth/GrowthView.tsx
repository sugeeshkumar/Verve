"use client";

// Growth — Phase 4: goals with milestones/archive, a real bookshelf
// (covers, progress, ratings, notes), and Learning: skills with study
// sessions and gentle achievements. All on the v2 fields from Phase 1.

import { goalGlow } from "@/lib/bloom";
import { useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, PageHeading, ProgressBar, Reveal, SectionHeading,
  fmtDate,
} from "@/components/ui/primitives";
import { uid } from "@/lib/store";
import Bookshelf from "./Bookshelf";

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
  const [skillName, setSkillName] = useState("");
  const [sessionDraft, setSessionDraft] = useState<Record<string, { minutes: string; note: string }>>({});
  const [milestoneDraft, setMilestoneDraft] = useState<Record<string, string>>({});

  const activeGoals = state.goals.filter((g) => !g.archived);
  const archivedGoals = state.goals.filter((g) => g.archived);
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
            title="Light-up goals ✨"
            hint={`${activeGoals.length} active. Titles, targets and milestones are editable — tap and type.`}
          />
          {activeGoals.length === 0 && (
            <EmptyState>No goals yet. One gentle goal is enough to start 🌱</EmptyState>
          )}
          {activeGoals.map((g) => {
            const doneMs = g.milestones.filter((m) => m.done).length;
            const complete = g.milestones.length > 0 && doneMs === g.milestones.length;
            return (
              <div key={g.id} className="item goal-lit" style={{ alignItems: "flex-start", boxShadow: `0 0 ${goalGlow(g) / 3}px rgba(242,193,78,${goalGlow(g) / 160})`, borderColor: goalGlow(g) ? "rgba(242,193,78,.55)" : undefined }}>
                <div className="grow">
                  <div className="row" style={{ gap: 6 }}>
                    {complete && <span aria-hidden="true">🌳</span>}
                    <input
                      type="text" value={g.title} aria-label="Goal title"
                      className="goal-title-input"
                      onChange={(e) => patch((st) => {
                        st.goals.find((x) => x.id === g.id)!.title = e.target.value;
                        return st;
                      })}
                    />
                  </div>
                  <div className="row goal-target-row">
                    <input
                      type="text" value={g.target} placeholder="By when? (words)"
                      aria-label="Goal target"
                      onChange={(e) => patch((st) => {
                        st.goals.find((x) => x.id === g.id)!.target = e.target.value;
                        return st;
                      })}
                    />
                    <input
                      type="date" value={g.targetDate ?? ""} aria-label="Goal target date"
                      onChange={(e) => patch((st) => {
                        const goal = st.goals.find((x) => x.id === g.id)!;
                        if (e.target.value) goal.targetDate = e.target.value;
                        else delete goal.targetDate;
                        return st;
                      })}
                    />
                    {g.targetDate && (
                      <span className="meta">
                        {g.targetDate >= todayKey
                          ? `${Math.round((new Date(g.targetDate).getTime() - new Date(todayKey).getTime()) / 86400000)} days to go`
                          : "date passed — adjust gently"}
                      </span>
                    )}
                  </div>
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
                        ✨ {goalGlow(g)}% lit · {doneMs}/{g.milestones.length} steps — each step lights the goal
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
                      </button>
                      <input
                        type="text" value={m.title} aria-label="Milestone text"
                        className={m.done ? "milestone-input done" : "milestone-input"}
                        onChange={(e) => patch((st) => {
                          st.goals.find((x) => x.id === g.id)!
                            .milestones.find((x) => x.id === m.id)!.title = e.target.value;
                          return st;
                        })}
                      />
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
                      value={milestoneDraft[g.id] ?? ""}
                      onChange={(e) => setMilestoneDraft({ ...milestoneDraft, [g.id]: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") document.getElementById(`add-ms-${g.id}`)?.click();
                      }}
                    />
                    <Button
                      id={`add-ms-${g.id}`}
                      variant="ghost"
                      onClick={() => {
                        const v = (milestoneDraft[g.id] ?? "").trim();
                        if (!v) return;
                        patch((st) => {
                          st.goals.find((x) => x.id === g.id)!
                            .milestones.push({ id: uid(), title: v, done: false });
                          return st;
                        });
                        setMilestoneDraft({ ...milestoneDraft, [g.id]: "" });
                      }}
                    >
                      Add step
                    </Button>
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

      <div id="reading-nook" className="bloom-anchor"><Bookshelf /></div>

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
