import type { Metadata, Viewport } from "next";
import "./globals.css";
import PlannerProvider from "@/components/planner/PlannerProvider";

export const metadata: Metadata = {
  title: "Verve — Grow at your own pace",
  description:
    "A peaceful botanical life planner that changes with your day. Habits, water, sleep, mood, books, goals, money and your journal in one cozy place.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    // iOS Safari needs a PNG apple-touch-icon for Add to Home Screen;
    // an SVG there falls back to a page screenshot / blank tile.
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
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
        {/* Root layout (Phase G0): provider/theme/data-safety only.
            Each experience brings its own shell — (hub) uses AppShell,
            mini-apps like /gym use theirs. */}
        <PlannerProvider>{children}</PlannerProvider>
      </body>
    </html>
  );
}
