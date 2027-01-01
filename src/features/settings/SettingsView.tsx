"use client";

// Settings — Phase 6: real theme scene previews, habit icons/XP/reorder,
// data overview, import preview before replacing anything, safety-copy
// restore, export reminder, and a calm two-step reset.

import { useEffect, useRef, useState } from "react";
import Scene from "@/components/Scene";
import {
  usePlanner, type ImportPreview,
} from "@/components/planner/PlannerProvider";
import {
  Button, Card, PageHeading, Reveal, SectionHeading,
} from "@/components/ui/primitives";
import { THEMES, uid } from "@/lib/store";
import { LANDSCAPES, PALETTES } from "@/lib/bloom";

const HABIT_ICONS = ["🌱", "☀️", "🚶", "💻", "📖", "🧹", "🌙", "💧", "🏃", "🧘", "🎹", "✍️"];

export default function SettingsView() {
  const {
    state, patch, previewHour, setPreviewHour, todayKey, lighting,
    exportData, previewImport, confirmImport, hasSafetyCopy, restoreSafetyCopy,
    resetAll,
  } = usePlanner();
  const [newHabit, setNewHabit] = useState("");
  const [newHabitIcon, setNewHabitIcon] = useState("🌱");
  const [openHabit, setOpenHabit] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState(0);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const s = state.settings;

  useEffect(() => {
    try { setLastExport(localStorage.getItem("verve-last-export")); } catch { /* ignore */ }
    if (navigator.storage?.persisted)
      navigator.storage.persisted().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  const journalEntries = Object.values(state.days).filter((d) => d.journal.trim()).length;
  const storageKb = Math.max(
    1, Math.round(new Blob([JSON.stringify(state)]).size / 1024)
  );

  const moveHabit = (index: number, by: number) =>
    patch((st) => {
      const next = index + by;
      if (next < 0 || next >= st.habits.length) return st;
      [st.habits[index], st.habits[next]] = [st.habits[next], st.habits[index]];
      return st;
    });

  return (
    <>
      <PageHeading eyebrow="Settings" title="Pick your vibe" sub="Make Verve feel like yours." />
      <div className="narrow">
        <Reveal>
          <Card>
            <SectionHeading
              title="Theme"
              hint="Auto follows your day — meadow morning, coral midday, koi evening, night sky after dark. Christmas village is yours to pin whenever it feels right. Tap a scene to pin it."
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
                  aria-label={`Pin ${t.name} theme`}
                  onClick={() =>
                    patch((st) => {
                      st.settings.fixedTheme = t.id;
                      st.settings.themeMode = "fixed";
                      return st;
                    })
                  }
                >
                  <span className="vibe-scene" aria-hidden="true">
                    <Scene theme={t.id} lighting={lighting} />
                  </span>
                  <span className="vname">{t.name}</span>
                  <span className="vhint">{t.hint}</span>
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

        <Reveal><Card>
          <SectionHeading title="Bloom palettes & landscapes 🎨"
            hint="Extra luminous palettes and hero landscapes. Your 5 themes above stay exactly as they are." />
          <div className="row" role="group" aria-label="Bloom palette">
            {PALETTES.map((pal) => (
              <button key={pal.id} className={state.bloom.palette === pal.id ? "chip sel" : "chip"}
                aria-pressed={state.bloom.palette === pal.id}
                onClick={() => patch((st) => { st.bloom.palette = pal.id; return st; })}>
                <span style={{ display: "inline-block", width: 11, height: 11, borderRadius: 99, background: pal.accent, marginRight: 5 }} />
                {pal.name}
              </button>
            ))}
          </div>
          <div className="vision-grid" style={{ marginTop: 12 }} role="group" aria-label="Bloom landscape">
            {LANDSCAPES.map((land) => (
              <button key={land.id} aria-pressed={state.bloom.landscape === land.id}
                className={state.bloom.landscape === land.id ? "landscape-pick sel" : "landscape-pick"}
                style={{ background: land.css }}
                onClick={() => patch((st) => { st.bloom.landscape = land.id; return st; })}>
                {land.name}
              </button>
            ))}
          </div>
        </Card></Reveal>

        <Reveal>
          <Card>
            <SectionHeading
              title="Your habits"
              hint="Rename, re-icon, reorder, or remove. Changing XP only affects future completions — past XP never changes."
            />
            {state.habits.map((h, i) => (
              <div key={h.id}>
                <div className="item">
                  <button
                    className="face"
                    style={{ width: 42, height: 42, fontSize: 20 }}
                    aria-label={`Change icon for ${h.name}`}
                    aria-expanded={openHabit === h.id}
                    onClick={() => setOpenHabit(openHabit === h.id ? null : h.id)}
                  >
                    {h.icon}
                  </button>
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
                  <select
                    value={h.xp}
                    aria-label={`XP for ${h.name}`}
                    style={{ maxWidth: 105 }}
                    onChange={(e) =>
                      patch((st) => {
                        st.habits.find((x) => x.id === h.id)!.xp = Number(e.target.value);
                        return st;
                      })
                    }
                  >
                    {[5, 10, 15, 20, 30].map((n) => (
                      <option key={n} value={n}>+{n} XP</option>
                    ))}
                  </select>
                  <span className="row" style={{ gap: 2 }}>
                    <button
                      className="iconbtn" aria-label={`Move ${h.name} up`}
                      disabled={i === 0} onClick={() => moveHabit(i, -1)}
                    >↑</button>
                    <button
                      className="iconbtn" aria-label={`Move ${h.name} down`}
                      disabled={i === state.habits.length - 1} onClick={() => moveHabit(i, 1)}
                    >↓</button>
                    <button
                      className="iconbtn"
                      aria-label={`Delete habit ${h.name}`}
                      onClick={() => {
                        if (!confirm(`Remove “${h.name}”? Past days keep their XP.`)) return;
                        patch((st) => {
                          st.habits = st.habits.filter((x) => x.id !== h.id);
                          return st;
                        });
                      }}
                    >
                      ✕
                    </button>
                  </span>
                </div>
                {openHabit === h.id && (
                  <div className="row" style={{ flexWrap: "wrap", gap: 6, padding: "4px 0 12px" }}>
                    {HABIT_ICONS.map((icon) => (
                      <button
                        key={icon}
                        className={h.icon === icon ? "face sel" : "face"}
                        style={{ width: 40, height: 40, fontSize: 19 }}
                        aria-label={`Icon ${icon}`}
                        aria-pressed={h.icon === icon}
                        onClick={() =>
                          patch((st) => {
                            st.habits.find((x) => x.id === h.id)!.icon = icon;
                            return st;
                          })
                        }
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="row" style={{ flexWrap: "wrap", gap: 6, marginTop: 14 }}>
              {HABIT_ICONS.map((icon) => (
                <button
                  key={icon}
                  className={newHabitIcon === icon ? "face sel" : "face"}
                  style={{ width: 38, height: 38, fontSize: 18 }}
                  aria-label={`New habit icon ${icon}`}
                  aria-pressed={newHabitIcon === icon}
                  onClick={() => setNewHabitIcon(icon)}
                >
                  {icon}
                </button>
              ))}
            </div>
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
                    st.habits.push({ id: uid(), name: newHabit.trim(), icon: newHabitIcon, xp: 10 });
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
              hint="Everything lives only in this browser — nothing is sent anywhere. Data is tied to this website address, so a different domain starts empty; export/import moves it anywhere, including old Cozy Planner backups."
            />
            <div className="data-overview">
              <div><strong>{Object.keys(state.days).length}</strong><span>days</span></div>
              <div><strong>{journalEntries}</strong><span>journal entries</span></div>
              <div><strong>{state.habits.length}</strong><span>habits</span></div>
              <div><strong>{state.goals.length + state.books.length + state.skills.length}</strong><span>goals · books · skills</span></div>
              <div><strong>~{storageKb} KB</strong><span>on this device</span></div>
              <div>
                <strong>{lastExport === todayKey ? "today" : lastExport ?? "never"}</strong>
                <span>last backup exported</span>
              </div>
            </div>

            {persisted === false && (
              <p className="hint">
                This browser may clear site data under storage pressure.{" "}
                <button
                  className="linkbtn"
                  onClick={async () => {
                    const ok = await navigator.storage.persist().catch(() => false);
                    setPersisted(ok);
                    setMessage(ok
                      ? "Storage protection on 🌿 — the browser will keep Verve's data."
                      : "The browser declined; regular backups are your safety net.");
                  }}
                >
                  Ask it to protect Verve's data
                </button>
              </p>
            )}
            {persisted === true && (
              <p className="hint">✓ Storage protection is on — the browser keeps Verve's data.</p>
            )}

            <div className="row" style={{ flexWrap: "wrap" }}>
              <Button
                onClick={() => {
                  exportData();
                  setLastExport(todayKey);
                  setMessage("Backup downloaded 🌿 Keep it somewhere safe.");
                }}
              >
                ⬇️ Export backup
              </Button>
              <Button variant="ghost" onClick={() => fileRef.current?.click()}>
                ⬆️ Import backup…
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                hidden
                aria-label="Import backup file"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const preview = await previewImport(f);
                  if (!preview.ok) {
                    setImportPreview(null);
                    setMessage(preview.message);
                  } else {
                    setImportPreview(preview);
                    setMessage(null);
                  }
                }}
              />
              {hasSafetyCopy && (
                <Button
                  variant="ghost"
                  onClick={() => setMessage(restoreSafetyCopy().message)}
                >
                  ↩️ Restore safety copy
                </Button>
              )}
            </div>

            {importPreview?.summary && (
              <div className="import-preview" role="alertdialog" aria-label="Confirm import">
                <p>
                  This backup contains <strong>{importPreview.summary.days} days</strong>,{" "}
                  <strong>{importPreview.summary.journalEntries} journal entries</strong>,{" "}
                  {importPreview.summary.habits} habits, {importPreview.summary.goals} goals
                  and {importPreview.summary.books} books
                  {importPreview.migratedFrom === 1 ? " (old Cozy Planner format — it will be upgraded)" : ""}.
                </p>
                <p className="hint">
                  Restoring replaces what's here now — but your current data is kept as a
                  safety copy you can restore afterwards.
                </p>
                <div className="row">
                  <Button
                    onClick={() => {
                      setMessage(confirmImport(importPreview).message);
                      setImportPreview(null);
                    }}
                  >
                    Restore this backup
                  </Button>
                  <Button variant="ghost" onClick={() => setImportPreview(null)}>
                    Keep my current data
                  </Button>
                </div>
              </div>
            )}

            {message && (
              <p className="hint" role="status" style={{ marginTop: 14, marginBottom: 0 }}>
                {message}
              </p>
            )}

            <hr className="soft-hr" />
            {resetStep === 0 && (
              <Button variant="danger" onClick={() => setResetStep(1)}>
                Start fresh…
              </Button>
            )}
            {resetStep === 1 && (
              <div className="import-preview danger-zone">
                <p>
                  <strong>Erase everything?</strong> All days, journal entries, habits,
                  goals, books, money and plans on this device will be deleted.
                  This cannot be undone.
                </p>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <Button
                    variant="ghost"
                    onClick={() => { exportData(); setLastExport(todayKey); }}
                  >
                    ⬇️ Export a backup first
                  </Button>
                  <Button variant="danger" onClick={() => setResetStep(2)}>
                    I understand, continue
                  </Button>
                  <Button variant="ghost" onClick={() => setResetStep(0)}>
                    Keep everything
                  </Button>
                </div>
              </div>
            )}
            {resetStep === 2 && (
              <div className="import-preview danger-zone">
                <p>Last chance — really erase Verve on this device and start over?</p>
                <div className="row">
                  <Button variant="danger" onClick={resetAll}>Yes, erase everything</Button>
                  <Button variant="ghost" onClick={() => setResetStep(0)}>No, keep it</Button>
                </div>
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading title="About Verve" />
            <p className="hint" style={{ marginBottom: 0 }}>
              Verve — grow at your own pace 🌿 A personal planner that changes with
              your day. Your data is stored locally (format v2, key{" "}
              <code>cozy-planner-v1</code>, kept from the original Cozy Planner so
              nothing was ever lost in the redesign). Add Verve to your home screen
              from the browser menu to use it like an app.
            </p>
          </Card>
        </Reveal>
      </div>
    </>
  );
}
