"use client";

// Bookshelf — Phase A (reference library). A warm wooden bookshelf:
// Reading books as front covers with page progress, To read and Finished
// as vertical spine books standing on planks. Spine colour/width/height
// are derived stably per book (lib/books.ts); colour can be overridden.
// Clicking any book opens a full-width detail panel below the shelves —
// never inside a grid column (that caused the star overflow on iPhone).
// All existing book data and behaviours are preserved; new fields
// (spineColor, pages, currentPage, finishedAt) are additive/optional.

import { useEffect, useRef, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, ProgressBar, Reveal, SectionHeading } from "@/components/ui/primitives";
import { uid, type Book } from "@/lib/store";
import {
  SPINE_PALETTE, bookProgressPct, finishEstimate, finishedThisYear,
  pagesToGo, spineFor,
} from "@/lib/books";
import { pagesThisWeek, readingStreak } from "@/lib/bloom";

const COVERS = ["📗", "📘", "📕", "📙", "📓", "🌿", "🌊", "🌙", "🦉", "🌸"];
const STATUSES = [
  { id: "want", label: "To read" },
  { id: "reading", label: "Reading" },
  { id: "finished", label: "Finished" },
] as const;

function SpineBook({ book, open, onOpen }: { book: Book; open: boolean; onOpen: () => void }) {
  const spine = spineFor(book);
  return (
    <button
      className={`spine${open ? " open" : ""}`}
      style={{
        width: spine.width, height: spine.height,
        background: `linear-gradient(90deg, rgba(0,0,0,.28), rgba(255,255,255,.14) 18%, rgba(0,0,0,0) 42%, rgba(0,0,0,.22)), ${spine.colour.bg}`,
        color: spine.colour.ink,
      }}
      aria-label={`${book.title}${book.author ? ` by ${book.author}` : ""}. Tap for details.`}
      aria-expanded={open}
      onClick={onOpen}
    >
      <span className="spine-bands" aria-hidden="true">
        {Array.from({ length: spine.bands }).map((_, i) => (
          <span key={i} style={{ background: spine.colour.band }} />
        ))}
      </span>
      <span className="spine-title">{book.title}</span>
      {book.status === "finished" && book.rating ? (
        <span className="spine-stars" aria-label={`Rated ${book.rating} of 5`}>
          {"★".repeat(book.rating)}
        </span>
      ) : (
        <span className="spine-mark" aria-hidden="true">{book.cover || "📗"}</span>
      )}
    </button>
  );
}

function ReadingBook({ book, open, onOpen }: { book: Book; open: boolean; onOpen: () => void }) {
  const spine = spineFor(book);
  const pct = bookProgressPct(book);
  return (
    <button
      className={`reading-book${open ? " open" : ""}`}
      aria-label={`${book.title}${book.author ? ` by ${book.author}` : ""}, ${pct}% read. Tap for details.`}
      aria-expanded={open}
      onClick={onOpen}
    >
      <span
        className="reading-cover"
        style={{
          background: `linear-gradient(100deg, rgba(0,0,0,.3), rgba(255,255,255,.12) 12%, rgba(0,0,0,0) 30%), ${spine.colour.bg}`,
          color: spine.colour.ink,
        }}
        aria-hidden="true"
      >
        <span className="reading-cover-motif">{book.cover || "📗"}</span>
        <span className="reading-cover-title">{book.title}</span>
        {book.author && <span className="reading-cover-author">{book.author}</span>}
      </span>
      <span className="reading-meta">
        <span className="reading-title">{book.title}</span>
        {book.author && <span className="reading-author">{book.author}</span>}
        <span className="reading-pages">
          {book.pages
            ? `Page ${book.currentPage ?? 0} of ${book.pages}`
            : `${pct}% read`}
        </span>
        <span className="book-progress" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </span>
      </span>
    </button>
  );
}

