"use client";

// Route error boundary. Stale-chunk errors after a deploy (tab open
// across a merge) auto-reload ONCE to pick up fresh chunks; anything
// else shows a calm recovery screen. Data lives in localStorage and
// is never touched here.
import { useEffect } from "react";

const CHUNK_RE = /ChunkLoadError|Loading chunk|dynamically imported module|Importing a module script failed/i;
const GUARD_KEY = "verve-chunk-reload-at";

export default function Error({
  error, reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isChunk = CHUNK_RE.test(error?.message ?? "") || CHUNK_RE.test(error?.name ?? "");

  useEffect(() => {
    if (!isChunk) return;
    try {
      const last = Number(sessionStorage.getItem(GUARD_KEY) ?? 0);
      if (Date.now() - last < 60_000) return; // already tried — don't loop
      sessionStorage.setItem(GUARD_KEY, String(Date.now()));
      window.location.reload();
    } catch { /* storage unavailable — manual reload below */ }
  }, [isChunk]);

  return (
    <main style={{
      minHeight: "100dvh", display: "grid", placeContent: "center",
      gap: 14, padding: 24, textAlign: "center",
      fontFamily: "var(--sans, system-ui)", color: "var(--ink, #2c2a24)",
      background: "var(--bg, #f5f1e8)",
    }}>
      <div style={{ fontSize: 44 }} aria-hidden="true">🌿</div>
      <h1 style={{ margin: 0, fontSize: 26 }}>
        {isChunk ? "Verve just updated" : "This page hit a snag"}
      </h1>
      <p style={{ margin: 0, opacity: 0.75, maxWidth: 420 }}>
        {isChunk
          ? "A newer version was deployed while this tab was open. Reloading picks it up — your data is safe in this browser."
          : "Something went wrong loading this page. Your data is safe in this browser — try again, or head back home."}
      </p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <button
          onClick={() => window.location.reload()}
          style={{
            border: 0, borderRadius: 999, padding: "12px 22px", cursor: "pointer",
            fontWeight: 700, background: "var(--accent, #5b7a4e)", color: "#fff",
          }}
        >
          Reload Verve
        </button>
        <button
          onClick={() => reset()}
          style={{
            border: "1px solid rgba(0,0,0,.18)", borderRadius: 999,
            padding: "12px 22px", cursor: "pointer", fontWeight: 700,
            background: "transparent", color: "inherit",
          }}
        >
          Try again
        </button>
        <a
          href="/"
          style={{
            border: "1px solid rgba(0,0,0,.18)", borderRadius: 999,
            padding: "12px 22px", fontWeight: 700, color: "inherit",
            textDecoration: "none",
          }}
        >
          Go home
        </a>
      </div>
    </main>
  );
}
