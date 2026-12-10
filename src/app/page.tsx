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
        const color = l.id === "unhinged" ? "hsl(305 90% 62%)" : "var(--color-amber)";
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

/* ---------- the backdrop: colour that swings with the hinge ---------- */

function Backdrop({ angle, wild }: { angle: number | null; wild: boolean }) {
  const f = angle === null ? 0.5 : Math.max(0, Math.min(1, (angle - 60) / 90));
  const spring = { type: "spring", stiffness: 40, damping: 18 } as const;
  const glow = (c: string) => `radial-gradient(closest-side, ${c}, transparent)`;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black">
      {/* the orange light behind the glass; it swings as the lid opens */}
      <motion.div
        className="absolute left-[-20vw] top-[5vh] h-[55vh] w-[90vw] rounded-full blur-[60px]"
        style={{ background: glow("hsl(25 100% 52%)"), rotate: -18 }}
        animate={{ x: `${f * 40}vw`, y: `${(1 - f) * 25}vh`, opacity: 0.85 + f * 0.15 }}
        transition={spring}
      />
      <motion.div
        className="absolute right-[-25vw] top-[35vh] h-[50vh] w-[80vw] rounded-full blur-[70px]"
        style={{ background: glow("hsl(18 95% 45%)"), rotate: -12 }}
        animate={{ x: `${-f * 30}vw`, y: `${-f * 15}vh`, opacity: 0.7 + (1 - f) * 0.3 }}
        transition={spring}
      />
      <motion.div
        className="absolute left-[30vw] top-[55vh] h-[40vh] w-[50vw] rounded-full blur-[80px]"
        style={{ background: glow("hsl(32 100% 55%)") }}
        animate={{ x: ["0vw", "8vw", "0vw"], opacity: [0.55, 0.75, 0.55] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* unhinged: the light turns magenta and violet */}
      <motion.div className="absolute inset-0" animate={{ opacity: wild ? 1 : 0 }} transition={{ duration: 0.4 }}>
        <motion.div
          className="absolute left-[-10vw] top-[0vh] h-[60vh] w-[80vw] rounded-full blur-[60px]"
          style={{ background: glow("hsl(305 95% 55%)") }}
          animate={wild ? { x: ["0vw", "20vw", "0vw"], rotate: [0, 25, 0] } : {}}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute right-[-10vw] top-[30vh] h-[60vh] w-[70vw] rounded-full blur-[70px]"
          style={{ background: glow("hsl(265 90% 55%)") }}
          animate={wild ? { y: ["0vh", "-15vh", "0vh"] } : {}}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute bottom-[-10vh] left-[20vw] h-[40vh] w-[50vw] rounded-full blur-[80px]" style={{ background: glow("hsl(195 95% 50%)") }} />
      </motion.div>
      {/* black falloff toward the edges, as in the reference */}
      <div className="absolute inset-0 bg-[radial-gradient(130%_100%_at_50%_45%,transparent_50%,#000_100%)]" />
      <div className="flutes">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div className="grain" />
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
    status === "live" ? "Live hinge" : status === "keyboard" ? "Keyboard stand-in: ↑ ↓ and Enter" : status === "no-sensor" ? "No lid sensor: use ↑ ↓ and Enter" : status === "online" ? "Online demo: ↑ ↓ and Enter" : "Finding the hinge…";
  const levelInfo = LEVELS.find((l) => l.id === level)!;

  return (
    <div className="relative min-h-screen">
      <Backdrop angle={raw} wild={wild} />
      <header className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-5">
        <button onClick={home} className="font-serif text-3xl tracking-tight text-cream">
          Clam<span className="text-amber">shell</span>
        </button>
        <div className="flex-1" />
        <span className={`chip ${status === "live" ? "chip-live" : ""}`}>
          <span className="dot" /> {statusText}
        </span>
      </header>

      <main className={`mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[280px_minmax(0,1fr)] ${standIn ? "pb-36" : "pb-16"}`}>
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="glass rounded-[2rem] p-5">
            <Hinge angle={raw} level={phase === "answer" ? level : null} />
            <div className="mt-1 flex items-baseline justify-between">
              <p className="font-serif text-6xl leading-none text-cream tabular-nums">{raw ?? "—"}°</p>
              {phase === "answer" ? <p className={`text-sm font-semibold ${wild ? "text-fuchsia-300" : "text-amber"}`}>{levelInfo.label}</p> : null}
            </div>
            <ul className="mt-4 grid gap-1 text-sm">
              {[...LEVELS].reverse().map((l) => {
                const on = phase === "answer" && l.id === level;
                return (
                  <li key={l.id} className={`flex justify-between rounded-lg px-2 py-1 ${on ? (l.id === "unhinged" ? "glass-wild" : "glass-amber") : "text-cream/50"}`}>
                    <span className="font-semibold">{l.label}</span>
                    <span className="num text-xs opacity-80">{l.id === "tldr" ? `under ${l.to}°` : l.id === "unhinged" ? `${l.from}°+` : `${l.from}–${l.to}°`}</span>
                  </li>
                );
              })}
            </ul>
            {status === "online" ? (
              <p className="mt-3 text-sm text-cream/55">
                This online copy can&apos;t feel your lid. Tilt with ↑ ↓ (or the buttons), nod with Enter. The real thing runs on a MacBook:{" "}
                <a className="text-amber underline underline-offset-2" href="https://github.com/ShaheerSaud2004/clamshell" target="_blank" rel="noreferrer">
                  get it on GitHub
                </a>
                .
              </p>
            ) : (
              <p className="mt-3 text-sm text-cream/45">Your MacBook&apos;s lid, live. Close it for less, open it for more, push it all the way back to go unhinged.</p>
            )}
          </div>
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
                <p className="text-xs uppercase tracking-[0.25em] text-amber">Your lid is the zoom</p>
                <h1 className="mt-4 font-serif text-[2.6rem] leading-[0.98] text-cream sm:text-7xl">
                  Close it for the TL;DR.
                  <br />
                  <span className="text-amber">Open it for everything.</span>
                </h1>
                <p className="mt-5 max-w-xl text-lg text-cream/60">
                  Ask anything. The answer is built four ways in OpenUI, and the angle of your MacBook&apos;s lid picks which one you see. Push it all the way back to go
                  unhinged.
                </p>

                <div className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {PRESETS.map((p, k) => (
                    <motion.button
                      key={p.label}
                      onClick={() => void start(p.ask)}
                      animate={{ y: homeIndex === k ? -6 : 0 }}
                      className={`rounded-2xl px-3 py-6 text-center transition-colors ${homeIndex === k ? "glass-amber" : "glass text-cream/75"}`}
                    >
                      <span className="font-serif text-xl sm:text-2xl">{p.label}</span>
                    </motion.button>
                  ))}
                </div>
                <p className="mt-4 flex justify-between text-xs uppercase tracking-[0.18em] text-cream/40">
                  <span>← close</span>
                  <span className="text-amber/80">tilt to pick, nod to ask</span>
                  <span>open →</span>
                </p>

                <form
                  className="mt-10 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void start(draft);
                  }}
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="…or type your own question"
                    className="glass min-w-0 flex-1 rounded-full px-6 py-4 text-cream outline-none placeholder:text-cream/35 focus:border-amber/60"
                  />
                  <button className="glass-cream rounded-full px-7 font-semibold">Ask</button>
                </form>
              </motion.div>
            ) : (
              <motion.div key="answer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {error ? (
                  <div className="glass rounded-[1.75rem] p-6">
                    <p className="font-serif text-4xl text-cream">That didn&apos;t work</p>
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
          <div className="glass flex items-center gap-2 rounded-full bg-[#12110f]/70 p-2">
            <button onClick={() => nudge(-6)} className="glass rounded-full px-5 py-3 text-sm text-cream/85" aria-label="Close the lid a little">
              ← close
            </button>
            <button onClick={nod} className="glass-amber rounded-full px-7 py-3 text-sm font-medium" aria-label="Nod">
              Nod
            </button>
            <button onClick={() => nudge(6)} className="glass rounded-full px-5 py-3 text-sm text-cream/85" aria-label="Open the lid a little">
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
          <motion.span key={i} className="size-2 rounded-full bg-amber" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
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

