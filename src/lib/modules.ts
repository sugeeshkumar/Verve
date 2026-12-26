// modules.ts — registry of Verve mini-apps (Personal OS hub launcher).
// Adding a mini-app = its routes/shell + one entry here; Home renders
// entry cards from this list instead of hardcoding each module.

import type { PlannerState } from "@/lib/store";
import { gymHubSummary } from "@/features/gym/hub";

export interface VerveModule {
  id: string;
  title: string;
  tagline: string;
  href: string;
  icon: string;
  /** One-line live summary for the Home entry card. */
  summary: (state: PlannerState, todayKey: string) => string;
  enabled: boolean;
}

export const MODULES: VerveModule[] = [
  {
    id: "gym",
    title: "Gym",
    tagline: "The Forge",
    href: "/gym",
    icon: "🏋️",
    enabled: true,
    summary: (state, todayKey) => gymHubSummary(state.gym, todayKey).line,
  },
];
