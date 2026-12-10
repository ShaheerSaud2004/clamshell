"use client";

import { type ComponentRenderProps } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { LEVELS, useLevel, useWild, WildContext, type Level } from "@/lib/level";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type P<T> = ComponentRenderProps<T> & { statementId?: string; renderNode: (n: any) => React.ReactNode };

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");

/* ---------- the root: one answer, four zoom levels, the hinge picks ---------- */

const ORDER: Level[] = ["tldr", "brief", "full", "unhinged"];

export function ZoomBlock({ props, renderNode }: P<{ title: string } & Partial<Record<Level, unknown>>>) {
  const level = useLevel();
  const node = props[level];
  const rendered = node ? renderNode(node) : null;
  const depth = ORDER.indexOf(level);
  return (
    <div>
      <h2 className="hero-text rise font-serif text-3xl leading-tight sm:text-5xl">{props.title}</h2>
      <div className="mb-6 mt-4">
        <LevelMeter level={level} />
      </div>
      <div style={{ perspective: 1400 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={level}
            initial={{ opacity: 0, rotateX: 14, y: 18, scale: 0.97, filter: "blur(10px)" }}
            animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, rotateX: -14, y: -12, scale: 0.97, filter: "blur(10px)" }}
            transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ transformOrigin: "50% 100%" }}
            data-depth={depth}
          >
            {rendered ?? <Unfolding label={LEVELS[depth].label} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function LevelMeter({ level }: { level: Level }) {
  // Like a repository's tab bar: the lid's level is underlined.
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-[var(--border-muted)]">
      {LEVELS.map((l) => {
        const on = l.id === level;
        return (
          <span key={l.id} className="relative shrink-0 px-1 pb-2 pt-1 text-sm">
            <span className={cx("rounded-md px-2.5 py-1.5", on ? "font-semibold text-cream" : "text-muted")}>{l.label}</span>
            {on ? (
              <motion.span
                layoutId="level-underline"
                className="absolute inset-x-1 -bottom-px h-0.5 rounded-md"
                style={{ background: l.id === "unhinged" ? "#ab7df8" : "#f78166" }}
              />
            ) : null}
          </span>
        );
      })}
    </nav>
  );
}

function Unfolding({ label }: { label: string }) {
  return (
    <div className="glass flex items-center gap-3 rounded-md p-5 text-muted">
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="size-2 rounded-full bg-amber" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </span>
      Writing the {label} version…
    </div>
  );
}

/* ---------- the levels ---------- */

export function TldrBlock({ props }: P<{ line: string; emoji?: string }>) {
  return (
    <div className="flex min-h-[46vh] flex-col items-center justify-center px-2 text-center">
      {props.emoji ? (
        <motion.span initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} className="text-7xl sm:text-8xl">
          {props.emoji}
        </motion.span>
      ) : null}
      <p className="hero-text mt-6 max-w-3xl font-serif text-3xl leading-tight sm:text-5xl">{props.line}</p>
      <p className="mt-5 text-sm text-muted">That&apos;s it. That&apos;s the answer.</p>
    </div>
  );
}

export function BriefBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <div className="stagger mx-auto grid max-w-3xl gap-4">{renderNode(props.children)}</div>;
}

export function FullBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <div className="stagger grid gap-4">{renderNode(props.children)}</div>;
}

export function UnhingedBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return (
    <WildContext.Provider value={true}>
      <motion.div className="stagger grid gap-5" animate={{ rotate: [-0.6, 0.6, -0.6] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
        {renderNode(props.children)}
      </motion.div>
    </WildContext.Provider>
  );
}

/* ---------- pieces ---------- */

export function CardBlock({ props }: P<{ title: string; body: string; tag?: string }>) {
  const wild = useWild();
  return (
    <div className={cx("glow-box rounded-md", wild ? "glass-wild -rotate-1" : "glass")}>
      <div className={cx("flex items-center gap-2 border-b px-4 py-2.5", wild ? "border-[#ab7df8]/40" : "border-[var(--border)] bg-[var(--canvas-subtle)]")}>
        <span className={cx("size-2 rounded-full", wild ? "bg-[#ab7df8]" : "bg-[#3fb950]")} />
        <span className={cx("rounded-[2em] border px-2 text-xs font-medium", wild ? "border-[#ab7df8]/60" : "border-[var(--border)] text-muted")}>{props.tag || "Answer"}</span>
      </div>
      <div className="px-5 py-5">
        <p className={cx("font-serif text-2xl leading-snug sm:text-3xl", wild ? "text-[#e2c5ff]" : "text-cream")}>{props.title}</p>
        <p className={cx("mt-2 text-base leading-relaxed", wild ? "text-[#d2a8ff]" : "text-[#c9d1d9]")}>{props.body}</p>
      </div>
    </div>
  );
}

export function GridBlock({ props }: P<{ title: string; items: { title: string; body: string; tag?: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((i) => i && i.title);
  return (
    <div>
      <p className="mb-2 text-base font-semibold text-cream">{props.title}</p>
      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, k) => (
          <div key={k} className={cx("tile rounded-md p-4", wild ? "glass-wild" : "glass")} style={wild ? { rotate: `${k % 2 ? 1.5 : -1.5}deg` } : undefined}>
            <p className={cx("text-sm font-semibold", wild ? "text-[#e2c5ff]" : "text-amber")}>{it.title}</p>
            <p className="mt-1 text-[13px] leading-snug text-muted">{it.body}</p>
            {it.tag ? <span className="mt-3 inline-block rounded-[2em] border border-[var(--border)] px-2 text-xs text-muted">{it.tag}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StepsBlock({ props }: P<{ title: string; items: string[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter(Boolean);
  return (
    <div className={cx("overflow-hidden rounded-md", wild ? "glass-wild rotate-1" : "glass")}>
      <p className={cx("border-b px-4 py-2.5 text-sm font-semibold", wild ? "border-[#ab7df8]/40" : "border-[var(--border)] bg-[var(--canvas-subtle)] text-cream")}>{props.title}</p>
      <ol>
        {items.map((s, k) => (
          <li key={k} className={cx("flex items-start gap-3 px-4 py-2.5 text-[15px]", k > 0 && (wild ? "border-t border-[#ab7df8]/25" : "border-t border-[var(--border-muted)]"))}>
            <span className={cx("num mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-[11px]", wild ? "border-[#ab7df8]/60" : "border-[var(--border)] text-muted")}>{k + 1}</span>
            <span className={cx("leading-snug", wild ? "text-[#e2c5ff]" : "text-[#c9d1d9]")}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StatsBlock({ props }: P<{ items: { label: string; value: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((s) => s && s.label);
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}>
      {items.map((s, k) => (
        <div key={k} className={cx("rounded-md px-4 py-3", wild ? "glass-wild" : "glass")}>
          <p className="text-xs text-muted">{s.label}</p>
          <p className={cx("mt-0.5 text-xl font-semibold", wild ? "text-[#e2c5ff]" : "text-cream")}>{s.value}</p>
        </div>
      ))}
    </div>
  );
}

export function NoteBlock({ props }: P<{ text: string }>) {
  return (
    <p className="rounded-md border border-[rgb(68_147_248/0.4)] bg-[rgb(56_139_253/0.1)] px-4 py-3 text-[15px] text-[#c9d1d9]">
      <span className="font-semibold text-amber">Note</span> · {props.text}
    </p>
  );
}
