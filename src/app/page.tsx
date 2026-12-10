"use client";

import "@/lib/no-devtools";
import { Renderer } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS, LevelContext, levelFor, type Level } from "@/lib/level";
import { band, boing, chime, LidProvider, tick, useLid } from "@/lib/lid";
import { library } from "@/lib/library";
import { Laptop } from "@/components/laptop";

const PRESETS = [
  { label: "Tokyo", ask: "Plan a week in Tokyo." },
  { label: "The internet", ask: "Explain how the internet works." },
  { label: "Saturday", ask: "Plan my Saturday." },
  { label: "A dog?", ask: "Should I get a dog?" },
  { label: "Sourdough", ask: "Teach me to make sourdough bread." },
];

const clean = (t: string) => t.replace(/^\s*```[\w-]*\s*\n?/, "").replace(/\n?```\s*$/, "").replace(/\n@@error[\s\S]*$/, "");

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

  const levelHint =
    phase === "home"
      ? "Tilt to pick · nod to ask"
      : level === "unhinged"
        ? "Bring it back up to calm it down"
        : level === "full"
          ? "Close for less · push back to go unhinged"
          : "Open for more";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(80%_60%_at_50%_30%,#1a1f27_0%,#0d1117_55%,#05070a_100%)]">
      <header className="relative z-30 border-b border-[var(--border-muted)] bg-[rgb(1_4_9/0.6)] backdrop-blur-md">
        <div className="flex items-center gap-3 px-6 py-3.5">
          <button onClick={home} className="flex items-center gap-2 text-cream">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M3 18h18" />
              <path d="M6 18 9 5.5h11" />
            </svg>
            <span className="text-base font-semibold">clamshell</span>
          </button>
          <span className="text-muted">/</span>
          <span className="truncate text-muted">{phase === "home" ? "ask" : request}</span>
          <div className="flex-1" />
          {status === "online" ? (
            <a className="hidden text-xs text-muted underline-offset-2 hover:underline sm:block" href="https://github.com/ShaheerSaud2004/clamshell" target="_blank" rel="noreferrer">
              The real thing reads a MacBook&apos;s lid · GitHub
            </a>
          ) : null}
          <span className={`chip whitespace-nowrap ${status === "live" ? "chip-live" : ""}`}>
            <span className="dot" /> {statusText}
          </span>
        </div>
      </header>

      {/* the live reading, off to the side */}
      <div className="pointer-events-none absolute left-6 top-20 z-20 hidden md:block">
        <p className="font-mono text-5xl font-semibold tracking-tight text-cream tabular-nums">{raw ?? "—"}°</p>
        <div className="mt-3 flex gap-1 border-b border-[var(--border-muted)]">
          {LEVELS.map((l) => {
            const on = phase === "answer" && l.id === level;
            return (
              <span key={l.id} className={`relative px-2.5 pb-2.5 pt-1.5 text-sm ${on ? "font-semibold text-cream" : "text-muted"}`}>
                {l.label}
                {on ? <motion.span layoutId="lvl" className={`absolute inset-x-1.5 -bottom-px h-0.5 rounded-full ${wild ? "bg-[#ab7df8]" : "bg-[#f78166]"}`} /> : null}
              </span>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">{levelHint}</p>
      </div>

      <main className={`relative ${standIn ? "pb-24 md:pb-0" : ""}`}>
        <div className="px-3 pt-3 md:hidden">
          <p className="flex items-baseline justify-between text-sm text-muted">
            <span className="font-mono text-2xl font-semibold text-cream">{raw ?? "—"}°</span>
            <span>{phase === "answer" ? levelInfo.label : "Tilt to pick · nod to ask"}</span>
          </p>
        </div>
        <Laptop angle={raw ?? 105} wild={wild}>
          {/* the screen: a GitHub-style window */}
          <div className="flex items-center gap-2 border-b border-[var(--border-muted)] bg-[#010409] px-4 pb-2 pt-6 text-xs text-[var(--muted)]">
            <b className="text-cream">clamshell</b>
            <span>/</span>
            <span className="truncate">{phase === "home" ? "new-question" : slug(request)}</span>
            <span className="ml-auto rounded-md border border-[var(--border)] bg-[#212830] px-2 py-0.5 font-mono text-[11px] text-cream">⎇ {phase === "home" ? "main" : level}</span>
          </div>
          <div className="lap-scroll">
            <AnimatePresence mode="popLayout">
              {phase === "home" ? (
                <motion.div key="home" className="px-8 py-7" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <h1 className="font-serif text-4xl font-semibold leading-[1.08] text-cream">
                    Close it for the TL;DR.
                    <br />
                    <span className="text-muted">Open it for everything.</span>
                  </h1>
                  <p className="mt-3 max-w-lg text-[15px] text-cream/60">Ask anything. The answer is written four ways in OpenUI, and this lid picks which one you see.</p>
                  <div className="mt-6 grid grid-cols-5 gap-2">
                    {PRESETS.map((p, k) => (
                      <motion.button
                        key={p.label}
                        onClick={() => void start(p.ask)}
                        animate={{ y: homeIndex === k ? -4 : 0 }}
                        className={`rounded-md px-2 py-4 text-center text-sm font-semibold ${homeIndex === k ? "glass-amber" : "btn"}`}
                      >
                        {p.label}
                      </motion.button>
                    ))}
                  </div>
                  <p className="mt-2 flex justify-between text-[11px] text-muted">
                    <span>← close</span>
                    <span className="text-amber">tilt to pick, nod to ask</span>
                    <span>open →</span>
                  </p>
                  <form
                    className="mt-6 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void start(draft);
                    }}
                  >
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="…or type your own question"
                      className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[#0d1117] px-3 py-2 text-sm text-cream outline-none placeholder:text-[var(--muted)] focus:border-amber focus:shadow-[0_0_0_3px_rgb(68_147_248/0.3)]"
                    />
                    <button className="btn-primary rounded-md px-4 text-sm">Ask</button>
                  </form>
                </motion.div>
              ) : (
                <motion.div key="answer" className="px-7 py-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {error ? (
                    <div className="rounded-md border border-[var(--border)] p-6">
                      <p className="text-2xl font-semibold text-cream">That didn&apos;t work</p>
                      <p className="mt-2 text-cream/60">{error}</p>
                      <p className="mt-4 text-sm text-amber/80">Nod to go back.</p>
                    </div>
                  ) : !program ? (
                    <Waiting text="Writing it four ways…" />
                  ) : (
                    <LevelContext.Provider value={level}>
                      <Renderer response={program} library={library} isStreaming={streaming} />
                      <p className="mt-6 text-center text-xs text-cream/40">{streaming ? "Still writing the other versions…" : "Nod for a new question"}</p>
                    </LevelContext.Provider>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Laptop>
      </main>

      {standIn ? (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[#151b23] p-2 shadow-2xl">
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

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "answer";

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

