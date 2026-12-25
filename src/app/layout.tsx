import type { Metadata, Viewport } from "next";
import "./globals.css";
import PlannerProvider from "@/components/planner/PlannerProvider";
import AppShell from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "Verve — Grow at your own pace",
  description:
    "A peaceful botanical life planner that changes with your day. Habits, water, sleep, mood, books, goals, money and your journal in one cozy place.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Verve" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F1E8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PlannerProvider>
          <AppShell>{children}</AppShell>
        </PlannerProvider>
      </body>
    </html>
  );
}
