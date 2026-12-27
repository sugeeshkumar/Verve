import type { ReactNode } from "react";
import GymShell from "@/features/gym/GymShell";
import "@/features/gym/gym.css";

// Gym mini-app layout: its own shell + scoped Matte Mint identity CSS.
// The hub's AppShell never renders here — entering /gym is entering
// another app. Clean system sans throughout; no display font download.
export default function GymLayout({ children }: { children: ReactNode }) {
  return <GymShell>{children}</GymShell>;
}
