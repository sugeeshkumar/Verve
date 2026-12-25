// landscape.ts — Phase B (reference): one landscape, four lighting states.
// Every theme (meadow/coral/koi/night/christmas) supports sunrise, daytime,
// sunset and night. Automatic mode changes lighting by time; a pinned theme
// keeps its scene but still changes lighting. Pure helpers, no storage.

export type Lighting = "sunrise" | "day" | "sunset" | "night";

export function lightingForHour(hour: number): Lighting {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return "sunrise";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "sunset";
  return "night";
}

export interface LightingPalette {
  label: string;
  /** Overlay gradient stops (top → horizon) drawn over the theme scene. */
  overlay: [string, string, string];
  overlayOpacity: number;
  /** Sun/moon position across the 800×340 scene and its colour. */
  celestial: { x: number; y: number; r: number; fill: string; glow: string };
  stars: boolean;
}

export const LIGHTING: Record<Lighting, LightingPalette> = {
  sunrise: {
    label: "Sunrise",
    overlay: ["#f7b8c4", "#f9d9a8", "#f6a97c"],
    overlayOpacity: 0.34,
    celestial: { x: 150, y: 215, r: 34, fill: "#ffb26e", glow: "#ffcf9e" },
    stars: false,
  },
  day: {
    label: "Daytime",
    overlay: ["#bfe6f5", "#e8f6fd", "#fdf3d8"],
    overlayOpacity: 0.16,
    celestial: { x: 640, y: 72, r: 36, fill: "#ffd66e", glow: "#ffe9a8" },
    stars: false,
  },
  sunset: {
    label: "Sunset",
    overlay: ["#6b4a7a", "#e07a5f", "#f2b879"],
    overlayOpacity: 0.38,
    celestial: { x: 650, y: 220, r: 40, fill: "#ff9e5e", glow: "#ffb98a" },
    stars: false,
  },
  night: {
    label: "Night",
    overlay: ["#0b1026", "#1c2748", "#26315e"],
    overlayOpacity: 0.52,
    celestial: { x: 650, y: 70, r: 27, fill: "#f6ecd2", glow: "#d9e2ff" },
    stars: true,
  },
};
