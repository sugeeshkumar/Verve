import type { ReactNode } from "react";
import GymShell from "@/features/gym/GymShell";
import "@/features/gym/gym.css";

// Gym mini-app layout: its own shell + scoped identity CSS. The hub's
// AppShell never renders here — entering /gym is entering another app.
export default function GymLayout({ children }: { children: ReactNode }) {
  return <GymShell>{children}</GymShell>;
}
