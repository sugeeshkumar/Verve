"use client";

// PlannerProvider — single source of truth for the whole app.
// Loads once from localStorage (migrating if needed), saves on every change.
// If saved data is corrupt, saving is PAUSED and the raw data is preserved
// until the user explicitly chooses what to do — never silently overwritten.

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import {
  clearAllData, emptyDay, load, plannerDate, save, themeForHour,
  validateAndMigrate,
  type DayEntry, type LoadResult, type PlannerState, type ThemeId,
} from "@/lib/store";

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
  patch: (fn: (s: PlannerState) => PlannerState) => void;
  patchDay: (dateKey: string, fn: (d: DayEntry) => void) => void;
  importData: (file: File) => Promise<{ ok: boolean; message: string }>;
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
