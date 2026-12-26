// units.ts — weight unit conversion for Gym (G5 settings).
// Canonical storage is ALWAYS kilograms (weightKg, bodyWeight.kg,
// goal targets). The kg/lb setting only changes display and input
// boundaries: values are converted on the way out to the screen and
// back on the way in, so switching units never rewrites history.

export type WeightUnit = "kg" | "lb";

export const LB_PER_KG = 2.2046226218;
export const KG_PER_LB = 0.45359237;

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Stored kg → number to show in the chosen unit (1 decimal max). */
export function kgToDisplay(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  return unit === "lb" ? round1(kg * LB_PER_KG) : round1(kg);
}

/** Typed value in the chosen unit → canonical kg to store.
 *  2-decimal kg keeps lb round-trips stable (135 lb → 61.23 kg →
 *  135.0 lb) without pretending to more precision than plates have. */
export function displayToKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return unit === "lb" ? round2(value * KG_PER_LB) : round2(value);
}

/** "60 kg" / "132.3 lb" — trailing .0 trimmed. */
export function fmtWeight(kg: number, unit: WeightUnit): string {
  const v = kgToDisplay(kg, unit);
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${unit}`;
}

/** Signed change, e.g. "+1.2 kg" / "−2.6 lb" (minus sign, not hyphen). */
export function fmtWeightDelta(kgDelta: number, unit: WeightUnit): string {
  const v = kgToDisplay(Math.abs(kgDelta), unit);
  const num = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return `${kgDelta > 0 ? "+" : kgDelta < 0 ? "−" : ""}${num} ${unit}`;
}

/** Volume totals are big numbers: whole units, locale-grouped. */
export function fmtVolume(volumeKg: number, unit: WeightUnit): string {
  const v = unit === "lb" ? volumeKg * LB_PER_KG : volumeKg;
  return `${Math.round(v).toLocaleString("en-IN")} ${unit}`;
}
