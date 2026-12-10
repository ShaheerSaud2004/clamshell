"use client";

import { type ComponentRenderProps } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { safeIcon } from "@/lib/icons";
import { LEVELS, useLevel, useLidSlot, useWild, WildContext, type Level } from "@/lib/level";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type P<T> = ComponentRenderProps<T> & { statementId?: string; renderNode: (n: any) => React.ReactNode };

const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`icon ${className}`}>
    {name}
  </span>
);

function IconBadge({ name, tone, size = "md" }: { name: string; tone: "blue" | "soft" | "glass"; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-12 rounded-2xl" : "size-10 rounded-xl";
  const color = tone === "blue" ? "bg-gradient-to-br from-[#2997ff] to-[#6e5bff] text-white" : tone === "soft" ? "bg-[#eef4ff] text-blue" : "bg-white/20 text-white";
  return (
    <span className={`grid shrink-0 place-items-center ${box} ${color}`}>
      <Icon name={name} className={`fill-icon ${size === "lg" ? "!text-[26px]" : "!text-[22px]"}`} />
    </span>
  );
}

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

export function TldrBlock({ props }: P<{ line: string; icon?: string }>) {
  return (
    <div className="bento bento-blue flex min-h-[44vh] flex-col justify-between p-8 sm:p-10">
      <span className="kicker flex items-center gap-1.5 !text-white/70"><Icon name="bolt" className="!text-[15px]" /> TL;DR</span>
      <div>
        <motion.span initial={{ scale: 0.5, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} className="grid size-24 place-items-center rounded-[28px] bg-white/15 sm:size-28">
          <Icon name={safeIcon(props.icon, "bolt")} className="fill-icon !text-[64px] sm:!text-[76px]" />
        </motion.span>
        <p className="big mt-5 max-w-4xl text-4xl sm:text-6xl">{props.line}</p>
      </div>
      <span className="text-sm text-white/70">That&apos;s it. That&apos;s the answer. Open the lid for more.</span>
    </div>
  );
}

const Tiles = ({ children, wild }: { children: React.ReactNode; wild?: boolean }) => (
  <div className={cx("stagger flex flex-wrap items-stretch gap-3", wild && "is-wild")}>{children}</div>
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

export function CardBlock({ props }: P<{ title: string; body: string; tag?: string; icon?: string }>) {
  const wild = useWild();
  return (
    <motion.div
      className={cx("bento bento-hover flex min-w-0 grow-[2] basis-[420px] flex-col gap-5 p-7", wild && "bento-wild")}
      animate={wild ? { rotate: [-1.5, 1.5, -1.5] } : undefined}
      transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cx("kicker", wild && "!text-white/75")}>{props.tag || "The answer"}</span>
        <IconBadge name={safeIcon(props.icon, "auto_awesome")} tone={wild ? "glass" : "blue"} size="lg" />
      </div>
      <div>
        <p className="big text-[28px] sm:text-[34px]">{props.title}</p>
        <p className={cx("mt-3 max-w-prose text-[16px] leading-relaxed", wild ? "text-white/90" : "text-[#424245]")}>{props.body}</p>
      </div>
    </motion.div>
  );
}

export function StatsBlock({ props }: P<{ items: { label: string; value: string; icon?: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((s) => s && s.label).slice(0, 4);
  const style = ["", "bento-dark", "bento-blue", ""];
  return (
    <div className="flex basis-full flex-wrap gap-3">
      {items.map((s, k) => (
        <div key={k} className={cx("bento bento-hover flex min-w-0 grow basis-[170px] flex-col gap-4 p-5", wild ? WILD[k % 3] : style[k % 4])} style={wild ? tilt(k) : undefined}>
          <div className="flex items-start justify-between gap-2">
            <span className={cx("kicker", (wild || style[k % 4]) && "!text-current opacity-70")}>{s.label}</span>
            <Icon name={safeIcon(s.icon, "insights")} className={cx("fill-icon !text-[22px]", wild || style[k % 4] ? "opacity-80" : "text-blue")} />
          </div>
          <span className="big text-[26px] leading-tight">{s.value}</span>
        </div>
      ))}
    </div>
  );
}

export function GridBlock({ props }: P<{ title: string; items: { title: string; body: string; tag?: string; icon?: string }[] }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter((i) => i && i.title);
  return (
    <div className="flex basis-full flex-col gap-3">
      <p className="big px-2 pt-4 text-[22px]">{props.title}</p>
      <div className="flex flex-wrap gap-3">
      {items.map((it, k) => (
        <div
          key={k}
          className={cx("bento bento-hover flex min-w-0 grow basis-[220px] flex-col gap-2 p-5", wild && WILD[k % 3])}
          style={wild ? tilt(k) : undefined}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <IconBadge name={safeIcon(it.icon, "star")} tone={wild ? "glass" : "soft"} />
            {it.tag ? <span className={cx("kicker", wild && "!text-current opacity-70")}>{it.tag}</span> : null}
          </div>
          <p className="text-lg font-bold leading-snug tracking-tight">{it.title}</p>
          <p className={cx("text-[14px] leading-snug", wild ? "opacity-85" : "text-muted")}>{it.body}</p>
        </div>
      ))}
      </div>
    </div>
  );
}

export function StepsBlock({ props }: P<{ title: string; items: string[]; icon?: string }>) {
  const wild = useWild();
  const items = (props.items ?? []).filter(Boolean);
  return (
    <div className={cx("bento min-w-0 grow-[2] basis-[420px] p-7", wild ? "bento-wild" : "")} style={wild ? tilt(1) : undefined}>
      <p className="big flex items-center gap-2 text-[22px]"><Icon name={safeIcon(props.icon, "checklist")} className="fill-icon !text-[26px]" />{props.title}</p>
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

export function NoteBlock({ props }: P<{ text: string; icon?: string }>) {
  const wild = useWild();
  return (
    <div className={cx("bento flex min-w-0 grow basis-[300px] flex-col gap-3 p-6", wild ? "bento-wild-2" : "bento-dark")} style={wild ? tilt(2) : undefined}>
      <span className={cx("kicker flex items-center gap-1.5", "!text-current opacity-60")}><Icon name={safeIcon(props.icon, "lightbulb")} className="fill-icon !text-[16px]" /> Good to know</span>
      <p className="text-lg font-semibold leading-snug">{props.text}</p>
    </div>
  );
}