export default function Bookshelf() {
  const { state, patch, todayKey } = usePlanner();
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [sessPages, setSessPages] = useState("");
  const [sessMinutes, setSessMinutes] = useState("");
  const [sessNote, setSessNote] = useState("");

  const reading = state.books.filter((b) => b.status === "reading");
  const want = state.books.filter((b) => b.status === "want");
  const finished = state.books.filter((b) => b.status === "finished");
  const open = state.books.find((b) => b.id === openId) ?? null;
  const year = new Date().getFullYear();
  const finishedCount = finishedThisYear(state.books, year);

  const toggle = (id: string) => {
    setConfirmDelete(false);
    setOpenId(openId === id ? null : id);
  };

  // The detail panel renders below all three shelves, often off-screen
  // on a phone — tapping a book looked like nothing happened. Bring the
  // panel into view whenever a book opens.
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openId || !detailRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    detailRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [openId]);

  const update = (id: string, fn: (book: Book) => void) =>
    patch((s) => {
      const book = s.books.find((x) => x.id === id);
      if (book) fn(book);
      return s;
    });

  const setStatus = (book: Book, status: Book["status"]) =>
    update(book.id, (b) => {
      b.status = status;
      if (status === "finished") {
        b.progress = 100;
        if (b.pages) b.currentPage = b.pages;
        if (!b.finishedAt) b.finishedAt = todayKey;
      } else if (status === "want") {
        b.progress = 0;
        b.currentPage = 0;
        delete b.finishedAt;
      } else {
        delete b.finishedAt;
        if ((b.progress ?? 0) >= 100) b.progress = 95;
      }
    });

  const setCurrentPage = (book: Book, page: number) =>
    update(book.id, (b) => {
      const pages = b.pages ?? 0;
      b.currentPage = Math.min(pages || page, Math.max(0, Math.round(page)));
      if (pages > 0) {
        b.progress = Math.round((b.currentPage / pages) * 100);
        if (b.currentPage >= pages) {
          b.status = "finished";
          if (!b.finishedAt) b.finishedAt = todayKey;
        } else if (b.currentPage > 0 && b.status === "want") {
          b.status = "reading";
        }
      }
    });

  const addBook = () => {
    if (!bookTitle.trim()) return;
    patch((s) => {
      s.books.push({
        id: uid(), title: bookTitle.trim(), author: bookAuthor.trim(),
        status: "want", cover: COVERS[s.books.length % COVERS.length],
      });
      return s;
    });
    setBookTitle(""); setBookAuthor("");
  };

  const shelf = (
    label: string, books: Book[], kind: "reading" | "spines",
    emptyText: string, decoration: string
  ) => (
    <div className="library-shelf">
      <div className="library-shelf-label">
        {label} <span className="library-shelf-count">{books.length}</span>
      </div>
      <div className={`library-plank-row${kind === "reading" ? " reading-row" : ""}`}>
        {books.length === 0 && <div className="library-empty">{emptyText}</div>}
        {books.map((b) =>
          kind === "reading" ? (
            <ReadingBook key={b.id} book={b} open={openId === b.id} onOpen={() => toggle(b.id)} />
          ) : (
            <SpineBook key={b.id} book={b} open={openId === b.id} onOpen={() => toggle(b.id)} />
          )
        )}
        {books.length > 0 && (
          <span className="library-decoration" aria-hidden="true">{decoration}</span>
        )}
      </div>
      <div className="library-plank" aria-hidden="true" />
    </div>
  );

  return (
    <Reveal>
      <Card>
        <SectionHeading
          title="Reading nook 📚"
          hint={
            finishedCount > 0
              ? `${finishedCount} finished this year. Tap any book for its details.`
              : "Tap any book for its details, pages and notes."
          }
        />
        <div className="row" style={{ flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <span className="chip">📖 {pagesThisWeek(state.bloom.readingJournal, todayKey)} pages this week</span>
          <span className="chip">🔥 {readingStreak(state.bloom.readingJournal, todayKey)}-day reading streak</span>
          <button className="chip" aria-pressed={state.bloom.lampOn}
            onClick={() => patch((st) => { st.bloom.lampOn = !st.bloom.lampOn; return st; })}>
            {state.bloom.lampOn ? "🛋️ Lamp on" : "🛋️ Lamp off"}
          </button>
        </div>
        <div className={`library${state.bloom.lampOn ? " lamp-glow" : ""}`}>
          {shelf("Reading", reading, "reading", "Nothing open right now — pick one from To read 🌱", "🪴")}
          {shelf("To read", want, "spines", "This shelf is waiting for its first book.", "📖")}
          {shelf("Finished", finished, "spines", "Finished books will stand here, spines out.", "🕯️")}
        </div>

        {open && (
          <div className="book-detail-panel" ref={detailRef}>
            <div className="book-detail-preview" aria-hidden="true">
              <span
                className="reading-cover large"
                style={{
                  background: `linear-gradient(100deg, rgba(0,0,0,.3), rgba(255,255,255,.12) 12%, rgba(0,0,0,0) 30%), ${spineFor(open).colour.bg}`,
                  color: spineFor(open).colour.ink,
                }}
              >
                <span className="reading-cover-motif">{open.cover || "📗"}</span>
                <span className="reading-cover-title">{open.title}</span>
                {open.author && <span className="reading-cover-author">{open.author}</span>}
              </span>
              <div className="book-detail-pct">{bookProgressPct(open)}% read</div>
              {open.status === "finished" && open.finishedAt && (
                <div className="small">Finished {open.finishedAt}</div>
              )}
            </div>

            <div className="book-detail-fields">
              <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <div className="grow">
                  <label className="small" htmlFor={`title-${open.id}`}>Title</label>
                  <input
                    id={`title-${open.id}`} type="text" value={open.title}
                    onChange={(e) => update(open.id, (b) => { b.title = e.target.value; })}
                  />
                </div>
                <button className="iconbtn" aria-label="Close book details" onClick={() => setOpenId(null)}>
                  ✕
                </button>
              </div>
              <label className="small" htmlFor={`author-${open.id}`}>Author</label>
              <input
                id={`author-${open.id}`} type="text" value={open.author} placeholder="Author"
                onChange={(e) => update(open.id, (b) => { b.author = e.target.value; })}
              />

              <label className="small">Shelf</label>
              <div className="filterrow" role="group" aria-label="Book status" style={{ marginBottom: 4 }}>
                {STATUSES.map((st) => (
                  <button
                    key={st.id}
                    className={open.status === st.id ? "chip sel" : "chip"}
                    aria-pressed={open.status === st.id}
                    onClick={() => setStatus(open, st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="book-pages-row">
                <div>
                  <label className="small" htmlFor={`page-${open.id}`}>Current page</label>
                  <input
                    id={`page-${open.id}`} type="number" min={0}
                    max={open.pages ?? undefined} inputMode="numeric"
                    value={open.currentPage ?? ""}
                    placeholder="0"
                    onChange={(e) => setCurrentPage(open, Number(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="small" htmlFor={`pages-${open.id}`}>Total pages</label>
                  <input
                    id={`pages-${open.id}`} type="number" min={0} inputMode="numeric"
                    value={open.pages ?? ""}
                    placeholder="e.g. 416"
                    onChange={(e) =>
                      update(open.id, (b) => {
                        const pages = Math.max(0, Math.round(Number(e.target.value) || 0));
                        if (pages > 0) {
                          b.pages = pages;
                          b.currentPage = Math.min(b.currentPage ?? 0, pages);
                          b.progress = Math.round(((b.currentPage ?? 0) / pages) * 100);
                        } else {
                          delete b.pages;
                        }
                      })
                    }
                  />
                </div>
              </div>

              {open.pages ? (
                <>
                  <label className="small" htmlFor={`progress-${open.id}`}>
                    Page {open.currentPage ?? 0} of {open.pages}
                  </label>
                  <input
                    id={`progress-${open.id}`} type="range" min={0} max={open.pages} step={1}
                    value={open.currentPage ?? 0}
                    onChange={(e) => setCurrentPage(open, Number(e.target.value))}
                  />
                  <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                    {[5, 10, 25].map((n) => (
                      <button
                        key={n} className="chip"
                        aria-label={`Add ${n} pages`}
                        onClick={() => setCurrentPage(open, (open.currentPage ?? 0) + n)}
                      >
                        +{n} pages
                      </button>
                    ))}
                    {open.status !== "finished" && (
                      <Button variant="ghost" onClick={() => setStatus(open, "finished")}>
                        Mark as finished ✓
                      </Button>
                    )}
                  </div>
                  {pagesToGo(open) !== null && pagesToGo(open)! > 0 && (
                    <div className="small">
                      {pagesToGo(open)} pages to go
                      {finishEstimate(open)
                        ? ` · at 20 pages a day, you finish around ${finishEstimate(open)}`
                        : ""}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <label className="small" htmlFor={`progress-${open.id}`}>
                    Progress — {open.progress ?? 0}% (add total pages above for page tracking)
                  </label>
                  <input
                    id={`progress-${open.id}`} type="range" min={0} max={100} step={5}
                    value={open.progress ?? 0}
                    onChange={(e) =>
                      update(open.id, (b) => {
                        b.progress = Number(e.target.value);
                        if (b.progress > 0 && b.status === "want") b.status = "reading";
                        if (b.progress === 100) {
                          b.status = "finished";
                          if (!b.finishedAt) b.finishedAt = todayKey;
                        }
                      })
                    }
                  />
                  <ProgressBar value={bookProgressPct(open) / 100} label="Reading progress" />
                </>
              )}

              <label className="small">Reading journal — log a session</label>
              <div className="book-pages-row">
                <div><label className="small" htmlFor={`sess-pages-${open.id}`}>Pages read</label>
                  <input id={`sess-pages-${open.id}`} type="number" min={0} inputMode="numeric"
                    value={sessPages} placeholder="10" onChange={(e) => setSessPages(e.target.value)} /></div>
                <div><label className="small" htmlFor={`sess-min-${open.id}`}>Minutes</label>
                  <input id={`sess-min-${open.id}`} type="number" min={0} inputMode="numeric"
                    value={sessMinutes} placeholder="20" onChange={(e) => setSessMinutes(e.target.value)} /></div>
              </div>
              <input type="text" value={sessNote} placeholder="A note before you close it…"
                aria-label="Reading session note" onChange={(e) => setSessNote(e.target.value)} />
              <div>
                <Button onClick={() => {
                  const pages = Math.max(0, Math.round(Number(sessPages) || 0));
                  const minutes = Math.max(0, Math.round(Number(sessMinutes) || 0));
                  if (!pages && !minutes && !sessNote.trim()) return;
                  patch((st) => {
                    st.bloom.readingJournal.push({ id: uid(), bookId: open.id, date: todayKey, pages, minutes, note: sessNote.trim() });
                    const b = st.books.find((x) => x.id === open.id);
                    if (b && pages > 0) {
                      if (b.pages) {
                        b.currentPage = Math.min(b.pages, (b.currentPage ?? 0) + pages);
                        b.progress = Math.round((b.currentPage / b.pages) * 100);
                        if (b.currentPage >= b.pages) { b.status = "finished"; if (!b.finishedAt) b.finishedAt = todayKey; }
                        else if (b.status === "want") b.status = "reading";
                      } else if (b.status === "want") b.status = "reading";
                    }
                    return st;
                  });
                  setSessPages(""); setSessMinutes(""); setSessNote("");
                }}>Log session</Button>
              </div>
              {state.bloom.readingJournal.filter((r) => r.bookId === open.id).length > 0 && (
                <div>
                  <div className="small">Past sessions</div>
                  {[...state.bloom.readingJournal].filter((r) => r.bookId === open.id)
                    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((r) => (
                    <div key={r.id} className="row" style={{ gap: 6 }}>
                      <span className="small grow">{r.date} · {r.pages} pages{r.minutes ? ` · ${r.minutes} min` : ""}{r.note ? ` — ${r.note}` : ""}</span>
                      <button className="iconbtn" aria-label="Delete reading session"
                        onClick={() => patch((st) => { st.bloom.readingJournal = st.bloom.readingJournal.filter((x) => x.id !== r.id); return st; })}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              <label className="small">Rating</label>
              <div className="row book-stars-row" role="group" aria-label={`Rate ${open.title}`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n} className="star"
                    aria-label={`${n} star${n === 1 ? "" : "s"}`}
                    aria-pressed={open.rating === n}
                    onClick={() =>
                      update(open.id, (b) => { b.rating = b.rating === n ? null : n; })
                    }
                  >
                    {(open.rating ?? 0) >= n ? "★" : "☆"}
                  </button>
                ))}
              </div>

              <label className="small">Spine colour</label>
              <div className="row spine-swatches" role="group" aria-label="Spine colour">
                <button
                  className={!open.spineColor ? "swatch sel" : "swatch"}
                  aria-pressed={!open.spineColor}
                  aria-label="Automatic spine colour"
                  title="Automatic"
                  style={{ background: "conic-gradient(#2f5d3a,#b45a38,#c99a3c,#33406e,#2f5d3a)" }}
                  onClick={() => update(open.id, (b) => { delete b.spineColor; })}
                />
                {SPINE_PALETTE.map((c) => (
                  <button
                    key={c.id}
                    className={open.spineColor === c.id ? "swatch sel" : "swatch"}
                    aria-pressed={open.spineColor === c.id}
                    aria-label={`Spine colour ${c.name}`}
                    title={c.name}
                    style={{ background: c.bg }}
                    onClick={() => update(open.id, (b) => { b.spineColor = c.id; })}
                  />
                ))}
              </div>

              <label className="small">Cover motif</label>
              <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                {COVERS.map((c) => (
                  <button
                    key={c}
                    className={(open.cover || "📗") === c ? "face sel" : "face"}
                    style={{ width: 38, height: 38, fontSize: 18, flex: "none" }}
                    aria-label={`Cover ${c}`}
                    aria-pressed={(open.cover || "📗") === c}
                    onClick={() => update(open.id, (b) => { b.cover = c; })}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <label className="small" htmlFor={`notes-${open.id}`}>What stayed with you?</label>
              <textarea
                id={`notes-${open.id}`} rows={3} value={open.notes ?? ""}
                placeholder="A line, a thought, a person to lend it to…"
                onChange={(e) => update(open.id, (b) => { b.notes = e.target.value; })}
              />

              {confirmDelete ? (
                <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                  <span className="small">Remove “{open.title}” from your library?</span>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      patch((s) => { s.books = s.books.filter((x) => x.id !== open.id); s.bloom.readingJournal = s.bloom.readingJournal.filter((x) => x.bookId !== open.id); return s; });
                      setOpenId(null); setConfirmDelete(false);
                    }}
                  >
                    Yes, remove
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep it</Button>
                </div>
              ) : (
                <div>
                  <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
                    Remove book
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="addrow">
          <input
            type="text" value={bookTitle} placeholder="Book title" aria-label="Book title"
            onChange={(e) => setBookTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") addBook(); }}
          />
          <input
            type="text" value={bookAuthor} placeholder="Author (optional)" aria-label="Book author"
            style={{ maxWidth: 200 }}
            onChange={(e) => setBookAuthor(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") addBook(); }}
          />
          <Button onClick={addBook}>Add book</Button>
        </div>
      </Card>
    </Reveal>
  );
}
