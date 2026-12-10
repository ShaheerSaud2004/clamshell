"use client";

import "@/lib/no-devtools";
import { Renderer } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS, LevelContext, levelFor, type Level } from "@/lib/level";
import { band, boing, chime, LidProvider, tick, useLid } from "@/lib/lid";
import { library } from "@/lib/library";

const PRESETS = [
  { label: "Tokyo", ask: "Plan a week in Tokyo." },
  { label: "The internet", ask: "Explain how the internet works." },
  { label: "Saturday", ask: "Plan my Saturday." },
  { label: "A dog?", ask: "Should I get a dog?" },
  { label: "Sourdough", ask: "Teach me to make sourdough bread." },
];

const clean = (t: string) => t.replace(/^\s*```[\w-]*\s*\n?/, "").replace(/\n?```\s*$/, "").replace(/\n@@error[\s\S]*$/, "");

/* ---------- the hinge, drawn, with the four levels marked on its arc ---------- */

function Hinge({ angle, level, size = 240 }: { angle: number | null; level: Level | null; size?: number }) {
  const a = ((angle ?? 110) * Math.PI) / 180;
  const hx = size * 0.6;
  const hy = size * 0.74;
  const len = size * 0.46;
  const r = len * 0.78;
  const lid = { x: Math.round((hx - Math.cos(a) * len) * 100) / 100, y: Math.round((hy - Math.sin(a) * len) * 100) / 100 };
  const round = (n: number) => Math.round(n * 100) / 100;
  const at = (deg: number, rad: number) => ({ x: round(hx - Math.cos((deg * Math.PI) / 180) * rad), y: round(hy - Math.sin((deg * Math.PI) / 180) * rad) });
  return (
    <svg width="100%" viewBox={`0 0 ${size} ${size * 0.8}`} aria-hidden>
      {LEVELS.map((l) => {
        const from = Math.max(l.from, 8) + 1.5;
        const to = Math.min(l.to, 160) - 1.5;
        const p = at(from, r);
        const q = at(to, r);
        const on = l.id === level;
        const color = l.id === "unhinged" ? "#ab7df8" : "var(--color-amber)";
        return (
          <g key={l.id}>
            <path d={`M ${p.x} ${p.y} A ${r} ${r} 0 0 1 ${q.x} ${q.y}`} fill="none" stroke={color} strokeOpacity={on ? 1 : 0.25} strokeWidth={on ? 9 : 6} strokeLinecap="round" />
          </g>
        );
      })}
      <line x1={hx - len} y1={hy} x2={hx + 8} y2={hy} stroke="var(--color-cream)" strokeWidth="8" strokeLinecap="round" />
      <motion.line x1={hx} y1={hy} animate={{ x2: lid.x, y2: lid.y }} transition={{ type: "spring", stiffness: 400, damping: 30 }} stroke="var(--color-cream)" strokeWidth="6" strokeLinecap="round" />
      <circle cx={hx} cy={hy} r="5.5" fill="#000" stroke="var(--color-cream)" strokeWidth="3" />
    </svg>
  );
}

/* ---------- the backdrop: flat canvas, a purple wash when unhinged ---------- */

/** A star field, placed on the client so server and browser markup agree. */
function Stars() {
  const [stars, setStars] = useState<{ x: number; y: number; r: number; d: number; t: number }[]>([]);
  useEffect(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    setStars(Array.from({ length: 140 }, () => ({ x: rnd() * 100, y: rnd() * 100, r: 0.5 + rnd() * 1.3, d: rnd() * 6, t: 3 + rnd() * 5 })));
  }, []);
  return (
    <div className="absolute inset-0">
      {stars.map((st, k) => (
        <span
          key={k}
          className="star"
          style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.r * 2, height: st.r * 2, animationDelay: `${st.d}s`, animationDuration: `${st.t}s` }}
        />
      ))}
    </div>
  );
}

