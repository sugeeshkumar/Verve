"use client";

// Settings — themes, habits, preferences, data (existing features extracted
// in Phase 1; import is now deep-validated with a pre-import safety copy).

import { useRef, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, PageHeading, Reveal, SectionHeading,
} from "@/components/ui/primitives";
import { THEMES, uid, type ThemeId } from "@/lib/store";

const SWATCH: Record<ThemeId, string> = {
  meadow: "linear-gradient(#aee3f5, #8fce8f)",
  coral: "linear-gradient(#3aa6c9, #14506e)",
  koi: "linear-gradient(#f7c98b, #2e6f63)",
  night: "linear-gradient(#141A20, #3A4654)",
  christmas: "linear-gradient(#1E2B26, #8a5a44)",
};

export default function SettingsView() {
  const {
    state, patch, previewHour, setPreviewHour,
    exportData, importData, resetAll,
  } = usePlanner();
  const [newHabit, setNewHabit] = useState("");
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const s = state.settings;

  return (
    <>
      <PageHeading eyebrow="Settings" title="Pick your vibe" sub="Make Verve feel like yours." />
      <div className="narrow">
        <Reveal>
          <Card>
            <SectionHeading
              title="Theme"
              hint="Auto follows your day — meadow morning, coral midday, koi evening, night sky after dark. Or pin one."
            />
            <div className="seg" style={{ marginBottom: 16 }} role="group" aria-label="Theme mode">
              <button
                className={s.themeMode === "auto" ? "sel" : ""}
                aria-pressed={s.themeMode === "auto"}
                onClick={() => patch((st) => { st.settings.themeMode = "auto"; return st; })}
              >
                🌗 Changes with my day
              </button>
              <button
                className={s.themeMode === "fixed" ? "sel" : ""}
                aria-pressed={s.themeMode === "fixed"}
                onClick={() => patch((st) => { st.settings.themeMode = "fixed"; return st; })}
              >
                📌 Always this one
              </button>
            </div>
            <div className="vibes">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={s.fixedTheme === t.id && s.themeMode === "fixed" ? "vibe sel" : "vibe"}
                  aria-pressed={s.fixedTheme === t.id && s.themeMode === "fixed"}
                  onClick={() =>
                    patch((st) => {
                      st.settings.fixedTheme = t.id;
                      st.settings.themeMode = "fixed";
                      return st;
                    })
                  }
                >
                  <div className="swatch" style={{ background: SWATCH[t.id] }} />
                  <div className="vname">{t.name}</div>
                  <div className="vhint">{t.hint}</div>
                </button>
              ))}
            </div>
            <label className="small" htmlFor="preview-hour">
              Preview a time of day (this session only, not saved)
            </label>
            <select
              id="preview-hour"
              value={previewHour ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setPreviewHour(v === "" ? null : Number(v));
                if (v !== "")
                  patch((st) => { st.settings.themeMode = "auto"; return st; });
              }}
            >
              <option value="">Real time</option>
              <option value="8">8:10 am — morning</option>
              <option value="13">1:30 pm — afternoon</option>
              <option value="18">6:40 pm — evening</option>
              <option value="23">11:10 pm — night</option>
            </select>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading
              title="Your habits"
              hint="Rename, remove, or add your own. New habits earn 10 XP; past XP never changes."
            />
            {state.habits.map((h) => (
              <div key={h.id} className="item">
                <span style={{ fontSize: 20 }} aria-hidden="true">{h.icon}</span>
                <input
                  type="text"
                  value={h.name}
                  aria-label="Habit name"
                  style={{ flex: 1 }}
                  onChange={(e) =>
                    patch((st) => {
                      st.habits.find((x) => x.id === h.id)!.name = e.target.value;
                      return st;
                    })
                  }
                />
                <span className="meta">+{h.xp} XP</span>
                <button
                  className="iconbtn"
                  aria-label={`Delete habit ${h.name}`}
                  onClick={() =>
                    patch((st) => {
                      st.habits = st.habits.filter((x) => x.id !== h.id);
                      return st;
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
            <div className="addrow">
              <input
                type="text"
                value={newHabit}
                placeholder="New habit, e.g. Skincare AM"
                aria-label="New habit"
                onChange={(e) => setNewHabit(e.target.value)}
              />
              <Button
                onClick={() => {
                  if (!newHabit.trim()) return;
                  patch((st) => {
                    st.habits.push({ id: uid(), name: newHabit.trim(), icon: "🌱", xp: 10 });
                    return st;
                  });
                  setNewHabit("");
                }}
              >
                Add habit
              </Button>
            </div>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading title="About you" />
            <label className="small" htmlFor="your-name" style={{ marginTop: 0 }}>
              Your name (for the greeting)
            </label>
            <input
              id="your-name"
              type="text"
              value={s.name}
              onChange={(e) => patch((st) => { st.settings.name = e.target.value; return st; })}
            />
            <label className="small" htmlFor="water-goal">Water goal (glasses a day)</label>
            <select
              id="water-goal"
              value={s.waterGoal}
              onChange={(e) =>
                patch((st) => { st.settings.waterGoal = Number(e.target.value); return st; })
              }
            >
              {[4, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>{n} glasses</option>
              ))}
            </select>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading
              title="Your data"
              hint="Everything lives only in this browser — nothing is sent anywhere. Note: data is tied to this website address, so a different domain starts empty. Export a backup now and then; import restores it anywhere, including old Cozy Planner backups."
            />
            <div className="row" style={{ flexWrap: "wrap" }}>
              <Button onClick={exportData}>⬇️ Export backup</Button>
              <Button variant="ghost" onClick={() => fileRef.current?.click()}>
                ⬆️ Import backup
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                hidden
                aria-label="Import backup file"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const result = await importData(f);
                  setImportMessage(result.message);
                  e.target.value = "";
                }}
              />
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm("Erase everything and start fresh? Export a backup first if unsure."))
                    resetAll();
                }}
              >
                Start fresh
              </Button>
            </div>
            {importMessage && (
              <p className="hint" role="status" style={{ marginTop: 14, marginBottom: 0 }}>
                {importMessage}
              </p>
            )}
          </Card>
        </Reveal>
      </div>
    </>
  );
}
