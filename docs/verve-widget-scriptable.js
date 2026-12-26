// Verve — iPhone home-screen widget (Scriptable)
// ------------------------------------------------
// 1. Install the free "Scriptable" app from the App Store.
// 2. Open Scriptable → + → paste this whole file → name it "Verve".
// 3. Long-press your home screen → + → Scriptable → Medium widget →
//    Add Widget → long-press the widget → Edit Widget → Script: Verve.
// Tap 💧 / a mood face / ✓ Habit and Verve opens for a second, applies
// the update, and shows a confirmation. Tap the title to open Verve.
//
// Note: a web app cannot write to iOS widgets directly, and Verve's
// data lives in your browser — so the widget sends quick actions and
// Verve applies them on open. Live counts on the widget would need
// cloud sync, which Verve deliberately does not have yet.

const BASE = "https://verve-xi-nine.vercel.app";

const widget = new ListWidget();
const hour = new Date().getHours();
const night = hour >= 19 || hour < 5;
const sunset = hour >= 17 && hour < 19;
const sunrise = hour >= 5 && hour < 8;

const gradient = new LinearGradient();
if (night) {
  gradient.colors = [new Color("#1d2b3a"), new Color("#24384a")];
} else if (sunset) {
  gradient.colors = [new Color("#f6d9c3"), new Color("#eef3df")];
} else if (sunrise) {
  gradient.colors = [new Color("#f9e8cf"), new Color("#eef3df")];
} else {
  gradient.colors = [new Color("#f7ecd2"), new Color("#e3edd6")];
}
gradient.locations = [0, 1];
widget.backgroundGradient = gradient;
widget.setPadding(14, 16, 14, 16);
widget.url = BASE + "/";

const ink = night ? new Color("#f2ead8") : new Color("#24352a");
const muted = night ? new Color("#b9c4b2") : new Color("#5F7059");

const greeting =
  hour < 5 ? "Good night" :
  hour < 12 ? "Good morning" :
  hour < 17 ? "Good afternoon" :
  hour < 21 ? "Good evening" : "Good night";

const title = widget.addText("🌿 Verve");
title.font = Font.boldSystemFont(16);
title.textColor = ink;
title.url = BASE + "/";

const sub = widget.addText(
  greeting + ", Sugeesh · " +
  new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
);
sub.font = Font.italicSystemFont(12);
sub.textColor = muted;

widget.addSpacer(10);

function chipRow(items) {
  const row = widget.addStack();
  row.layoutHorizontally();
  row.spacing = 8;
  for (const [label, path] of items) {
    const chip = row.addStack();
    chip.backgroundColor = night ? new Color("#ffffff", 0.14) : new Color("#ffffff", 0.72);
    chip.cornerRadius = 12;
    chip.setPadding(8, 12, 8, 12);
    chip.url = BASE + path;
    const text = chip.addText(label);
    text.font = Font.semiboldSystemFont(14);
    text.textColor = ink;
  }
  return row;
}

chipRow([
  ["💧 +1 glass", "/?quick=water"],
  ["✓ Habit", "/?quick=habit"],
  ["🗓️ Calendar", "/week"],
]);

widget.addSpacer(8);

const moodLabel = widget.addText("Mood");
moodLabel.font = Font.semiboldSystemFont(11);
moodLabel.textColor = muted;
widget.addSpacer(4);

chipRow([
  ["😖", "/?quick=mood-1"],
  ["😕", "/?quick=mood-2"],
  ["😐", "/?quick=mood-3"],
  ["🙂", "/?quick=mood-4"],
  ["😄", "/?quick=mood-5"],
  ["📓 Notes", "/journal"],
]);

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  widget.presentMedium();
}
Script.complete();
