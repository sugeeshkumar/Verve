"use client";

// Notebook — simple notes, like Sugeesh's reference: list on one side,
// clean lined editor on the other, search, + new note, day notes.
// Existing journal entries appear as day notes and edit back into the
// same day record — nothing is migrated destructively or lost.

import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, EmptyState, PageHeading, Reveal } from "@/components/ui/primitives";
import { fromKey, uid, type Note } from "@/lib/store";

type Item =
  | { kind: "note"; note: Note; sortKey: string }
  | { kind: "day"; date: string; sortKey: string };

const fmtDay = (key: string) =>
  fromKey(key).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function NotebookView() {
  const { state, todayKey, patch, patchDay } = usePlanner();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null); // note id or day:YYYY-MM-DD
  const [mobileEditor, setMobileEditor] = useState(false);

  const items = useMemo<Item[]>(() => {
    const notes: Item[] = state.notes.map((note) => ({
      kind: "note", note, sortKey: note.updatedAt,
    }));
    const days: Item[] = Object.entries(state.days)
      .filter(([, d]) => d.journal.trim() || d.goodThings.some((g) => g.trim()))
      .map(([date]) => ({ kind: "day" as const, date, sortKey: `${date}T23:59:59` }));
    return [...notes, ...days].sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  }, [state.notes, state.days]);

  const titleOf = (item: Item) =>
    item.kind === "note"
      ? item.note.title.trim() || "Untitled note"
      : fmtDay(item.date);
  const bodyOf = (item: Item) =>
    item.kind === "note" ? item.note.body : state.days[item.date]?.journal ?? "";
  const dateOf = (item: Item) =>
    item.kind === "note"
      ? item.note.date ?? item.note.updatedAt.slice(0, 10)
      : item.date;

  const visible = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return titleOf(item).toLowerCase().includes(q) || bodyOf(item).toLowerCase().includes(q);
  });

  const selectedItem = items.find((i) =>
    i.kind === "note" ? i.note.id === selected : `day:${i.date}` === selected) ?? null;

  const open = (id: string) => { setSelected(id); setMobileEditor(true); };

  const newNote = (asDayNote = false) => {
    const now = new Date().toISOString();
    const note: Note = {
      id: uid(), title: "", body: "", createdAt: now, updatedAt: now,
      ...(asDayNote ? { date: todayKey } : {}),
    };
    patch((s) => { s.notes.unshift(note); return s; });
    open(note.id);
  };

  const patchNote = (fn: (n: Note) => void) =>
    patch((s) => {
      const t = s.notes.find((n) => n.id === selected);
      if (t) { fn(t); t.updatedAt = new Date().toISOString(); }
      return s;
    });

  return (
    <>
      <PageHeading eyebrow="Notebook" title="Notes, simply kept" sub="Write it down, find it later." />
      <Reveal>
        <Card className="notebook-card">
          <div className={`notebook${mobileEditor ? " editing" : ""}`}>
            <aside className="notebook-list">
              <div className="notebook-list-head">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search notes…"
                  aria-label="Search notes"
                />
                <button className="notebook-add" onClick={() => newNote()} aria-label="New note">+</button>
              </div>
              <div className="notebook-items">
                {visible.length === 0 && (
                  <EmptyState>
                    {query ? "No notes match that search." : "No notes yet — tap + and write the first one 🌱"}
                  </EmptyState>
                )}
                {visible.map((item) => {
                  const id = item.kind === "note" ? item.note.id : `day:${item.date}`;
                  const preview = bodyOf(item).trim().split("\n")[0] ?? "";
                  return (
                    <button key={id}
                      className={`notebook-item${selected === id ? " sel" : ""}`}
                      onClick={() => open(id)}>
                      <span className="notebook-item-top">
                        <strong>{titleOf(item)}</strong>
                        <span>{fmtDay(dateOf(item))}</span>
                      </span>
                      {preview && <span className="notebook-item-preview">{preview}</span>}
                      {item.kind === "day" && <span className="notebook-item-tag">day note</span>}
                      {item.kind === "note" && item.note.date && (
                        <span className="notebook-item-tag">day: {fmtDay(item.note.date)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="notebook-editor">
              {!selectedItem ? (
                <div className="notebook-empty">
                  <p>Pick a note, or start a new one.</p>
                  <div className="row">
                    <Button onClick={() => newNote()}>+ New note</Button>
                    <Button variant="ghost" onClick={() => newNote(true)}>Make it a day note</Button>
                  </div>
                </div>
              ) : selectedItem.kind === "note" ? (
                <>
                  <div className="notebook-editor-head">
                    <button className="notebook-back" onClick={() => setMobileEditor(false)}>← Notes</button>
                    {selectedItem.note.date ? (
                      <span className="notebook-daychip">day: {fmtDay(selectedItem.note.date)}</span>
                    ) : (
                      <button className="notebook-daychip btnlike"
                        onClick={() => patchNote((n) => { n.date = todayKey; })}>
                        Make it a day note
                      </button>
                    )}
                  </div>
                  <input
                    className="notebook-title"
                    value={selectedItem.note.title}
                    onChange={(e) => patchNote((n) => { n.title = e.target.value; })}
                    placeholder="Title"
                    aria-label="Note title"
                  />
                  <textarea
                    className="notebook-body"
                    value={selectedItem.note.body}
                    onChange={(e) => patchNote((n) => { n.body = e.target.value; })}
                    placeholder="Start writing…"
                    aria-label="Note body"
                  />
                  <div className="notebook-editor-foot">
                    <span className="hint">Saved automatically</span>
                    <Button variant="ghost" onClick={() => {
                      if (confirm("Delete this note?")) {
                        patch((s) => { s.notes = s.notes.filter((n) => n.id !== selected); return s; });
                        setSelected(null); setMobileEditor(false);
                      }
                    }}>Delete note</Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="notebook-editor-head">
                    <button className="notebook-back" onClick={() => setMobileEditor(false)}>← Notes</button>
                    <span className="notebook-daychip">day note · {fmtDay(selectedItem.date)}</span>
                  </div>
                  <div className="notebook-title as-text">{fmtDay(selectedItem.date)}</div>
                  <textarea
                    className="notebook-body"
                    value={state.days[selectedItem.date]?.journal ?? ""}
                    onChange={(e) => patchDay(selectedItem.date, (d) => { d.journal = e.target.value; })}
                    placeholder="How was this day?"
                    aria-label="Day journal"
                  />
                  <div className="notebook-good">
                    <span className="hint">Three good things</span>
                    {(state.days[selectedItem.date]?.goodThings ?? ["", "", ""]).map((g, i) => (
                      <input key={i} value={g} placeholder={`${i + 1}.`}
                        aria-label={`Good thing ${i + 1}`}
                        onChange={(e) => patchDay(selectedItem.date, (d) => {
                          const base: [string, string, string] = [
                            d.goodThings?.[0] ?? "", d.goodThings?.[1] ?? "", d.goodThings?.[2] ?? "",
                          ];
                          base[i] = e.target.value;
                          d.goodThings = base;
                        })} />
                    ))}
                  </div>
                  <div className="notebook-editor-foot">
                    <span className="hint">From your journal — saved automatically</span>
                  </div>
                </>
              )}
            </section>
          </div>
        </Card>
      </Reveal>
    </>
  );
}
