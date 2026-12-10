"use client";

import "@/lib/no-devtools";
import { Renderer } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { band, LidProvider, RANGE, tick, useLid } from "@/lib/lid";
import { library } from "@/lib/library";
import { SessionContext, type ControlMeta } from "@/lib/session";

const PRESETS = [
  { label: "Dinner", ask: "What should I have for dinner tonight?" },
  { label: "Weekend", ask: "Plan my Saturday." },
  { label: "Workout", ask: "Give me a workout for right now." },
  { label: "Reply", ask: "Help me reply to a friend who cancelled plans on me last minute." },
  { label: "Wind down", ask: "Help me wind down before bed." },
];

type Phase = "home" | "asking" | "answering" | "thinking" | "answer";

const clean = (t: string) => t.replace(/^\s*```[\w-]*\s*\n?/, "").replace(/\n?```\s*$/, "").replace(/\n@@error[\s\S]*$/, "");

/** Statement ids of the root's children, in order, that are lid controls or steps. */
function parse(program: string) {
  const root = /^root\s*=\s*Screen\(.*\[([\w\s,]*)\]\s*\)\s*$/m.exec(program);
  const ids = root ? root[1].split(",").map((s) => s.trim()).filter(Boolean) : [];
  const kind = (id: string) => new RegExp(`^${id}\\s*=\\s*(\\w+)\\(`, "m").exec(program)?.[1];
  const controls = ids.filter((id) => ["Dial", "Pick", "YesNo"].includes(kind(id) ?? ""));
  const stepsId = ids.find((id) => kind(id) === "Steps");
  let steps = 0;
  if (stepsId) {
    const line = new RegExp(`^${stepsId}\\s*=\\s*Steps\\((.*)$`, "m").exec(program)?.[1] ?? "";
    steps = (line.match(/"(?:[^"\\]|\\.)*"/g)?.length ?? 1) - 1;
  }
  return { controls, steps };
}

/* ---------- the hinge, drawn ---------- */

