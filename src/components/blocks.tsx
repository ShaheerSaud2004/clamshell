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
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-serif text-4xl leading-none text-cream sm:text-6xl">{props.title}</h2>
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
  return (
    <div className="glass flex gap-1 rounded-full p-1">
      {LEVELS.map((l) => (
        <span
          key={l.id}
          className={cx(
            "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm",
            l.id === level ? (l.id === "unhinged" ? "glass-wild" : "glass-amber") : "text-cream/45",
          )}
        >
          {l.label}
        </span>
      ))}
    </div>
  );
}

function Unfolding({ label }: { label: string }) {
  return (
    <div className="glass flex items-center gap-3 rounded-[1.75rem] p-6 text-cream/60">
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
      <p className="mt-6 max-w-3xl font-serif text-4xl leading-[1.05] text-cream sm:text-6xl">{props.line}</p>
      <p className="mt-6 text-xs uppercase tracking-[0.3em] text-amber/80">That&apos;s it. That&apos;s the answer.</p>
    </div>
  );
}

export function BriefBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <div className="mx-auto grid max-w-3xl gap-4">{renderNode(props.children)}</div>;
}

export function FullBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <div className="grid gap-4">{renderNode(props.children)}</div>;
}

export function UnhingedBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return (
    <WildContext.Provider value={true}>
      <motion.div className="grid gap-5" animate={{ rotate: [-0.6, 0.6, -0.6] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
        {renderNode(props.children)}
      </motion.div>
    </WildContext.Provider>
  );
}

/* ---------- pieces ---------- */

export function CardBlock({ props }: P<{ title: string; body: string; tag?: string }>) {
  const wild = useWild();
  return (
    <div className={cx("rounded-[1.75rem] p-7", wild ? "glass-wild -rotate-1" : "glass-cream")}>
      {props.tag ? <p className={cx("text-xs font-semibold uppercase tracking-[0.2em]", wild ? "text-white/70" : "text-ink/50")}>{props.tag}</p> : null}
      <p className="mt-1 font-serif text-4xl leading-[1.02] sm:text-5xl">{props.title}</p>
      <p className={cx("mt-3 text-lg leading-relaxed", wild ? "text-white/90" : "text-ink/75")}>{props.body}</p>
    </div>
  );
}

export function GridBlock({ props }: P<{ title: string; items: { title: string; body: string; tag?: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((i) => i && i.title);
  return (
    <div className="glass rounded-[1.75rem] p-6">
      <p className="text-lg font-medium text-cream/90">{props.title}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, k) => (
          <div key={k} className={cx("rounded-2xl p-4", wild ? "glass-wild" : "glass")} style={wild ? { rotate: `${k % 2 ? 1.5 : -1.5}deg` } : undefined}>
            {it.tag ? <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-amber">{it.tag}</p> : null}
            <p className="font-serif text-xl text-cream">{it.title}</p>
            <p className="mt-1 text-sm leading-snug text-cream/65">{it.body}</p>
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
    <div className={cx("rounded-[1.75rem] p-6", wild ? "glass rotate-1" : "glass")}>
      <p className="text-lg font-medium text-cream/90">{props.title}</p>
      <ol className="mt-4 grid gap-2">
        {items.map((s, k) => (
          <li key={k} className="flex gap-4 rounded-2xl px-2 py-1.5 text-cream/85">
            <span className={cx("num w-6 text-2xl leading-none", wild ? "text-fuchsia-300" : "text-amber")}>{k + 1}</span>
            <span className="leading-snug">{s}</span>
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
        <div key={k} className={cx("rounded-2xl px-4 py-3", wild ? "glass-wild" : "glass")}>
          <p className="text-xs uppercase tracking-[0.16em] text-cream/50">{s.label}</p>
          <p className="num mt-1 text-2xl text-cream sm:text-3xl">{s.value}</p>
        </div>
      ))}
    </div>
  );
}

export function NoteBlock({ props }: P<{ text: string }>) {
  return <p className="px-2 text-cream/55">{props.text}</p>;
}
