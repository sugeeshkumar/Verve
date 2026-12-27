"use client";
// EntryEditor — edit a logged entry's set numbers (Progress history +
// Today's log). Unit-aware inputs; storage stays kg. Validation via
// validateEditedSets; derived stats recompute from sessions on save.
import { useState } from "react";
import type { GymSessionEntry, GymSetLog } from "@/lib/store";
import { validateEditedSets } from "./muscles";
import { displayToKg, kgToDisplay, type WeightUnit } from "./units";

export default function EntryEditor({
  entry, unit, onSave, onCancel,
}: {
  entry: GymSessionEntry;
  unit: WeightUnit;
  onSave: (sets: GymSetLog[]) => void;
  onCancel: () => void;
}) {
  const [rows, setRows] = useState(() =>
    entry.sets.map((s) => ({
      weight: s.weightKg > 0 ? String(kgToDisplay(s.weightKg, unit)) : "",
      reps: String(s.reps), warmup: Boolean(s.warmup),
    })));
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const sets: GymSetLog[] = rows.map((r) => ({
      weightKg: r.weight.trim() === "" ? 0 : displayToKg(parseFloat(r.weight), unit),
      reps: parseInt(r.reps, 10),
      done: true,
      ...(r.warmup ? { warmup: true } : {}),
    }));
    const v = validateEditedSets(sets);
    if (!v.ok) { setError(v.error); return; }
    onSave(v.sets);
  };

  return (
    <div className="gym-entry-editor" aria-label={`Edit ${entry.exercise} sets`}>
      <div className="gym-set-head" aria-hidden="true">
        <span>Set</span><span>{unit}</span><span>Reps</span><span />
      </div>
      {rows.map((r, i) => (
        <div key={i} className="gym-set-row">
          <span className="gym-set-num">{r.warmup ? "W" : i + 1}</span>
          <input
            inputMode="decimal" value={r.weight} placeholder="0"
            aria-label={`${entry.exercise} set ${i + 1} weight in ${unit}`}
            onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, weight: e.target.value } : x))}
          />
          <input
            inputMode="numeric" value={r.reps} placeholder="0"
            aria-label={`${entry.exercise} set ${i + 1} reps`}
            onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, reps: e.target.value } : x))}
          />
          <button
            type="button" className="gym-delete"
            aria-label={`Remove set ${i + 1} of ${entry.exercise}`}
            onClick={() => setRows(rows.filter((_, j) => j !== i))}
          >✕</button>
        </div>
      ))}
      {error && <p className="gym-note" role="alert">{error}</p>}
      <div className="gym-set-tools">
        <button type="button" onClick={() =>
          setRows([...rows, rows.at(-1) ?? { weight: "", reps: "", warmup: false }])}>
          + Add set
        </button>
        <button type="button" className="gym-undo" onClick={save}>Save sets</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
