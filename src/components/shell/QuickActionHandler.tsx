"use client";

// Applies ?quick=... deep links from the iPhone home-screen widget,
// then cleans the URL and shows a small confirmation toast.

import { useEffect, useRef, useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { parseQuickAction, quickActionLabel } from "@/lib/quickAction";

export default function QuickActionHandler() {
  const { state, patchDay, todayKey } = usePlanner();
  const [toast, setToast] = useState<string | null>(null);
  const applied = useRef(false);

  useEffect(() => {
    if (applied.current) return;
    const params = new URLSearchParams(window.location.search);
    const action = parseQuickAction(params.get("quick"));
    if (!action) return;
    applied.current = true;

    if (action.type === "water") {
      patchDay(todayKey, (d) => { d.water = Math.max(0, d.water + action.delta); });
    } else if (action.type === "mood") {
      patchDay(todayKey, (d) => { d.mood = action.value; });
    } else if (action.type === "energy") {
      patchDay(todayKey, (d) => { d.energy = action.value; });
    } else if (action.type === "habit") {
      const day = state.days[todayKey];
      const next = state.habits.find((h) => !day?.doneHabits.includes(h.id));
      if (next) {
        patchDay(todayKey, (d) => {
          d.doneHabits = [...d.doneHabits, next.id];
          d.habitXp = { ...(d.habitXp ?? {}), [next.id]: next.xp };
        });
      }
    }

    params.delete("quick");
    const qs = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    setToast(quickActionLabel(action));
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
    // Run once on mount with the loaded state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!toast) return null;
  return <div className="quick-toast" role="status">{toast}</div>;
}
