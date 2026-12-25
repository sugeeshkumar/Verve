"use client";

// Small reusable UI primitives for the Verve design system.
// Styling lives in globals.css design tokens; these only compose structure.

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export function Card({
  children, className = "", as: _as,
}: { children: ReactNode; className?: string; as?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

export function SectionHeading({
  title, hint, action,
}: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {hint && <p className="hint">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeading({ eyebrow, title, sub }: {
  eyebrow: string; title: string; sub?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.header
      className="page-heading"
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
    >
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {sub && <p className="page-sub">{sub}</p>}
      <LeafDivider />
    </motion.header>
  );
}

export function LeafDivider() {
  return (
    <div className="leaf-divider" aria-hidden="true">
      <span className="leaf-line" />
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none">
        <path d="M13 15 C13 8 8 4 1 3 C2 10 7 14 13 15Z" fill="var(--accent)" opacity=".65" />
        <path d="M13 15 C13 8 18 4 25 3 C24 10 19 14 13 15Z" fill="var(--accent)" />
        <path d="M13 15 V6" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="leaf-line" />
    </div>
  );
}

export function Button({
  variant = "primary", className = "", ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
}) {
  return (
    <button
      className={`btn ${variant === "primary" ? "" : variant} ${className}`}
      {...props}
    />
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="pill">{children}</span>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const reduce = useReducedMotion();
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <motion.div
        initial={reduce ? false : { width: 0 }}
        whileInView={{ width: `${pct}%` }}
        viewport={{ once: true }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: reduce ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

/** Fade/rise into view on scroll; respects reduced-motion. */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.55, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export const MOODS = ["😞", "😐", "🙂", "😊", "🤩"];
export const fmtDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long",
  });
};
export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
