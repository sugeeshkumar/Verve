// quickAction.ts — deep-link quick updates from the iPhone home-screen
// widget (Scriptable) / Shortcuts: /?quick=water, /?quick=mood-4,
// /?quick=energy-3, /?quick=habit (ticks first undone habit).
// Pure parser, unit-tested.

export type QuickAction =
  | { type: "water"; delta: number }
  | { type: "mood"; value: number }
  | { type: "energy"; value: number }
  | { type: "habit" };

export function parseQuickAction(param: string | null): QuickAction | null {
  if (!param) return null;
  const p = param.trim().toLowerCase();
  if (p === "water" || p === "water+1") return { type: "water", delta: 1 };
  if (p === "water-1") return { type: "water", delta: -1 };
  const mood = p.match(/^mood-([1-5])$/);
  if (mood) return { type: "mood", value: Number(mood[1]) };
  const energy = p.match(/^energy-([1-5])$/);
  if (energy) return { type: "energy", value: Number(energy[1]) };
  if (p === "habit") return { type: "habit" };
  return null;
}

export function quickActionLabel(action: QuickAction): string {
  switch (action.type) {
    case "water": return action.delta > 0 ? "💧 Glass added" : "💧 Glass removed";
    case "mood": return "Mood saved 🌿";
    case "energy": return "Energy saved ⚡";
    case "habit": return "Habit ticked 🌸";
  }
}
