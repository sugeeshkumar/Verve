"use client";

// BodyMap — original 2D front/back anatomical figures (SetGraph-style
// recovery view, our own artwork). Muscles are charcoal when rested,
// red/ember by recovery intensity (body.ts), soft green once fully
// rested after training. Tap a muscle for its summary. Replaces the
// 3D model: both sides visible at once, no drag/rotate, no Three.js.

import { GROUP_LABEL, type MuscleGroup } from "./muscles";
import { recoveryLabel, type MuscleRecovery } from "./body";
import { fmtVolume, type WeightUnit } from "./units";

type Shape = { group: MuscleGroup; d: string };
type Decor = { d: string };

// One side (right of viewer) per figure; mirrored with scale(-1,1).
// viewBox 0 0 200 430, centre x=100.
const FRONT: Shape[] = [
  { group: "chest", d: "M100 88 L127 83 C138 90 141 106 133 119 C124 131 108 132 100 124 Z" },
  { group: "shoulders", d: "M125 79 C141 74 154 86 155 104 C155 119 146 129 135 125 C126 116 121 94 125 79 Z" },
  { group: "arms", d: "M136 129 C148 127 154 139 152 157 C150 174 142 185 134 181 C127 167 128 141 136 129 Z" },
  { group: "arms", d: "M133 185 C142 182 149 191 148 207 L143 239 C141 249 133 250 130 241 L127 210 C126 196 128 187 133 185 Z" },
  { group: "core", d: "M117 129 C125 138 126 160 121 183 L112 201 L104 194 L103 138 Z" },
  { group: "core", d: "M100 128 L116 128 L114 195 L100 199 Z" },
  { group: "legs", d: "M101 202 L126 199 C136 213 138 245 132 279 L126 313 C119 324 106 322 103 309 L100 248 Z" },
  { group: "legs", d: "M106 325 L124 323 C129 343 128 373 122 397 L119 414 L107 414 L103 383 C101 359 102 337 106 325 Z" },
];
const BACK: Shape[] = [
  { group: "back", d: "M100 72 L124 80 L131 102 L115 122 L100 114 Z" },
  { group: "shoulders", d: "M124 79 C140 74 153 86 154 104 C154 119 145 129 134 125 C125 116 120 94 124 79 Z" },
  { group: "back", d: "M114 122 L135 109 C142 131 138 161 125 183 L107 198 L100 148 Z" },
  { group: "arms", d: "M136 130 C148 128 154 140 152 158 C150 175 142 186 134 182 C127 168 128 142 136 130 Z" },
  { group: "arms", d: "M133 186 C142 183 149 192 148 208 L143 240 C141 250 133 251 130 242 L127 211 C126 197 128 188 133 186 Z" },
  { group: "core", d: "M100 150 L112 154 L111 197 L100 199 Z" },
  { group: "glutes", d: "M100 200 L126 198 C135 210 134 231 125 243 C115 253 103 250 100 237 Z" },
  { group: "legs", d: "M103 248 L124 244 C133 260 134 289 129 315 L124 329 L107 329 L101 290 Z" },
  { group: "legs", d: "M107 335 L123 333 C128 351 127 377 121 398 L118 414 L107 414 L103 386 C101 364 102 345 107 335 Z" },
];
const DECOR: Decor[] = [
  { d: "M100 18 C114 18 122 30 121 46 C120 62 111 72 100 72 C89 72 80 62 79 46 C78 30 86 18 100 18 Z" }, // head
  { d: "M92 70 L108 70 L110 86 L90 86 Z" }, // neck
  { d: "M130 244 L144 242 L146 262 C146 272 136 274 132 264 Z" }, // hand
  { d: "M104 416 L120 416 L124 426 L100 426 Z" }, // foot
];
const FRONT_LINES = [
  "M100 92 L100 200", "M102 150 L114 150", "M102 168 L114 168", "M102 184 L113 184",
  "M104 318 L124 316",
];
const BACK_LINES = ["M100 74 L100 200", "M101 238 L124 242"];

