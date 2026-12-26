"use client";

// PlannerProvider — single source of truth for the whole app.
// Loads once from localStorage (migrating if needed), saves on every change.
// If saved data is corrupt, saving is PAUSED and the raw data is preserved
// until the user explicitly chooses what to do — never silently overwritten.

import { lightingForHour, type Lighting } from "@/lib/landscape";
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import {
  clearAllData, emptyDay, load, plannerDate, save, themeForHour,
  validateAndMigrate,
  type DayEntry, type LoadResult, type PlannerState, type ThemeId,
} from "@/lib/store";

export interface ImportPreview {
  ok: boolean;
  message: string;
  state?: PlannerState;
  migratedFrom?: 1 | 2;
  summary?: { days: number; journalEntries: number; habits: number; goals: number; books: number };
}

interface PlannerContextValue {
  state: PlannerState;
  ready: boolean;
  loadStatus: LoadResult["status"] | "loading";
  corruptRaw: string | null;
  saveFailed: boolean;
  todayKey: string;
  selectedDate: string;
  setSelectedDate: (key: string) => void;
  hour: number;
  previewHour: number | null;
  setPreviewHour: (h: number | null) => void;
  theme: ThemeId;
  lighting: Lighting;
  patch: (fn: (s: PlannerState) => PlannerState) => void;
  patchDay: (dateKey: string, fn: (d: DayEntry) => void) => void;
  importData: (file: File) => Promise<{ ok: boolean; message: string }>;
  previewImport: (file: File) => Promise<ImportPreview>;
  confirmImport: (preview: ImportPreview) => { ok: boolean; message: string };
  hasSafetyCopy: boolean;
  restoreSafetyCopy: () => { ok: boolean; message: string };
  exportData: () => void;
  resetAll: () => void;
  downloadCorruptRaw: () => void;
}

const Ctx = createContext<PlannerContextValue | null>(null);

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlanner must be used inside PlannerProvider");
  return ctx;
}

