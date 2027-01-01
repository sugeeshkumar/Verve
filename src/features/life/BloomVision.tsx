"use client";
// Vision board: emoji/text/image cards, local only.
import { useState } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";
import { uid } from "@/lib/store";

const COLOURS = ["#b388eb", "#f29bb8", "#8ec5ff", "#7ee2a8", "#f2c14e", "#e879c6"];
export default function BloomVision() {
  const { state, patch } = usePlanner();
  const [title, setTitle] = useState(""); const [emoji, setEmoji] = useState("✨");
  const [text, setText] = useState(""); const [color, setColor] = useState(COLOURS[0]);
  const [imageUrl, setImageUrl] = useState("");
  return (
    <div id="vision-board" className="bloom-anchor"><Card>
      <SectionHeading title="Vision board ✨" hint="Pin the life you're growing towards. Stays on this device." />
      <div className="vision-grid">
        {state.bloom.vision.map((v) => (
          <div key={v.id} className="vision-card" style={{ borderColor: v.color, boxShadow: `0 0 18px ${v.color}55` }}>
            {v.imageUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={v.imageUrl} alt={v.title} />
              : <div className="vision-emoji" aria-hidden="true">{v.emoji}</div>}
            <b>{v.title}</b>{v.text && <p>{v.text}</p>}
            <button className="iconbtn" aria-label={`Remove vision card ${v.title}`}
              onClick={() => patch((s) => { s.bloom.vision = s.bloom.vision.filter((x) => x.id !== v.id); return s; })}>✕</button>
          </div>
        ))}
        {state.bloom.vision.length === 0 && <p className="hint">No cards yet — add your first dream below. 🌸</p>}
      </div>
      <div className="addrow">
        <input value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Vision emoji" style={{ maxWidth: 64 }} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dream — solo trip, strong body…" aria-label="Vision title" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Why it matters" aria-label="Vision text" />
      </div>
      <div className="addrow">
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL (optional, local display only)" aria-label="Vision image URL" />
        {COLOURS.map((c) => (
          <button key={c} className={color === c ? "cal-swatch sel" : "cal-swatch"} style={{ background: c }}
            aria-label={`Vision colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} />
        ))}
        <Button onClick={() => { if (!title.trim()) return;
          patch((s) => { s.bloom.vision.push({ id: uid(), title: title.trim(), emoji: emoji || "✨",
            text: text.trim(), color, ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}) }); return s; });
          setTitle(""); setText(""); setImageUrl(""); }}>Pin card</Button>
      </div>
    </Card></div>
  );
}
