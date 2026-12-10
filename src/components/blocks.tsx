"use client";

import { type ComponentRenderProps } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { LEVELS, useLevel, useLidSlot, useWild, WildContext, type Level } from "@/lib/level";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type P<T> = ComponentRenderProps<T> & { statementId?: string; renderNode: (n: any) => React.ReactNode };

const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`icon ${className}`}>
    {name}
  </span>
);

const cx = (...p: (string | false | null | undefined)[]) => p.filter(Boolean).join(" ");
const WILD = ["bento-wild", "bento-wild-2", "bento-wild-3"];
const tilt = (k: number) => ({ rotate: `${[-2, 1.5, -1, 2.5][k % 4]}deg` });

/* ---------- the root: one answer, four zoom levels, the hinge picks ---------- */

export function ZoomBlock({ props, renderNode }: P<{ title: string } & Partial<Record<Level, unknown>>>) {
  const level = useLevel();
  const lid = useLidSlot();
  const node = props[level];
  const rendered = node ? renderNode(node) : null;
  const wild = level === "unhinged";
  return (
    <div className={cx("grid grid-cols-1 gap-3 md:grid-cols-4", wild && "is-wild")}>
      <div className={cx("bento rise flex flex-col justify-between gap-6 p-7 md:col-span-3", wild && "bento-wild")}>
        <h2 className="big text-4xl sm:text-6xl">{props.title}</h2>
        <Segments level={level} wild={wild} />
      </div>
      {lid}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={level}
          className="md:col-span-4"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {rendered ?? <Unfolding label={LEVELS.find((l) => l.id === level)!.label} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** A segmented control with a sliding pill. */
function Segments({ level, wild }: { level: Level; wild: boolean }) {
  return (
    <div className={cx("flex w-fit gap-1 rounded-full p-1", wild ? "bg-white/20" : "bg-[#f0f0f3]")}>
      {LEVELS.map((l) => {
        const on = l.id === level;
        return (
          <span key={l.id} className={cx("relative rounded-full px-3.5 py-1.5 text-[13px] font-semibold", on ? (wild ? "text-[#8b5cff]" : "text-white") : wild ? "text-white/80" : "text-muted")}>
            {on ? <motion.span layoutId="seg" className={cx("absolute inset-0 rounded-full", wild ? "bg-white" : "bg-ink")} transition={{ type: "spring", stiffness: 500, damping: 38 }} /> : null}
            <span className="relative">{l.label}</span>
          </span>
        );
      })}
    </div>
  );
}

function Unfolding({ label }: { label: string }) {
  return (
    <div className="bento flex items-center gap-3 p-6 text-muted">
      <Dots /> Writing the {label} version…
    </div>
  );
}

export function Dots() {
  return (
    <span className="flex gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-2 rounded-full bg-blue" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  );
}

/* ---------- the levels ---------- */

export function TldrBlock({ props }: P<{ line: string; emoji?: string }>) {
  return (
    <div className="bento bento-blue flex min-h-[44vh] flex-col justify-between p-8 sm:p-10">
      <span className="kicker flex items-center gap-1.5 !text-white/70"><Icon name="bolt" className="!text-[15px]" /> TL;DR</span>
      <div>
        {props.emoji ? (
          <motion.span initial={{ scale: 0.5, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} className="block text-7xl sm:text-8xl">
            {props.emoji}
          </motion.span>
        ) : null}
        <p className="big mt-5 max-w-4xl text-4xl sm:text-6xl">{props.line}</p>
      </div>
      <span className="text-sm text-white/70">That&apos;s it. That&apos;s the answer. Open the lid for more.</span>
    </div>
  );
}

const Tiles = ({ children, wild }: { children: React.ReactNode; wild?: boolean }) => (
  <div className={cx("stagger grid grid-flow-row-dense grid-cols-1 gap-3 md:grid-cols-4", wild && "is-wild")}>{children}</div>
);

export function BriefBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <Tiles>{renderNode(props.children)}</Tiles>;
}

export function FullBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return <Tiles>{renderNode(props.children)}</Tiles>;
}

export function UnhingedBlock({ props, renderNode }: P<{ children: unknown[] }>) {
  return (
    <WildContext.Provider value={true}>
      <Tiles wild>{renderNode(props.children)}</Tiles>
    </WildContext.Provider>
  );
}

/* ---------- pieces: each is one or more tiles ---------- */

export function CardBlock({ props }: P<{ title: string; body: string; tag?: string }>) {
  const wild = useWild();
  return (
    <motion.div
      className={cx("bento bento-hover flex flex-col justify-between gap-6 p-7 md:col-span-2 md:row-span-2", wild && "bento-wild")}
      animate={wild ? { rotate: [-1.5, 1.5, -1.5] } : undefined}
      transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
    >
      <span className={cx("kicker", wild && "!text-white/75")}>{props.tag || "The answer"}</span>
      <div>
        <p className="big text-3xl sm:text-4xl">{props.title}</p>
        <p className={cx("mt-3 text-[16px] leading-relaxed", wild ? "text-white/90" : "text-[#424245]")}>{props.body}</p>
      </div>
    </motion.div>
  );
}

export function StatsBlock({ props }: P<{ items: { label: string; value: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((s) => s && s.label).slice(0, 4);
  const style = ["", "bento-dark", "bento-blue", ""];
  return (
    <>
      {items.map((s, k) => (
        <div key={k} className={cx("bento bento-hover flex min-h-32 flex-col justify-between p-5", wild ? WILD[k % 3] : style[k % 4])} style={wild ? tilt(k) : undefined}>
          <span className={cx("kicker", (wild || style[k % 4]) && "!text-current opacity-70")}>{s.label}</span>
          <span className="big text-3xl">{s.value}</span>
        </div>
      ))}
    </>
  );
}

export function GridBlock({ props }: P<{ title: string; items: { title: string; body: string; tag?: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((i) => i && i.title);
  return (
    <>
      <p className="big px-2 pt-4 text-2xl md:col-span-4">{props.title}</p>
      {items.map((it, k) => (
        <div
          key={k}
          className={cx("bento bento-hover flex flex-col gap-2 p-5", items.length <= 2 ? "md:col-span-2" : k === 0 && items.length % 4 === 3 ? "md:col-span-2" : "", wild && WILD[k % 3])}
          style={wild ? tilt(k) : undefined}
        >
          {it.tag ? <span className={cx("kicker", wild && "!text-current opacity-70")}>{it.tag}</span> : null}
          <p className="text-lg font-bold leading-snug tracking-tight">{it.title}</p>
          <p className={cx("text-[14px] leading-snug", wild ? "opacity-85" : "text-muted")}>{it.body}</p>
        </div>
      ))}
    </>
  );
}

export function StepsBlock({ props }: P<{ title: string; items: string[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter(Boolean);
  return (
    <div className={cx("bento p-7 md:col-span-2", wild ? "bento-wild" : "")} style={wild ? tilt(1) : undefined}>
      <p className="big flex items-center gap-2 text-2xl"><Icon name="checklist" className="!text-[26px]" />{props.title}</p>
      <ol className="mt-4 grid gap-3">
        {items.map((s, k) => (
          <li key={k} className="flex items-start gap-3 text-[15px] leading-snug">
            <span className={cx("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", wild ? "bg-white text-[#8b5cff]" : "bg-ink text-white")}>{k + 1}</span>
            <span className={wild ? "text-white/95" : "text-[#424245]"}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function NoteBlock({ props }: P<{ text: string }>) {
  const wild = useWild();
  return (
    <div className={cx("bento flex flex-col justify-between gap-4 p-6 md:col-span-2", wild ? "bento-wild-2" : "bento-dark")} style={wild ? tilt(2) : undefined}>
      <span className={cx("kicker flex items-center gap-1.5", "!text-current opacity-60")}><Icon name="lightbulb" className="!text-[15px]" /> Good to know</span>
      <p className="text-lg font-semibold leading-snug">{props.text}</p>
    </div>
  );
}