function Hinge({ angle, size = 220 }: { angle: number | null; size?: number }) {
  const a = ((angle ?? 110) * Math.PI) / 180;
  const hx = size * 0.62;
  const hy = size * 0.78;
  const len = size * 0.52;
  const lid = { x: hx - Math.cos(a) * len, y: hy - Math.sin(a) * len };
  const arc = (deg: number) => ({ x: hx - Math.cos((deg * Math.PI) / 180) * len * 0.72, y: hy - Math.sin((deg * Math.PI) / 180) * len * 0.72 });
  const lo = arc(RANGE.lo);
  const hi = arc(RANGE.hi);
  return (
    <svg width={size} height={size * 0.9} viewBox={`0 0 ${size} ${size * 0.9}`} aria-hidden>
      <path d={`M ${lo.x} ${lo.y} A ${len * 0.72} ${len * 0.72} 0 0 1 ${hi.x} ${hi.y}`} fill="none" stroke="var(--color-amber)" strokeOpacity=".35" strokeWidth="10" strokeLinecap="round" />
      <line x1={hx - len} y1={hy} x2={hx + 6} y2={hy} stroke="var(--color-cream)" strokeWidth="9" strokeLinecap="round" />
      <motion.line
        x1={hx}
        y1={hy}
        animate={{ x2: lid.x, y2: lid.y }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        stroke="var(--color-amber)"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx={hx} cy={hy} r="6" fill="var(--color-ink)" stroke="var(--color-cream)" strokeWidth="3" />
    </svg>
  );
}

/* ---------- the backdrop: colour that swings with the hinge ---------- */

function Backdrop({ angle }: { angle: number | null }) {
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

function App() {
  const { angle, raw, status, onNod, nudge, nod } = useLid();
  const standIn = status === "online" || status === "no-sensor";
  const [phase, setPhase] = useState<Phase>("home");
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState("");
  const [program, setProgram] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const metas = useRef(new Map<string, ControlMeta>());
  const presetIndex = useRef<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  const { controls, steps } = useMemo(() => parse(program), [program]);
  const activeId = phase === "answering" ? (controls.find((id) => !(id in answers)) ?? null) : null;

  const stream = useCallback(async (ask: string, given?: { label: string; value: string }[]) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setProgram("");
    setError(null);
    setStreaming(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        signal: ac.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ request: ask, answers: given }),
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
      const final = clean(text);
      const parsed = parse(final);
      setStep(0);
      setPhase(given || !parsed.controls.length ? "answer" : "answering");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setStreaming(false);
    }
  }, []);

  const start = useCallback(
    (ask: string) => {
      if (!ask.trim()) return;
      setRequest(ask);
      setAnswers({});
      metas.current.clear();
      setPhase("asking");
      void stream(ask);
    },
    [stream],
  );

  const home = useCallback(() => {
    abort.current?.abort();
    setPhase("home");
    setProgram("");
    setError(null);
  }, []);

  // Everything the lid does on a nod, by phase.
  const latest = useRef({ phase, activeId, controls, answers, angle, request, step, steps });
  latest.current = { phase, activeId, controls, answers, angle, request, step, steps };
  useEffect(
    () =>
      onNod(() => {
        const s = latest.current;
        if (s.phase === "home") {
          const i = presetIndex.current;
          if (i !== null) start(PRESETS[i].ask);
        } else if (s.phase === "answering" && s.activeId) {
          const value = metas.current.get(s.activeId)?.read();
          if (!value) return;
          const next = { ...s.answers, [s.activeId]: value };
          setAnswers(next);
          if (s.controls.every((id) => id in next)) {
            setPhase("thinking");
            const given = s.controls.map((id) => ({ label: metas.current.get(id)?.label ?? id, value: next[id] }));
            setTimeout(() => void stream(s.request, given), 450);
          }
        } else if (s.phase === "answer") {
          if (s.step < s.steps - 1) setStep(s.step + 1);
          else home();
        } else if (error) home();
      }),
    [onNod, start, stream, home, error],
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

  const register = useCallback((id: string, meta: ControlMeta) => metas.current.set(id, meta), []);
  const session = useMemo(
    () => ({ activeId, answers, register, step, phase: phase === "home" ? "asking" : phase }) as const,
    [activeId, answers, register, step, phase],
  );

  const statusText =
    status === "live" ? "Live hinge" : status === "keyboard" ? "Keyboard stand-in: ↑ ↓ and Enter" : status === "no-sensor" ? "No lid sensor: use ↑ ↓ and Enter" : status === "online" ? "Online demo: ↑ ↓ and Enter" : "Finding the hinge…";

  return (
    <div className="relative min-h-screen">
      <Backdrop angle={raw} />
      <header className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-5">
        <button onClick={home} className="font-serif text-3xl tracking-tight text-cream">
          Clam<span className="italic text-amber">shell</span>
        </button>
        <div className="flex-1" />
        <span className={`chip ${status === "live" ? "chip-live" : ""}`}>
          <span className="dot" /> {statusText}
        </span>
      </header>

      <main className={`mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[280px_minmax(0,1fr)] ${standIn ? "pb-36" : "pb-16"}`}>
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="glass rounded-[2rem] p-5">
            <Hinge angle={raw} />
            <p className="mt-1 font-serif text-6xl leading-none text-cream tabular-nums">{raw ?? "—"}°</p>
            {status === "online" ? (
              <p className="mt-2 text-sm text-cream/55">
                This online copy can&apos;t feel your lid. Tilt with ↑ ↓ (or the buttons), nod with Enter. The real thing runs on a MacBook:{" "}
                <a className="text-amber underline underline-offset-2" href="https://github.com/ShaheerSaud2004/clamshell" target="_blank" rel="noreferrer">
                  get it on GitHub
                </a>
                .
              </p>
            ) : (
              <p className="mt-2 text-sm text-cream/45">Your MacBook&apos;s lid, live. Tilt slowly to aim, dip and return to nod.</p>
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
                <p className="text-xs uppercase tracking-[0.25em] text-amber">No keyboard. No mouse.</p>
                <h1 className="mt-4 font-serif text-[2.6rem] leading-[0.98] text-cream sm:text-7xl">
                  Ask anything.
                  <br />
                  <span className="italic text-amber">Answer with your lid.</span>
                </h1>
                <p className="mt-5 max-w-xl text-lg text-cream/60">
                  The model builds an interface for your question, and every control on it is driven by the hinge of your laptop.
                </p>

                <div className="mt-10 grid gap-2" style={{ gridTemplateColumns: `repeat(${PRESETS.length}, minmax(0, 1fr))` }}>
                  {PRESETS.map((p, k) => (
                    <motion.button
                      key={p.label}
                      onClick={() => start(p.ask)}
                      animate={{ y: homeIndex === k ? -6 : 0 }}
                      className={`rounded-2xl px-3 py-6 text-center transition-colors ${homeIndex === k ? "glass-amber" : "glass text-cream/75"}`}
                    >
                      <span className="font-serif text-2xl">{p.label}</span>
                    </motion.button>
                  ))}
                </div>
                <p className="mt-4 flex justify-between text-xs uppercase tracking-[0.18em] text-cream/40">
                  <span>← close</span>
                  <span className="text-amber/80">nod to ask</span>
                  <span>open →</span>
                </p>

                <form
                  className="mt-10 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    start(draft);
                  }}
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="…or type your own question once"
                    className="glass min-w-0 flex-1 rounded-full px-6 py-4 text-cream outline-none placeholder:text-cream/35 focus:border-amber/60"
                  />
                  <button className="glass-cream rounded-full px-7 font-semibold">Ask</button>
                </form>
              </motion.div>
            ) : (
              <motion.div key="session" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {error ? (
                  <div className="glass rounded-[1.75rem] p-6">
                    <p className="font-serif text-4xl text-cream">That didn&apos;t work</p>
                    <p className="mt-2 text-cream/60">{error}</p>
                    <p className="mt-4 text-sm text-amber/80">Nod to go back.</p>
                  </div>
                ) : !program ? (
                  <Waiting text={phase === "thinking" ? "Thinking it through…" : "Building your interface…"} />
                ) : (
                  <SessionContext.Provider value={session}>
                    <div className={phase === "thinking" ? "opacity-40 transition-opacity" : ""}>
                      <Renderer response={program} library={library} isStreaming={streaming} />
                    </div>
                    {phase === "thinking" ? <Waiting text="Thinking it through…" /> : null}
                    {phase === "answer" && !streaming ? (
                      <p className="mt-6 text-center text-sm text-cream/40">{step < steps - 1 ? "Nod for the next step" : "Nod to ask something else"}</p>
                    ) : null}
                  </SessionContext.Provider>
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

