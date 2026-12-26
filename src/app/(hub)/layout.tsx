import type { ReactNode } from "react";
import AppShell from "@/components/shell/AppShell";

// Hub layout (Phase G0): the planner experience — Home, Today, Calendar,
// Growth, Life, Notebook, Settings — keeps the exact AppShell it always
// had (top nav, bottom tabs, ambient background, data-safety banners).
// Mini-apps (e.g. /gym) live outside this route group with their own
// shells, so entering one feels like opening a different application.
// Route groups don't affect URLs.

export default function HubLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
