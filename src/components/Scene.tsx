"use client";

// Scene.tsx — original layered-SVG artwork for each theme.
// One wide banner scene sits behind the greeting; CSS variables in
// globals.css (keyed by [data-theme]) recolour the rest of the UI.

import { motion, useReducedMotion } from "framer-motion";
import type { ThemeId } from "@/lib/store";
import { LIGHTING, type Lighting } from "@/lib/landscape";

export default function Scene({
  theme, lighting = "day",
}: { theme: ThemeId; lighting?: Lighting }) {
  const light = LIGHTING[lighting];
  const reduce = useReducedMotion();
  const fade = reduce
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, scale: 1.04 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.9, ease: "easeOut" as const },
      };
  return (
    <motion.svg
      key={`${theme}-${lighting}`}
      {...fade}
      className="scene"
      viewBox="0 0 800 340"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {theme === "meadow" && (
        <>
          <defs>
            <linearGradient id="sky-m" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#aee3f5" />
              <stop offset="0.6" stopColor="#fdf3d8" />
              <stop offset="1" stopColor="#ffe9c9" />
            </linearGradient>
          </defs>
          <rect width="800" height="340" fill="url(#sky-m)" />
          <circle cx="640" cy="80" r="42" fill="#ffd66e" />
          <circle className="scene-sun-glow" cx="640" cy="80" r="62" fill="#ffd66e" opacity="0.25" />
          <ellipse className="scene-cloud" cx="180" cy="70" rx="70" ry="20" fill="#ffffff" opacity="0.85" />
          <ellipse className="scene-cloud slow" cx="430" cy="50" rx="55" ry="16" fill="#ffffff" opacity="0.7" />
          <path d="M0 230 Q200 160 420 220 T800 200 V340 H0Z" fill="#8fce8f" />
          <path d="M0 280 Q260 215 520 270 T800 260 V340 H0Z" fill="#5da86b" />
          <path d="M330 340 Q400 285 470 340Z" fill="#bfe6f2" opacity="0.9" />
          {[
            [90, 300, "#f2a7bb"], [150, 318, "#f6d98b"], [620, 305, "#f2a7bb"],
            [690, 322, "#ffffff"], [240, 322, "#ffffff"], [560, 325, "#f6d98b"],
          ].map(([x, y, c], i) => (
            <g key={i}>
              <line x1={x as number} y1={y as number} x2={x as number} y2={(y as number) + 14} stroke="#3f7d5a" strokeWidth="3" />
              <circle cx={x as number} cy={(y as number) - 6} r="7" fill={c as string} />
              <circle cx={x as number} cy={(y as number) - 6} r="3" fill="#fff7d6" />
            </g>
          ))}
        </>
      )}

      {theme === "coral" && (
        <>
          <defs>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3aa6c9" />
              <stop offset="1" stopColor="#14506e" />
            </linearGradient>
          </defs>
          <rect width="800" height="340" fill="url(#sea)" />
          {[120, 300, 520, 680].map((x, i) => (
            <polygon key={i} points={`${x},0 ${x + 60},0 ${x + 130},340 ${x + 30},340`} fill="#ffffff" opacity="0.07" />
          ))}
          {[
            [150, 90, 8], [210, 150, 5], [600, 80, 7], [660, 170, 5], [420, 60, 6], [90, 210, 5],
          ].map(([x, y, r], i) => (
            <circle key={i} className="scene-bubble" style={{ animationDelay: `${i * 0.9}s` }} cx={x} cy={y} r={r} fill="none" stroke="#dff6ff" strokeWidth="2" opacity="0.8" />
          ))}
          <path d="M0 300 Q200 270 400 295 T800 285 V340 H0Z" fill="#e8d8a8" />
          <g stroke="#ff8fa3" strokeWidth="10" strokeLinecap="round" fill="none">
            <path d="M110 305 v-45 M110 280 l-22-20 M110 272 l24-24" />
            <path d="M680 308 v-55 M680 282 l-26-22 M680 274 l26-26" stroke="#ffb26e" />
          </g>
          <g className="scene-fish" fill="#ffd66e">
            <ellipse cx="330" cy="140" rx="26" ry="13" />
            <polygon points="352,140 378,126 378,154" />
            <ellipse cx="500" cy="200" rx="20" ry="10" fill="#f2a7bb" />
            <polygon points="482,200 460,188 460,212" fill="#f2a7bb" />
          </g>
          <circle cx="318" cy="136" r="3" fill="#14506e" />
        </>
      )}

      {theme === "koi" && (
        <>
          <defs>
            <linearGradient id="pond" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f7c98b" />
              <stop offset="0.45" stopColor="#7fb5a3" />
              <stop offset="1" stopColor="#2e6f63" />
            </linearGradient>
          </defs>
          <rect width="800" height="340" fill="url(#pond)" />
          <circle cx="400" cy="95" r="46" fill="#fff3d6" opacity="0.95" />
          {[250, 300, 360].map((y, i) => (
            <ellipse key={i} className="scene-ripple" style={{ animationDelay: `${i * 1.4}s` }} cx="400" cy={y - 90} rx={150 + i * 90} ry="14" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.25" />
          ))}
          {[
            [150, 250, 46], [640, 220, 38], [520, 290, 30], [250, 305, 28],
          ].map(([x, y, r], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={r} fill="#3f8f6f" opacity="0.9" />
              <polygon points={`${x},${y} ${x + r},${y - r * 0.5} ${x + r},${y + r * 0.5}`} fill="#2e6f63" />
            </g>
          ))}
          <g className="scene-koi">
            <ellipse cx="360" cy="235" rx="42" ry="16" fill="#ff8c5a" transform="rotate(-18 360 235)" />
            <polygon points="322,248 292,232 300,262" fill="#ff8c5a" />
            <circle cx="378" cy="226" r="9" fill="#ffffff" opacity="0.85" />
            <ellipse cx="540" cy="160" rx="34" ry="13" fill="#ffffff" transform="rotate(14 540 160)" />
            <polygon points="572,168 598,154 594,182" fill="#ffffff" />
            <circle cx="528" cy="156" r="8" fill="#ff8c5a" />
          </g>
          <circle cx="150" cy="238" r="10" fill="#f2a7bb" />
          <circle cx="640" cy="208" r="8" fill="#f2a7bb" />
        </>
      )}

      {theme === "night" && (
        <>
          <defs>
            <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1026" />
              <stop offset="1" stopColor="#26315e" />
            </linearGradient>
          </defs>
          <rect width="800" height="340" fill="url(#night)" />
          <path className="scene-aurora" d="M0 90 Q220 30 430 80 T800 55 V0 H0Z" fill="#57e6b8" opacity="0.18" />
          <path d="M0 130 Q260 65 500 115 T800 95 V20 H0Z" fill="#7aa2ff" opacity="0.14" />
          {Array.from({ length: 60 }).map((_, i) => {
            const x = (i * 137) % 800;
            const y = (i * 89) % 240;
            const r = (i % 3) * 0.7 + 1;
            return <circle key={i} className="scene-star" style={{ animationDelay: `${(i % 7) * 0.45}s` }} cx={x} cy={y} r={r} fill="#ffffff" opacity={0.35 + (i % 5) * 0.13} />;
          })}
          <circle cx="650" cy="78" r="34" fill="#f6ecd2" />
          <circle cx="636" cy="68" r="30" fill="#141b3d" />
          <path d="M0 275 Q220 215 450 262 T800 245 V340 H0Z" fill="#131a38" />
          <path d="M0 310 Q300 262 560 300 T800 295 V340 H0Z" fill="#0b1026" />
          {[120, 300, 520, 700].map((x, i) => (
            <g key={i} fill="#0e2a22">
              <polygon points={`${x},300 ${x + 16},252 ${x + 32},300`} />
              <polygon points={`${x + 4},272 ${x + 16},238 ${x + 28},272`} />
            </g>
          ))}
        </>
      )}

      {theme === "christmas" && (
        <>
          <defs>
            <linearGradient id="xmas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1c2b4a" />
              <stop offset="1" stopColor="#3a4a72" />
            </linearGradient>
          </defs>
          <rect width="800" height="340" fill="url(#xmas)" />
          <circle cx="120" cy="65" r="28" fill="#f6ecd2" />
          {Array.from({ length: 45 }).map((_, i) => (
            <circle key={i} className="scene-snow" style={{ animationDelay: `${(i % 9) * 0.7}s` }} cx={(i * 173) % 800} cy={(i * 67) % 300} r={1.6 + (i % 3)} fill="#ffffff" opacity="0.8" />
          ))}
          <path d="M0 280 Q260 240 520 272 T800 262 V340 H0Z" fill="#eef3fb" />
          {[
            [180, "#8a5a44"], [400, "#6e4a5a"], [600, "#54607e"],
          ].map(([x, c], i) => (
            <g key={i}>
              <rect x={(x as number) - 55} y="215" width="110" height="75" rx="6" fill={c as string} />
              <polygon points={`${(x as number) - 68},218 ${x},168 ${(x as number) + 68},218`} fill="#eef3fb" />
              <rect x={(x as number) - 34} y="238" width="24" height="24" rx="3" fill="#ffd66e" />
              <rect x={(x as number) + 12} y="238" width="24" height="24" rx="3" fill="#ffd66e" opacity="0.85" />
              <rect x={(x as number) - 11} y="252" width="22" height="38" rx="4" fill="#3a2c28" />
            </g>
          ))}
          {[70, 300, 510, 720].map((x, i) => (
            <g key={i}>
              <polygon points={`${x},295 ${x + 26},215 ${x + 52},295`} fill="#2e6f4e" />
              <polygon points={`${x + 8},248 ${x + 26},192 ${x + 44},248`} fill="#35855c" />
              <circle cx={x + 26} cy="232" r="4" fill="#ff8fa3" />
              <circle cx={x + 16} cy="262" r="4" fill="#ffd66e" />
              <circle cx={x + 37} cy="272" r="4" fill="#7aa2ff" />
            </g>
          ))}
          <path d="M0 40 Q200 95 400 45 T800 60" fill="none" stroke="#2c3550" strokeWidth="3" />
          {Array.from({ length: 13 }).map((_, i) => {
            const x = 30 + i * 62;
            const y = 52 + Math.sin(i * 1.1) * 16;
            const colors = ["#ffd66e", "#ff8fa3", "#7ae0b8", "#7aa2ff"];
            return <circle key={i} className="scene-light" style={{ animationDelay: `${i * 0.28}s` }} cx={x} cy={y} r="6" fill={colors[i % 4]} opacity="0.95" />;
          })}
        </>
      )}
      {/* Phase B: time-of-day lighting over every theme scene */}
      <defs>
        <linearGradient id="lighting-overlay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light.overlay[0]} />
          <stop offset="0.55" stopColor={light.overlay[1]} />
          <stop offset="1" stopColor={light.overlay[2]} />
        </linearGradient>
      </defs>
      <rect width="800" height="340" fill="url(#lighting-overlay)" opacity={light.overlayOpacity} />
      {light.stars &&
        Array.from({ length: 42 }).map((_, i) => (
          <circle
            key={`ls-${i}`} className="scene-star"
            style={{ animationDelay: `${(i % 7) * 0.45}s` }}
            cx={(i * 191) % 800} cy={(i * 73) % 190}
            r={(i % 3) * 0.7 + 1} fill="#ffffff" opacity={0.4 + (i % 5) * 0.12}
          />
        ))}
      <circle
        className="scene-sun-glow" cx={light.celestial.x} cy={light.celestial.y}
        r={light.celestial.r + 26} fill={light.celestial.glow} opacity="0.35"
      />
      <circle cx={light.celestial.x} cy={light.celestial.y} r={light.celestial.r} fill={light.celestial.fill} />
      {lighting === "night" && (
        <circle cx={light.celestial.x - 12} cy={light.celestial.y - 8} r={light.celestial.r - 4} fill="#1c2748" opacity="0.55" />
      )}
    </motion.svg>
  );
}
