"use client";

import { useIsStreaming, type ComponentRenderProps } from "@openuidev/react-lang";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { band, fraction, tick, useLid } from "@/lib/lid";
import { useSession } from "@/lib/session";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type P<T> = ComponentRenderProps<T> & { statementId?: string; renderNode: (n: any) => React.ReactNode };

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");

/* ---------- shared control shell ---------- */

function useControl(id: string | undefined, label: string, valueOf: (angle: number) => string) {
  const { activeId, answers, register } = useSession();
  const { angle } = useLid();
  const key = id ?? label;
  const active = activeId === key;
  const done = answers[key];
  const latest = useRef<number | null>(angle);
  latest.current = angle;
  const fn = useRef(valueOf);
  fn.current = valueOf;
  useEffect(() => {
    register(key, { label, read: () => (latest.current === null ? null : fn.current(latest.current)) });
  }, [key, label, register]);
  return { active, done, angle };
}

function Shell({ label, active, done, children }: { label: string; active: boolean; done?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // Keep the question being answered on screen (phones stack it below the hinge drawing).
  useEffect(() => {
    if (!active || !box.current) return;
    const t = setTimeout(() => {
      const r = box.current?.getBoundingClientRect();
      if (r && (r.top < 0 || r.bottom > window.innerHeight - 110)) box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
    return () => clearTimeout(t);
  }, [active]);
  if (done)
    return (
      <motion.div layout className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
        <span className="glass-amber grid size-6 shrink-0 place-items-center rounded-full">
          <Check size={14} strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1 truncate text-cream/70">{label}</span>
        <span className="font-serif text-2xl text-cream">{done}</span>
      </motion.div>
    );
  return (
    <motion.div
      ref={box}
      layout
      animate={{ opacity: active ? 1 : 0.35, scale: active ? 1 : 0.985 }}
      className={cx("rounded-[1.75rem] p-6", active ? "glass-strong" : "glass")}
    >
      <p className="text-lg font-medium text-cream/90">{label}</p>
      {children}
      {active ? (
        <p className="mt-5 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-cream/40">
          <span>← close</span>
          <span className="text-amber/80">nod to confirm</span>
          <span>open →</span>
        </p>
      ) : null}
    </motion.div>
  );
}

/* ---------- Dial ---------- */

type DialProps = { label: string; min: number; max: number; step: number; unit?: string; lowLabel?: string; highLabel?: string };

function dialValue(props: DialProps, angle: number) {
  const step = props.step > 0 ? props.step : 1;
  const count = Math.max(1, Math.round((props.max - props.min) / step));
  const i = Math.round(fraction(angle) * count);
  return { i, count, value: +(props.min + i * step).toFixed(2) };
}

const fmt = (v: number, unit?: string) => (unit === "$" ? `$${v}` : unit ? `${v} ${unit}` : `${v}`);

export function DialBlock({ props, statementId }: P<DialProps>) {
  const ok = typeof props.min === "number" && typeof props.max === "number";
  const { active, done, angle } = useControl(statementId, props.label ?? "", (a) => (ok ? fmt(dialValue(props, a).value, props.unit) : ""));
  const v = ok && angle !== null ? dialValue(props, angle) : null;
  const shown = active ? v : null;
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (active && shown && prev.current !== null && prev.current !== shown.value) tick(0.8 + shown.i / Math.max(1, shown.count) * 0.6);
    prev.current = shown?.value ?? null;
  }, [active, shown?.value, shown?.i, shown?.count, shown]);

  return (
    <Shell label={props.label ?? ""} active={active} done={done}>
      <div className="mt-4 flex items-end justify-between gap-4">
        <motion.span key={shown?.value ?? "x"} initial={{ y: 6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="font-serif text-7xl leading-none text-cream tabular-nums">
          {shown ? fmt(shown.value, props.unit) : ok ? `${fmt(props.min, props.unit)}–${fmt(props.max, props.unit)}` : "…"}
        </motion.span>
      </div>
      <div className="relative mt-6 h-10">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10 shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)]" />
        {v
          ? Array.from({ length: v.count + 1 }, (_, i) => (
              <span
                key={i}
                className={cx("absolute top-1/2 h-3 w-px -translate-y-1/2", active && shown && i <= shown.i ? "bg-amber" : "bg-white/25")}
                style={{ left: `${(i / v.count) * 100}%` }}
              />
            ))
          : null}
        {active && shown ? (
          <motion.span
            className="glass-amber absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full"
            animate={{ left: `${(shown.i / shown.count) * 100}%` }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
          />
        ) : null}
      </div>
      <div className="flex justify-between text-sm text-cream/50">
        <span>{props.lowLabel}</span>
        <span>{props.highLabel}</span>
      </div>
    </Shell>
  );
}

/* ---------- Pick and YesNo share the band picker ---------- */

function Bands({ label, options, statementId, big }: { label: string; options: { label: string; hint?: string }[]; statementId?: string; big?: boolean }) {
  const current = useRef<number | null>(null);
  const pick = (a: number) => band(a, options.length, current.current);
  const { active, done, angle } = useControl(statementId, label, (a) => options[pick(a)]?.label ?? "");
  const i = active && angle !== null && options.length ? pick(angle) : null;
  useEffect(() => {
    if (i !== null && current.current !== null && current.current !== i) tick(0.9 + (i / Math.max(1, options.length - 1)) * 0.5);
    current.current = i;
  }, [i, options.length]);

  return (
    <Shell label={label} active={active} done={done}>
      <div className="mt-5 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, options.length)}, minmax(0, 1fr))` }}>
        {options.map((o, k) => (
          <motion.div
            key={k}
            animate={{ y: i === k ? -4 : 0 }}
            className={cx(
              "rounded-2xl px-3 text-center transition-colors",
              big ? "py-7" : "py-4",
              i === k ? "glass-amber" : "glass text-cream/75",
            )}
          >
            <p className={cx("font-serif leading-tight", big ? "text-4xl" : "text-2xl")}>{o.label}</p>
            {o.hint ? <p className={cx("mt-1 text-xs", i === k ? "text-ink/70" : "text-cream/40")}>{o.hint}</p> : null}
          </motion.div>
        ))}
      </div>
    </Shell>
  );
}

export function PickBlock({ props, statementId }: P<{ label: string; options: { label: string; hint?: string }[] }>) {
  const options = (props.options ?? []).filter((o) => o && o.label);
  return <Bands label={props.label ?? ""} options={options} statementId={statementId} />;
}

export function YesNoBlock({ props, statementId }: P<{ label: string; yes?: string; no?: string }>) {
  return <Bands big label={props.label ?? ""} options={[{ label: props.no || "No" }, { label: props.yes || "Yes" }]} statementId={statementId} />;
}

/* ---------- answer pieces ---------- */

export function CardBlock({ props }: P<{ title: string; body: string; tag?: string }>) {
  return (
    <div className="glass-cream rounded-[1.75rem] p-7">
      {props.tag ? <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink/50">{props.tag}</p> : null}
      <p className="mt-1 font-serif text-5xl leading-[1.02]">{props.title}</p>
      <p className="mt-3 text-lg leading-relaxed text-ink/75">{props.body}</p>
    </div>
  );
}

export function StepsBlock({ props }: P<{ title: string; items: string[] }>) {
  const { step, phase } = useSession();
  const items = (props.items ?? []).filter(Boolean);
  const streaming = useIsStreaming();
  const live = phase === "answer" && !streaming;
  return (
    <div className="glass rounded-[1.75rem] p-6">
      <div className="flex items-baseline justify-between">
        <p className="text-lg font-medium text-cream/90">{props.title}</p>
        {live ? <p className="text-sm text-cream/40">{Math.min(step + 1, items.length)} of {items.length} · nod for next</p> : null}
      </div>
      <ol className="mt-4 grid gap-2">
        {items.map((s, k) => {
          const now = live && k === step;
          const past = live && k < step;
          return (
            <motion.li
              key={k}
              animate={{ opacity: live && !now ? (past ? 0.35 : 0.5) : 1, x: now ? 6 : 0 }}
              className={cx("flex gap-4 rounded-2xl px-4 py-3", now ? "glass-amber" : "text-cream/85")}
            >
              <span className={cx("font-serif text-2xl leading-none tabular-nums", now ? "text-ink/60" : "text-amber")}>{past ? "✓" : k + 1}</span>
              <span className={cx("leading-snug", now && "text-lg font-medium")}>{s}</span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

export function StatsBlock({ props }: P<{ items: { label: string; value: string }[] }>) {
  const items = (props.items ?? []).filter((s) => s && s.label);
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}>
      {items.map((s, k) => (
        <div key={k} className="glass rounded-2xl px-4 py-3">
          <p className="text-xs uppercase tracking-[0.16em] text-cream/40">{s.label}</p>
          <p className="mt-1 font-serif text-3xl text-cream">{s.value}</p>
        </div>
      ))}
    </div>
  );
}

export function NoteBlock({ props }: P<{ text: string }>) {
  return <p className="px-2 text-cream/55">{props.text}</p>;
}

export function ScreenBlock({ props, renderNode }: P<{ title: string; intro: string; children: unknown[] }>) {
  return (
    <div className="grid gap-4">
      <div className="mb-2">
        <h2 className="font-serif text-5xl leading-none text-cream sm:text-6xl">{props.title}</h2>
        {props.intro ? <p className="mt-3 text-lg text-cream/60">{props.intro}</p> : null}
      </div>
      {renderNode(props.children)}
    </div>
  );
}
