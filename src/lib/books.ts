// books.ts — Phase A (reference bookshelf): stable spine derivation and
// page-based progress helpers. Pure functions, no storage knowledge.
//
// A book's spine (colour, width, height) is derived deterministically from
// its id + title, so the same book always looks the same between reloads,
// devices and exports — with no schema change. A manual colour choice is
// stored additively as book.spineColor (a palette id) and wins over the
// derived colour; width/height stay derived.

import type { Book } from "./store";

export interface SpineColour {
  id: string;
  name: string;
  bg: string;   // spine cloth colour
  ink: string;  // title text colour on that cloth
  band: string; // decorative band colour
}

// Warm botanical cloth palette — muted, editorial, no neon.
export const SPINE_PALETTE: SpineColour[] = [
  { id: "forest",    name: "Forest",    bg: "#2f5d3a", ink: "#f3ead8", band: "#c9a86a" },
  { id: "sage",      name: "Sage",      bg: "#8fa98a", ink: "#22301f", band: "#f3ead8" },
  { id: "terracotta",name: "Terracotta",bg: "#b45a38", ink: "#fbeee2", band: "#e8c39a" },
  { id: "ochre",     name: "Ochre",     bg: "#c99a3c", ink: "#3a2a10", band: "#7a5a1e" },
  { id: "plum",      name: "Plum",      bg: "#5d3a52", ink: "#f2e4ec", band: "#c9a0b8" },
  { id: "teal",      name: "Pond teal", bg: "#2e6b6b", ink: "#e2f0ec", band: "#a8c8bc" },
  { id: "rust",      name: "Rust",      bg: "#8a3b2e", ink: "#f6e3d3", band: "#d9a05b" },
  { id: "indigo",    name: "Night indigo", bg: "#33406e", ink: "#e6e9f5", band: "#a8b4d9" },
  { id: "olive",     name: "Olive",     bg: "#6b7238", ink: "#f0f0da", band: "#c9cf9a" },
  { id: "rose",      name: "Dusty rose",bg: "#b87a7a", ink: "#fdf0ec", band: "#7a4444" },
  { id: "cream",     name: "Cream",     bg: "#e8dcc3", ink: "#4a3b26", band: "#b45a38" },
  { id: "charcoal",  name: "Charcoal",  bg: "#3c3a38", ink: "#efe9dc", band: "#c9a86a" },
];

export function spineColourById(id: string | undefined): SpineColour | undefined {
  return SPINE_PALETTE.find((c) => c.id === id);
}

/** Small stable string hash (FNV-1a). Same input → same spine, forever. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface Spine {
  colour: SpineColour;
  width: number;  // px, 34–54
  height: number; // px, 148–192
  bands: number;  // decorative bands, 1–3
}

export function spineFor(book: Pick<Book, "id" | "title" | "spineColor">): Spine {
  const h = hashString(`${book.id}|${book.title}`);
  const derived = SPINE_PALETTE[h % SPINE_PALETTE.length];
  return {
    colour: spineColourById(book.spineColor) ?? derived,
    width: 34 + (Math.floor(h / 7) % 21),        // 34–54
    height: 148 + (Math.floor(h / 131) % 45),    // 148–192
    bands: 1 + (Math.floor(h / 8191) % 3),       // 1–3
  };
}

/** Reading progress as a percentage. Page-based when pages are known,
 *  otherwise the stored % (existing books keep working unchanged). */
export function bookProgressPct(
  book: Pick<Book, "status" | "progress" | "pages" | "currentPage">
): number {
  if (book.status === "finished") return 100;
  if (book.pages && book.pages > 0 && typeof book.currentPage === "number") {
    return Math.min(100, Math.max(0, Math.round((book.currentPage / book.pages) * 100)));
  }
  return Math.min(100, Math.max(0, Math.round(book.progress ?? 0)));
}

export function pagesToGo(
  book: Pick<Book, "pages" | "currentPage">
): number | null {
  if (!book.pages || book.pages <= 0 || typeof book.currentPage !== "number") return null;
  return Math.max(0, book.pages - book.currentPage);
}

/** "At 20 pages a day, you finish around 23 December" — null when unknown. */
export function finishEstimate(
  book: Pick<Book, "pages" | "currentPage">,
  perDay = 20,
  today = new Date()
): string | null {
  const left = pagesToGo(book);
  if (left === null || left <= 0 || perDay <= 0) return null;
  const days = Math.ceil(left / perDay);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long" });
}

/** Books finished in a given calendar year (finishedAt when known;
 *  finished books without a date count toward the current year only
 *  when `countUndated` is set — used for the Library header so existing
 *  finished books are not invisible). */
export function finishedThisYear(books: Book[], year: number): number {
  return books.filter((b) => {
    if (b.status !== "finished") return false;
    if (b.finishedAt) return b.finishedAt.startsWith(`${year}-`);
    return year === new Date().getFullYear();
  }).length;
}
