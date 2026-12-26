// modules.ts — registry of Verve mini-apps (Personal OS hub launcher).
// Adding a mini-app = its routes/shell + one entry here; Home renders
// entry cards from this list instead of hardcoding each module.

import type { PlannerState } from "@/lib/store";

export interface VerveModule {
  id: string;
  title: string;
  tagline: string;
  href: string;
  icon: string;
  /** One-line live summary for the Home entry card. */
  summary: (state: PlannerState) => string;
  enabled: boolean;
}

export const MODULES: VerveModule[] = [
  {
    id: "gym",
    title: "Gym",
    tagline: "Train in the grove",
    href: "/gym",
    icon: "🏋️",
    enabled: true,
    summary: (state) => {
      const { routines, sessions } = state.gym;
      if (sessions.length === 0 && routines.length === 0)
        return "Your training space is ready — set up your first routine";
      if (sessions.length === 0)
        return `${routines.length} routine${routines.length === 1 ? "" : "s"} ready · first workout awaits`;
      const last = [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
      return `${sessions.length} workout${sessions.length === 1 ? "" : "s"} logged · last: ${last.title}`;
    },
  },
];
