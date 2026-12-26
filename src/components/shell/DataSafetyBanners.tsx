"use client";

// DataSafetyBanners — corrupt-data / migration / save-failure notices.
// Shared by every shell (hub AppShell, mini-app shells like Gym) so data
// safety is visible no matter which experience the user is inside.
// Markup/classes unchanged from the original AppShell banners (G0).

import Link from "next/link";
import { usePlanner } from "@/components/planner/PlannerProvider";

export default function DataSafetyBanners() {
  const { loadStatus, saveFailed, downloadCorruptRaw, resetAll } = usePlanner();

  return (
    <>
      {loadStatus === "corrupt" && (
        <div className="banner banner-warn" role="alert">
          <span>
            Your saved data couldn't be read, so saving is paused and nothing
            has been overwritten. Download the original data, then import a
            backup or start fresh.
          </span>
          <span className="banner-actions">
            <button className="btn ghost" onClick={downloadCorruptRaw}>
              Download original data
            </button>
            <Link className="btn ghost" href="/settings">Import backup</Link>
            <button
              className="btn danger"
              onClick={() => {
                if (confirm("Erase the unreadable data and start fresh? Download it first if unsure."))
                  resetAll();
              }}
            >
              Start fresh
            </button>
          </span>
        </div>
      )}
      {loadStatus === "migrated" && (
        <div className="banner" role="status">
          <span>Welcome to Verve 🌿 Your planner data was upgraded safely — everything you had is still here.</span>
        </div>
      )}
      {saveFailed && loadStatus !== "corrupt" && (
        <div className="banner banner-warn" role="alert">
          <span>Saving failed — this browser may be out of storage or in private mode. Export a backup from Settings to keep your data safe.</span>
        </div>
      )}
    </>
  );
}