function Backdrop({ angle, wild }: { angle: number | null; wild: boolean }) {
  // 0 when the lid is nearly shut, 1 when it's wide open
  const f = angle === null ? 0.6 : Math.max(0, Math.min(1, (angle - 40) / 100));
  const spring = { type: "spring", stiffness: 60, damping: 20 } as const;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[radial-gradient(120%_80%_at_50%_0%,#0f1b33_0%,#0d1117_55%,#010409_100%)]">
      <Stars />
      {/* drifting light along the top, like a launch page */}
      <div className={`aurora aurora-a ${wild ? "aurora-wild" : ""}`} />
      <div className={`aurora aurora-b ${wild ? "aurora-wild" : ""}`} />
      <div className="dots" />
      {/* the horizon: a planet's edge that rises as the lid opens */}
      <motion.div className={`horizon ${wild ? "horizon-wild" : ""}`} animate={{ y: `${(1 - f) * 26}vh` }} transition={spring} />
    </div>
  );
}

/* ---------- app ---------- */

type Phase = "home" | "answer";

function App() {
  const { angle, raw, status, onNod, nudge, nod } = useLid();
  const standIn = status === "online" || status === "no-sensor";
  const [phase, setPhase] = useState<Phase>("home");
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState("");
  const [program, setProgram] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const presetIndex = useRef<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Which version of the answer the hinge is showing.
  const [level, setLevel] = useState<Level>("full");
  useEffect(() => {
    if (angle === null) return;
    setLevel((prev) => {
      const next = levelFor(angle, prev);
      if (next !== prev && phase === "answer") {
        if (next === "unhinged") boing();
        else tick(0.8 + LEVELS.findIndex((l) => l.id === next) * 0.18);
      }
      return next;
    });
  }, [angle, phase]);

  const start = useCallback(async (ask: string) => {
    if (!ask.trim()) return;
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setRequest(ask);
    setPhase("answer");
    setProgram("");
    setError(null);
    setStreaming(true);
    chime();
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        signal: ac.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ request: ask }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.message ?? "Something went wrong.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setProgram(clean(text));
      }
      const err = /\n@@error (.*)$/.exec(text)?.[1];
      if (err) throw new Error(err);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setStreaming(false);
    }
  }, []);

  const home = useCallback(() => {
    abort.current?.abort();
    setPhase("home");
    setProgram("");
    setError(null);
  }, []);

  // A nod asks the highlighted question on the home screen, and goes back home from an answer.
  const latest = useRef({ phase, streaming });
  latest.current = { phase, streaming };
  useEffect(
    () =>
      onNod(() => {
        const s = latest.current;
        if (s.phase === "home") {
          const i = presetIndex.current;
          if (i !== null) void start(PRESETS[i].ask);
        } else if (!s.streaming) home();
      }),
    [onNod, start, home],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && home();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [home]);

  // Home screen: the presets are bands along the hinge.
  const homeIndex = angle !== null ? band(angle, PRESETS.length, presetIndex.current) : null;
  useEffect(() => {
    if (phase !== "home") return;
    if (homeIndex !== null && presetIndex.current !== null && presetIndex.current !== homeIndex) tick(0.9 + homeIndex * 0.12);
    presetIndex.current = homeIndex;
  }, [homeIndex, phase]);

  const wild = phase === "answer" && level === "unhinged";
  const statusText =
    status === "live" ? "Live hinge" : status === "keyboard" ? "Keyboard: ↑ ↓ Enter" : status === "no-sensor" ? "No sensor: ↑ ↓ Enter" : status === "online" ? "Online demo" : "Finding the hinge…";
  const levelInfo = LEVELS.find((l) => l.id === level)!;

  return (
    <div className="relative min-h-screen">
      <Backdrop angle={raw} wild={wild} />
      <header className="sticky top-0 z-30 mb-8 border-b border-[var(--border-muted)] bg-[rgb(1_4_9/0.7)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-3.5">
          <button onClick={home} className="flex items-center gap-2 text-cream">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M3 18h18" />
              <path d="M6 18 9 5.5h11" />
            </svg>
            <span className="text-base font-semibold">clamshell</span>
          </button>
          <span className="text-muted">/</span>
          <span className="text-muted">{phase === "home" ? "ask" : "answer"}</span>
          <div className="flex-1" />
          <span className={`chip whitespace-nowrap ${status === "live" ? "chip-live" : ""}`}>
            <span className="dot" /> {statusText}
          </span>
        </div>
      </header>

      <main className={`mx-auto grid max-w-6xl gap-8 px-6 lg:grid-cols-[280px_minmax(0,1fr)] ${standIn ? "pb-36" : "pb-16"}`}>
        <aside className="rise lg:sticky lg:top-20 lg:self-start">
          <div className="glass flex items-center gap-4 rounded-md p-3 lg:block lg:p-4">
            <div className="w-32 shrink-0 lg:w-full">
              <Hinge angle={raw} level={phase === "answer" ? level : null} />
            </div>
            <div className="flex flex-1 items-baseline justify-between gap-2 lg:mt-1">
              <p className="font-serif text-4xl leading-none text-cream tabular-nums lg:text-5xl">{raw ?? "—"}°</p>
              {phase === "answer" ? <p className={`text-sm font-semibold ${wild ? "text-[#d2a8ff]" : "text-amber"}`}>{levelInfo.label}</p> : null}
            </div>
            <ul className="mt-4 hidden gap-1 text-sm lg:grid">
              {[...LEVELS].reverse().map((l) => {
                const on = phase === "answer" && l.id === level;
                return (
                  <li key={l.id} className={`flex justify-between rounded-md px-2 py-1 ${on ? (l.id === "unhinged" ? "glass-wild" : "glass-amber") : "text-cream/50"}`}>
                    <span className="font-semibold">{l.label}</span>
                    <span className="num text-xs opacity-80">{l.id === "tldr" ? `under ${l.to}°` : l.id === "unhinged" ? `${l.from}°+` : `${l.from}–${l.to}°`}</span>
                  </li>
                );
              })}
            </ul>
            {status === "online" ? (
              <p className="mt-3 hidden text-sm text-cream/55 lg:block">
                This online copy can&apos;t feel your lid. Tilt with ↑ ↓ (or the buttons), nod with Enter. The real thing runs on a MacBook:{" "}
                <a className="text-amber underline underline-offset-2" href="https://github.com/ShaheerSaud2004/clamshell" target="_blank" rel="noreferrer">
                  get it on GitHub
                </a>
                .
              </p>
            ) : (
              <p className="mt-3 hidden text-sm text-cream/45 lg:block">Your MacBook&apos;s lid, live. Close it for less, open it for more, push it all the way back to go unhinged.</p>
            )}
          </div>
          {status === "online" ? (
            <p className="mt-3 px-1 text-xs text-muted lg:hidden">
              Online demo: tilt with the buttons below. The real thing reads a MacBook&apos;s lid ·{" "}
              <a className="text-amber underline" href="https://github.com/ShaheerSaud2004/clamshell" target="_blank" rel="noreferrer">
                GitHub
              </a>
            </p>
          ) : null}
          {phase !== "home" ? (
            <p className="mt-4 px-1 text-sm text-cream/40">
              You asked: <span className="text-cream/70">{request}</span>
            </p>
          ) : null}
        </aside>

        <section className="min-w-0">
          <AnimatePresence mode="popLayout">
            {phase === "home" ? (
              <motion.div key="home" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="chip rise w-fit"><span className="dot !bg-[#ab7df8]" /> Your lid is the zoom</p>
                <h1 className="rise mt-4 font-serif text-[2.6rem] leading-[1.04] sm:text-6xl" style={{ animationDelay: "80ms" }}>
                  <span className="hero-text">Close it for the TL;DR.</span>
                  <br />
                  <span className="hero-accent">Open it for everything.</span>
                </h1>
                <p className="rise mt-5 max-w-xl text-lg text-cream/60" style={{ animationDelay: "160ms" }}>
                  Ask anything. The answer is built four ways in OpenUI, and the angle of your MacBook&apos;s lid picks which one you see. Push it all the way back to go
                  unhinged.
                </p>

                <div className="stagger mt-10 grid grid-cols-2 gap-2 sm:grid-cols-5" style={{ ["--base" as string]: "240ms" }}>
                  {PRESETS.map((p, k) => (
                    <motion.button
                      key={p.label}
                      onClick={() => void start(p.ask)}
                      animate={{ y: homeIndex === k ? -6 : 0 }}
                      className={`rounded-md px-3 py-5 text-center transition-colors ${homeIndex === k ? "glass-amber" : "btn"}`}
                    >
                      <span className="text-[15px] font-semibold">{p.label}</span>
                    </motion.button>
                  ))}
                </div>
                <p className="rise mt-3 flex justify-between text-xs text-muted" style={{ animationDelay: "520ms" }}>
                  <span>← close</span>
                  <span className="text-amber">tilt to pick, nod to ask</span>
                  <span>open →</span>
                </p>

                <form
                  className="rise mt-10 flex gap-2"
                  style={{ animationDelay: "600ms" }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void start(draft);
                  }}
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="…or type your own question"
                    className="glass min-w-0 flex-1 rounded-md px-3 py-2.5 text-[15px] text-cream outline-none placeholder:text-[var(--muted)] focus:border-amber focus:shadow-[0_0_0_3px_rgb(68_147_248/0.3)]"
                  />
                  <button className="btn-primary rounded-md px-5">Ask</button>
                </form>
              </motion.div>
            ) : (
              <motion.div key="answer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {error ? (
                  <div className="glass rounded-md p-6">
                    <p className="font-serif text-2xl text-cream">That didn&apos;t work</p>
                    <p className="mt-2 text-cream/60">{error}</p>
                    <p className="mt-4 text-sm text-amber/80">Nod to go back.</p>
                  </div>
                ) : !program ? (
                  <Waiting text="Writing it four ways…" />
                ) : (
                  <LevelContext.Provider value={level}>
                    <Renderer response={program} library={library} isStreaming={streaming} />
                    <p className="mt-8 text-center text-sm text-cream/40">
                      {streaming
                        ? "Still writing the other versions…"
                        : level === "unhinged"
                          ? "Bring the lid back up to normal to calm it down · nod for a new question"
                          : level === "full"
                            ? "Close the lid for less · push it all the way back to go unhinged · nod for a new question"
                            : "Open the lid for more · nod for a new question"}
                    </p>
                  </LevelContext.Provider>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {standIn ? (
        <div className="fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
          <div className="glass flex items-center gap-2 rounded-md bg-[var(--canvas-subtle)] p-2 shadow-2xl">
            <button onClick={() => nudge(-6)} className="btn rounded-md px-4 py-2 text-sm" aria-label="Close the lid a little">
              ← close
            </button>
            <button onClick={nod} className="btn-primary rounded-md px-6 py-2 text-sm" aria-label="Nod">
              Nod
            </button>
            <button onClick={() => nudge(6)} className="btn rounded-md px-4 py-2 text-sm" aria-label="Open the lid a little">
              open →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <div className="mt-6 flex items-center gap-3 text-cream/60">
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="size-2 rounded-md bg-amber" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </span>
      {text}
    </div>
  );
}

export default function Page() {
  return (
    <LidProvider>
      <App />
    </LidProvider>
  );
}