export default function PlannerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlannerState | null>(null);
  const [loadStatus, setLoadStatus] = useState<PlannerContextValue["loadStatus"]>("loading");
  const [corruptRaw, setCorruptRaw] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => plannerDate());
  const [previewHour, setPreviewHour] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const savingPaused = useRef(false);

  useEffect(() => {
    const result = load();
    savingPaused.current = result.status === "corrupt";
    if (result.status === "corrupt") setCorruptRaw(result.raw);
    setLoadStatus(result.status);
    setState(result.state);
  }, []);

  useEffect(() => {
    if (!state || savingPaused.current) return;
    setSaveFailed(!save(state));
  }, [state]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const patch = useCallback((fn: (s: PlannerState) => PlannerState) => {
    setState((s) => (s ? fn(structuredClone(s)) : s));
  }, []);

  const patchDay = useCallback(
    (dateKey: string, fn: (d: DayEntry) => void) => {
      patch((s) => {
        const d = s.days[dateKey] ?? emptyDay();
        fn(d);
        s.days[dateKey] = d;
        return s;
      });
    },
    [patch]
  );

  const todayKey = plannerDate(now);
  const hour = previewHour ?? now.getHours();

  // Midnight rollover while the app stays open: if the user was viewing
  // "today", follow the day forward — otherwise habit ticks after
  // midnight would land on yesterday. A deliberately chosen past date
  // is left alone.
  const prevTodayRef = useRef(todayKey);
  useEffect(() => {
    if (prevTodayRef.current !== todayKey) {
      setSelectedDate((sel) => (sel === prevTodayRef.current ? todayKey : sel));
      prevTodayRef.current = todayKey;
    }
  }, [todayKey]);

  const value = useMemo<PlannerContextValue | null>(() => {
    if (!state) return null;
    const theme: ThemeId =
      state.settings.themeMode === "fixed"
        ? state.settings.fixedTheme
        : themeForHour(hour);
    return {
      state,
      ready: true,
      loadStatus,
      corruptRaw,
      saveFailed,
      todayKey,
      selectedDate,
      setSelectedDate,
      hour,
      previewHour,
      setPreviewHour,
      theme,
      lighting: lightingForHour(hour),
      patch,
      patchDay,
      exportData: () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], {
          type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `verve-backup-${todayKey}.json`;
        a.click();
        try { localStorage.setItem("verve-last-export", todayKey); } catch { /* best-effort */ }
        URL.revokeObjectURL(a.href);
      },
      importData: async (file: File) => {
        try {
          const parsed: unknown = JSON.parse(await file.text());
          const result = validateAndMigrate(parsed);
          if (!result.ok)
            return { ok: false, message: `That file isn't a valid backup (${result.errors[0]})` };
          // Safety copy of current data before replacing it.
          try {
            localStorage.setItem(
              "cozy-planner-v1-pre-import-backup",
              JSON.stringify(state)
            );
          } catch { /* best-effort */ }
          savingPaused.current = false;
          setCorruptRaw(null);
          setLoadStatus("loaded");
          setState(result.state);
          return {
            ok: true,
            message:
              result.migratedFrom === 1
                ? "Backup restored and upgraded to the new format 🌿"
                : "Backup restored 🌿",
          };
        } catch {
          return { ok: false, message: "Could not read that file." };
        }
      },
      previewImport: async (file: File): Promise<ImportPreview> => {
        try {
          const parsed: unknown = JSON.parse(await file.text());
          const result = validateAndMigrate(parsed);
          if (!result.ok)
            return { ok: false, message: `That file isn't a valid backup (${result.errors[0]})` };
          const st = result.state;
          return {
            ok: true,
            message: "Ready to restore",
            state: st,
            migratedFrom: result.migratedFrom,
            summary: {
              days: Object.keys(st.days).length,
              journalEntries: Object.values(st.days).filter((d) => d.journal.trim()).length,
              habits: st.habits.length,
              goals: st.goals.length,
              books: st.books.length,
            },
          };
        } catch {
          return { ok: false, message: "Could not read that file." };
        }
      },
      confirmImport: (preview: ImportPreview) => {
        if (!preview.ok || !preview.state)
          return { ok: false, message: preview.message };
        try {
          localStorage.setItem("cozy-planner-v1-pre-import-backup", JSON.stringify(state));
        } catch { /* best-effort */ }
        savingPaused.current = false;
        setCorruptRaw(null);
        setLoadStatus("loaded");
        setState(preview.state);
        return {
          ok: true,
          message:
            preview.migratedFrom === 1
              ? "Backup restored and upgraded to the new format 🌿 (your previous data is kept as a safety copy below)"
              : "Backup restored 🌿 (your previous data is kept as a safety copy below)",
        };
      },
      hasSafetyCopy: (() => {
        try { return Boolean(localStorage.getItem("cozy-planner-v1-pre-import-backup")); }
        catch { return false; }
      })(),
      restoreSafetyCopy: () => {
        try {
          const raw = localStorage.getItem("cozy-planner-v1-pre-import-backup");
          if (!raw) return { ok: false, message: "No safety copy found." };
          const result = validateAndMigrate(JSON.parse(raw) as unknown);
          if (!result.ok) return { ok: false, message: "The safety copy could not be read." };
          // Swap: current becomes the new safety copy, so this is reversible.
          localStorage.setItem("cozy-planner-v1-pre-import-backup", JSON.stringify(state));
          savingPaused.current = false;
          setCorruptRaw(null);
          setState(result.state);
          return { ok: true, message: "Safety copy restored 🌿 (what you had is now the safety copy)" };
        } catch {
          return { ok: false, message: "Could not restore the safety copy." };
        }
      },
      resetAll: () => {
        clearAllData();
        location.reload();
      },
      downloadCorruptRaw: () => {
        if (!corruptRaw) return;
        const blob = new Blob([corruptRaw], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "verve-unreadable-data-backup.json";
        a.click();
        URL.revokeObjectURL(a.href);
      },
    };
  }, [state, loadStatus, corruptRaw, saveFailed, todayKey, selectedDate, hour, previewHour, patch, patchDay]);

  if (!value) {
    return (
      <div className="boot" role="status" aria-label="Loading Verve">
        <span className="boot-leaf">🌱</span>
        <span>Verve</span>
      </div>
    );
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
