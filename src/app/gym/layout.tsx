import type { ReactNode } from "react";
import { Oswald } from "next/font/google";
import GymShell from "@/features/gym/GymShell";
import "@/features/gym/gym.css";

// Gym mini-app layout: its own shell + scoped identity CSS. The hub's
// AppShell never renders here — entering /gym is entering another app.
// Oswald (condensed athletic display type) loads only on Gym routes.
const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--gym-display",
  display: "swap",
});

export default function GymLayout({ children }: { children: ReactNode }) {
  return (
    <div className={oswald.variable}>
      <GymShell>{children}</GymShell>
    </div>
  );
}