function fillFor(r: MuscleRecovery): string {
  if (r.intensity > 0) {
    // charcoal #2a2e35 -> ember red #e8321e by intensity
    const t = r.intensity;
    const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
    return `rgb(${mix(42, 232)},${mix(46, 50)},${mix(53, 30)})`;
  }
  if (r.status === "rested") return "#26332a"; // soft green tint
  return "#2a2e35";
}

function Figure({
  title, shapes, lines, recovery, selected, pulse, onSelect,
}: {
  title: string;
  shapes: Shape[];
  lines: string[];
  recovery: Record<MuscleGroup, MuscleRecovery>;
  selected: MuscleGroup | null;
  pulse: MuscleGroup | null;
  onSelect: (g: MuscleGroup) => void;
}) {
  const renderSide = (mirror: boolean) => (
    <g key={mirror ? "l" : "r"} transform={mirror ? "translate(200 0) scale(-1 1)" : undefined}>
      {shapes.map((s, i) => {
        const r = recovery[s.group];
        return (
          <path
            key={i}
            d={s.d}
            className={`gym-body-muscle${selected === s.group ? " sel" : ""}${pulse === s.group ? " pulse" : ""}`}
            fill={fillFor(r)}
            role="button"
            tabIndex={0}
            aria-label={`${GROUP_LABEL[s.group]} — ${recoveryLabel(r)}`}
            onClick={() => onSelect(s.group)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(s.group); }
            }}
          >
            <title>{GROUP_LABEL[s.group]} — {recoveryLabel(r)}</title>
          </path>
        );
      })}
      {DECOR.map((d, i) => (
        <path key={`d${i}`} d={d.d} className="gym-body-decor" aria-hidden="true" />
      ))}
    </g>
  );
  return (
    <figure className="gym-body-figure">
      <svg viewBox="0 0 200 432" role="group" aria-label={`${title} body map`}>
        {renderSide(false)}
        {renderSide(true)}
        {lines.map((d, i) => (
          <path key={i} d={d} className="gym-body-line" aria-hidden="true" />
        ))}
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

export default function BodyMap({
  recovery, selected, pulse, onSelect, unit,
}: {
  recovery: Record<MuscleGroup, MuscleRecovery>;
  selected: MuscleGroup | null;
  pulse: MuscleGroup | null;
  onSelect: (g: MuscleGroup) => void;
  unit: WeightUnit;
}) {
  const sel = selected ? recovery[selected] : null;
  return (
    <div className="gym-bodymap" data-gym-reveal>
      <div className="gym-body-legend" aria-hidden="true">
        <span><i className="dot red" /> Just trained</span>
        <span><i className="dot green" /> Rested</span>
        <span className="gym-note">Tap a muscle</span>
      </div>
      <div className="gym-body-pair">
        <Figure title="Front" shapes={FRONT} lines={FRONT_LINES}
          recovery={recovery} selected={selected} pulse={pulse} onSelect={onSelect} />
        <Figure title="Back" shapes={BACK} lines={BACK_LINES}
          recovery={recovery} selected={selected} pulse={pulse} onSelect={onSelect} />
      </div>
      {sel && (
        <div className="gym-body-summary" role="status">
          <strong>{GROUP_LABEL[sel.group]}</strong>
          <span>{recoveryLabel(sel)}</span>
          <span className="gym-note">
            {sel.setsThisWeek} set{sel.setsThisWeek === 1 ? "" : "s"} this week
            {sel.volumeThisWeekKg > 0
              ? ` · ${fmtVolume(sel.volumeThisWeekKg, unit)} moved` : ""}
            {sel.lastTrained ? ` · last ${sel.lastTrained}` : ""}
          </span>
        </div>
      )}
      <p className="gym-note gym-body-rule">
        Red after a session, fading over about 3 days as the muscle recovers.
      </p>
    </div>
  );
}
