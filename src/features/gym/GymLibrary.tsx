"use client";

// GymLibrary — /gym/library (G2): seeded catalogue from Sugeesh's plan
// plus common extras; search, muscle-group filter, custom exercises.

import { useMemo, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid } from "@/lib/store";
import { GROUP_LABEL, MUSCLE_GROUPS, type MuscleGroup } from "./muscles";
import { EXERCISE_LIBRARY, getExerciseNote, searchLibrary, setExerciseNote } from "./library";

export default function GymLibrary() {
  const { state, patch } = usePlanner();
  const gym = state.gym;
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "all">("all");
  const [name, setName] = useState("");
  const [primary, setPrimary] = useState<MuscleGroup>("chest");
  const [equipment, setEquipment] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const results = useMemo(
    () => searchLibrary(query, group, gym.customExercises),
    [query, group, gym.customExercises]
  );
  const planCount = EXERCISE_LIBRARY.filter((e) => e.source === "plan").length;

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (searchLibrary(trimmed, "all", gym.customExercises)
      .some((x) => x.name.toLowerCase() === trimmed.toLowerCase())) {
      setMsg(`“${trimmed}” is already in the library.`);
      return;
    }
    patch((s) => {
      s.gym.customExercises.push({
        id: uid(), name: trimmed, primary, secondary: [],
        equipment: equipment.trim(),
      });
      return s;
    });
    setName(""); setEquipment("");
    setMsg(`Added ${trimmed} (${GROUP_LABEL[primary]}). Quick-log will light it up.`);
  };

  return (
    <div>
      <div className="gym-hero">
        <h1>Library</h1>
        <p className="gym-sub">
          {planCount} exercises from your plan. Search, or tap a muscle to filter.
        </p>
      </div>

      <div className="gym-quick-row" style={{ marginTop: 8 }}>
        <input
          className="gym-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search exercises, equipment…"
          aria-label="Search exercise library"
          type="search"
        />
      </div>
      <div className="gym-chips" role="group" aria-label="Filter by muscle group">
        <button className={group === "all" ? "sel" : ""} onClick={() => setGroup("all")}>All</button>
        {MUSCLE_GROUPS.map((g) => (
          <button key={g} className={group === g ? "sel" : ""} onClick={() => setGroup(g)}>
            {GROUP_LABEL[g]}
          </button>
        ))}
      </div>

      <p className="gym-note" style={{ color: "var(--gym-muted)" }} role="status">
        {results.length} exercise{results.length === 1 ? "" : "s"}
        {group !== "all" ? ` for ${GROUP_LABEL[group].toLowerCase()}` : ""}
        {query ? ` matching “${query}”` : ""}
      </p>

      <div className="gym-library-grid">
        {results.map((e) => (
          <div className="gym-card gym-exercise-card" key={e.id}>
            <small>{GROUP_LABEL[e.primary]}{e.source === "custom" ? " · yours" : e.source === "extra" ? " · extra" : " · your plan"}</small>
            <div className="gym-exercise-name">{e.name}</div>
            <div className="gym-note">
              {e.equipment || "—"}
              {e.secondary.length
                ? ` · also ${e.secondary.map((g) => GROUP_LABEL[g]).join(", ").toLowerCase()}`
                : ""}
              {e.note ? ` · ${e.note}` : ""}
            </div>
            {(() => {
              const userNote = getExerciseNote(gym, e.name, e.id);
              const draft = noteDrafts[e.id];
              return (
                <div className="gym-exercise-note">
                  {userNote && draft === undefined && (
                    <p className="gym-note">📝 {userNote}</p>
                  )}
                  {draft === undefined ? (
                    <button className="gym-undo" style={{ marginTop: 10 }}
                      aria-label={`${userNote ? "Edit" : "Add"} note for ${e.name}`}
                      onClick={() => setNoteDrafts((d) => ({ ...d, [e.id]: userNote }))}>
                      {userNote ? "Edit note" : "+ Add note"}
                    </button>
                  ) : (
                    <form onSubmit={(ev) => {
                      ev.preventDefault();
                      patch((st) => { setExerciseNote(st.gym, e.name, e.id, draft); return st; });
                      setNoteDrafts((d) => { const n = { ...d }; delete n[e.id]; return n; });
                      setMsg(draft.trim() ? `Note saved for ${e.name} — it shows in the logger.` : `Note cleared for ${e.name}.`);
                    }}>
                      <input value={draft} maxLength={240} autoFocus
                        placeholder="e.g. seat height 4, grip wide"
                        aria-label={`Your note for ${e.name}`}
                        onChange={(ev) => setNoteDrafts((d) => ({ ...d, [e.id]: ev.target.value }))} />
                      <span className="gym-note-actions">
                        <button className="gym-undo" type="submit">Save note</button>
                        <button className="gym-undo" type="button"
                          onClick={() => setNoteDrafts((d) => { const n = { ...d }; delete n[e.id]; return n; })}>
                          Cancel
                        </button>
                      </span>
                    </form>
                  )}
                </div>
              );
            })()}
            {e.source === "custom" && (
              <button
                className="gym-undo"
                style={{ marginTop: 10 }}
                aria-label={`Delete custom exercise ${e.name}`}
                onClick={() => patch((s) => {
                  s.gym.customExercises = s.gym.customExercises.filter((x) => x.id !== e.id);
                  return s;
                })}
              >
                Delete
              </button>
            )}
          </div>
        ))}
      </div>
      {results.length === 0 && (
        <div className="gym-empty" style={{ marginTop: 14 }}>
          Nothing matches. Clear the search, or add it as your own exercise below.
        </div>
      )}

      <section className="gym-section" aria-label="Add custom exercise">
        <h2>Add an exercise</h2>
        <form className="gym-custom-form" onSubmit={addCustom}>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cable Y Raise" required />
          </label>
          <label>
            Muscle
            <select value={primary} onChange={(e) => setPrimary(e.target.value as MuscleGroup)}>
              {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{GROUP_LABEL[g]}</option>)}
            </select>
          </label>
          <label>
            Equipment
            <input value={equipment} onChange={(e) => setEquipment(e.target.value)}
              placeholder="Cable" />
          </label>
          <button className="gym-btn" type="submit">Add exercise</button>
        </form>
        {msg && <p className="gym-note" role="status" style={{ color: "var(--gym-sage)" }}>{msg}</p>}
      </section>
    </div>
  );
}
