"use client";

import "@/lib/no-devtools";
import { Renderer } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS, LevelContext, levelFor, LidSlot, type Level } from "@/lib/level";
import { band, boing, chime, LidProvider, tick, useLid, type HelperState } from "@/lib/lid";
import { library } from "@/lib/library";
import { Dots } from "@/components/blocks";

const PRESETS = [
  { label: "Tokyo", icon: "temple_buddhist", ask: "Plan a week in Tokyo." },
  { label: "The internet", icon: "language", ask: "Explain how the internet works." },
  { label: "Saturday", icon: "wb_sunny", ask: "Plan my Saturday." },
  { label: "A dog?", icon: "pets", ask: "Should I get a dog?" },
  { label: "Sourdough", icon: "bakery_dining", ask: "Teach me to make sourdough bread." },
];

/** A Google Material Symbol. */
const Icon = ({ name, fill, className = "" }: { name: string; fill?: boolean; className?: string }) => (
  <span aria-hidden className={`icon ${fill ? "fill" : ""} ${className}`}>
    {name}
  </span>
);

/** The hinge, drawn: a base, a lid at the live angle, and the four levels on an arc. */
function Hinge({ angle, level }: { angle: number | null; level: Level | null }) {
  const W = 200, hx = 120, hy = 110, len = 84, r = 66;
  const pt = (deg: number, rad: number) => ({ x: Math.round((hx - Math.cos((deg * Math.PI) / 180) * rad) * 10) / 10, y: Math.round((hy - Math.sin((deg * Math.PI) / 180) * rad) * 10) / 10 });
  const lid = pt(angle ?? 105, len);
  return (
    <svg viewBox={`0 0 ${W} 130`} className="w-full max-w-[200px] self-center md:max-w-none" aria-hidden>
      {LEVELS.map((l) => {
        const p = pt(Math.max(l.from, 6) + 2, r);
        const q = pt(Math.min(l.to, 160) - 2, r);
        const on = l.id === level;
        return <path key={l.id} d={`M ${p.x} ${p.y} A ${r} ${r} 0 0 1 ${q.x} ${q.y}`} fill="none" stroke={l.id === "unhinged" ? "#ff5ca8" : "#2997ff"} strokeOpacity={on ? 1 : 0.28} strokeWidth={on ? 8 : 5} strokeLinecap="round" />;
      })}
      <line x1={hx - len - 4} y1={hy} x2={hx + 10} y2={hy} stroke="#f5f5f7" strokeWidth="7" strokeLinecap="round" />
      <motion.line x1={hx} y1={hy} animate={{ x2: lid.x, y2: lid.y }} transition={{ type: "spring", stiffness: 380, damping: 30 }} stroke="#f5f5f7" strokeWidth="5" strokeLinecap="round" />
      <circle cx={hx} cy={hy} r="5" fill="#111113" stroke="#f5f5f7" strokeWidth="3" />
    </svg>
  );
}

const clean = (t: string) => t.replace(/^\s*```[\w-]*\s*\n?/, "").replace(/\n?```\s*$/, "").replace(/\n@@error[\s\S]*$/, "");

/* ---------- app ---------- */

type Phase = "home" | "answer";

function App() {
  const { angle, raw, status, onNod, nudge, nod, helper, findHelper, stopHelper } = useLid();
  const [setup, setSetup] = useState(false);
  const standIn = status === "online" || status === "no-sensor";
  const [phase, setPhase] = useState<Phase>("home");
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState("");
  const [about, setAbout] = useState(false);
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAbout(false);
      home();
    };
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
    status === "live" ? (helper === "on" ? "Your MacBook" : "Live hinge") : status === "keyboard" ? "Keyboard: ↑ ↓ Enter" : status === "no-sensor" ? "No sensor: ↑ ↓ Enter" : status === "online" ? "Online demo" : "Finding the hinge…";
  const levelInfo = LEVELS.find((l) => l.id === level)!;

  const lidTile = (
    <div className="bento bento-dark rise flex h-full flex-col justify-between gap-3 p-5" style={{ animationDelay: "60ms" }}>
      <div className="flex items-center justify-between">
        <span className="kicker flex items-center gap-1.5"><Icon name="laptop_mac" className="!text-[15px]" /> Your lid</span>
        {status === "online" ? (
          <button onClick={() => setSetup(true)} className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20">
            Use your real lid <Icon name="arrow_forward" className="!text-[14px]" />
          </button>
        ) : (
          <span className={`flex items-center gap-1.5 text-[11px] font-semibold ${status === "live" ? "text-[#30d158]" : "text-muted"}`}>
            <span className={`size-1.5 rounded-full ${status === "live" ? "bg-[#30d158]" : "bg-muted"}`} />
            {statusText}
          </span>
        )}
      </div>
      <Hinge angle={raw} level={phase === "answer" ? level : null} />
      <div className="flex items-end justify-between">
        <span className="big text-5xl tabular-nums">{raw ?? "—"}°</span>
        {phase === "answer" ? <span className={`text-sm font-bold ${wild ? "text-[#ff5ca8]" : "text-[#2997ff]"}`}>{levelInfo.label}</span> : null}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 pb-2 pt-5 sm:px-6">
        <button onClick={home} className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-[10px] bg-ink text-white">
            <Icon name="laptop_mac" className="!text-[19px]" />
          </span>
          <span className="text-[17px] font-bold tracking-tight">clamshell</span>
        </button>
        <div className="flex-1" />
        {status === "online" || helper !== "off" ? (
          <button
            onClick={() => setSetup(true)}
            className={`hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-sm sm:flex ${helper === "on" ? "bg-white text-[#248a3d]" : "bg-blue text-white hover:brightness-110"}`}
          >
            {helper === "on" ? (
              <><span className="size-2 rounded-full bg-[#30d158]" /> Your lid is connected</>
            ) : (
              <><Icon name="laptop_mac" className="!text-[18px]" /> Use your MacBook&apos;s lid</>
            )}
          </button>
        ) : null}
        <button onClick={() => setAbout(true)} className="flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-sm hover:bg-[#f0f0f3]">
          <Icon name="info" className="!text-[18px]" /> About
        </button>
        {phase === "answer" ? (
          <button onClick={home} className="pill-btn flex items-center gap-1 py-1.5 pl-3 pr-4 text-sm">
            <Icon name="add" className="!text-[18px]" /> New question
          </button>
        ) : null}
      </header>

      <main className={`mx-auto max-w-6xl px-4 py-3 sm:px-6 ${standIn ? "pb-28" : "pb-12"}`}>
        {phase === "home" ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="bento rise col-span-2 flex flex-col justify-between gap-8 p-7 sm:p-9 md:row-span-2">
              <span className="kicker flex items-center gap-1.5"><Icon name="zoom_in" className="!text-[15px]" /> Your lid is the zoom</span>
              <h1 className="big text-5xl sm:text-7xl">
                Close it for the TL;DR.
                <br />
                <span className="text-muted">Open it for everything.</span>
              </h1>
              <p className="max-w-md text-[16px] text-[#424245]">Ask anything. The answer is written four ways in OpenUI, and the angle of your MacBook&apos;s lid picks which one you see.</p>
            </div>
            <div className="col-span-2 md:col-span-1 md:row-span-2">{lidTile}</div>
            <div className="bento bento-blue rise col-span-2 flex flex-col justify-between gap-4 p-6 md:col-span-1 md:row-span-2" style={{ animationDelay: "120ms" }}>
              <span className="kicker flex items-center gap-1.5 !text-white/70"><Icon name="layers" className="!text-[15px]" /> Four ways</span>
              <ul className="grid gap-2.5">
                {[...LEVELS].reverse().map((l) => (
                  <li key={l.id} className="flex items-baseline justify-between">
                    <span className="text-lg font-bold">{l.label}</span>
                    <span className="font-mono text-xs text-white/70">{l.id === "tldr" ? `<${l.to}°` : l.id === "unhinged" ? `${l.from}°+` : `${l.from}–${l.to}°`}</span>
                  </li>
                ))}
              </ul>
              <span className="text-xs text-white/75">Push it all the way back to go unhinged.</span>
            </div>

            <div className="stagger col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-5 md:col-span-4">
              {PRESETS.map((p, k) => (
                <motion.button
                  key={p.label}
                  onClick={() => void start(p.ask)}
                  animate={{ y: homeIndex === k ? -6 : 0 }}
                  className={`bento bento-hover flex flex-col items-start gap-6 p-5 text-left ${homeIndex === k ? "!bg-ink text-white" : ""}`}
                >
                  <Icon name={p.icon} fill className="!text-[34px]" />
                  <span className="text-base font-bold">{p.label}</span>
                </motion.button>
              ))}
            </div>

            <form
              className="bento rise col-span-2 flex items-center gap-2 p-2 md:col-span-4"
              style={{ animationDelay: "300ms" }}
              onSubmit={(e) => {
                e.preventDefault();
                void start(draft);
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="…or ask your own question"
                className="min-w-0 flex-1 bg-transparent px-4 py-3 text-[16px] outline-none placeholder:text-muted"
              />
              <span className="hidden items-center gap-1 text-xs text-muted sm:flex"><Icon name="swap_vert" className="!text-[16px]" /> tilt to pick · nod to ask</span>
              <button className="pill-btn flex items-center gap-1 py-3 pl-4 pr-5 text-sm"><Icon name="arrow_upward" className="!text-[18px]" /> Ask</button>
            </form>
          </div>
        ) : (
          <LidSlot.Provider value={lidTile}>
            {error ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div className="bento p-7 md:col-span-3">
                  <p className="big text-3xl">That didn&apos;t work</p>
                  <p className="mt-2 text-muted">{error}</p>
                  <p className="mt-4 text-sm font-semibold text-blue">Nod to go back.</p>
                </div>
                {lidTile}
              </div>
            ) : !program ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div className="bento flex flex-col justify-between gap-6 p-7 md:col-span-3">
                  <p className="text-muted">{request}</p>
                  <p className="flex items-center gap-3 text-lg font-semibold">
                    <Dots /> Writing it four ways…
                  </p>
                </div>
                {lidTile}
              </div>
            ) : (
              <LevelContext.Provider value={level}>
                <Renderer response={program} library={library} isStreaming={streaming} />
                <p className="mt-6 text-center text-sm text-muted">
                  {streaming ? "Still writing the other versions…" : level === "unhinged" ? "Bring the lid back up to calm it down · nod for a new question" : "Close the lid for less, open it for more · nod for a new question"}
                </p>
              </LevelContext.Provider>
            )}
          </LidSlot.Provider>
        )}
      </main>

      <AnimatePresence>{about ? <About onClose={() => setAbout(false)} /> : null}</AnimatePresence>
      <AnimatePresence>
        {setup ? <LidSetup helper={helper} angle={raw} onFind={findHelper} onStop={stopHelper} onClose={() => setSetup(false)} /> : null}
      </AnimatePresence>

      {standIn ? (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div className="flex items-center gap-1 rounded-full bg-white p-1.5 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.3)]">
            <button onClick={() => nudge(-6)} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-[#f0f0f3]" aria-label="Close the lid a little">
              <span className="flex items-center gap-1"><Icon name="keyboard_arrow_down" /> close</span>
            </button>
            <button onClick={nod} className="pill-btn px-6 py-2 text-sm" aria-label="Nod">
              <span className="flex items-center gap-1"><Icon name="check" className="!text-[18px]" /> Nod</span>
            </button>
            <button onClick={() => nudge(6)} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-[#f0f0f3]" aria-label="Open the lid a little">
              <span className="flex items-center gap-1">open <Icon name="keyboard_arrow_up" /></span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const COMMAND = "curl -fsSL https://web-production-a01fb379.up.railway.app/lid.sh | sh";

type Env = { mac: boolean; browser: "chrome" | "safari" | "firefox" | "brave" | "other" };

function detectEnv(): Env {
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  const mac = /Mac/.test(navigator.platform || ua) && !touch;
  const brave = "brave" in navigator;
  const browser = brave ? "brave" : /Firefox/.test(ua) ? "firefox" : /Chrome|Chromium|Edg\//.test(ua) ? "chrome" : /Safari/.test(ua) ? "safari" : "other";
  return { mac, browser };
}

function LidSetup({ helper, angle, onFind, onStop, onClose }: { helper: HelperState; angle: number | null; onFind: () => void; onStop: () => void; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [env] = useState<Env>(() => (typeof window === "undefined" ? { mac: true, browser: "chrome" } : detectEnv()));
  const [waited, setWaited] = useState(0);
  const blocked = !env.mac || env.browser === "safari";
  useEffect(() => {
    if (!blocked) onFind();
  }, [onFind, blocked]);
  useEffect(() => {
    if (helper === "on" || blocked) return;
    const id = setInterval(() => setWaited((w) => w + 1), 1000);
    return () => clearInterval(id);
  }, [helper, blocked]);
  // Once the lid comes through, let it sink in, then get out of the way.
  useEffect(() => {
    if (helper !== "on") return;
    const t = setTimeout(onClose, 2200);
    return () => clearTimeout(t);
  }, [helper, onClose]);
  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const steps: { icon: string; title: string; body: React.ReactNode }[] = [
    { icon: "terminal", title: "Open Terminal", body: <>Press <Kbd>⌘</Kbd> <Kbd>Space</Kbd>, type <b>Terminal</b>, press <Kbd>Return</Kbd>.</> },
    {
      icon: "content_paste",
      title: "Paste this into Terminal and press Return",
      body: (
        <>
          <button onClick={() => copy(COMMAND)} className="mt-2 flex w-full items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-left font-mono text-[13px] text-white hover:bg-black">
            <span className="min-w-0 flex-1 break-all">{COMMAND}</span>
            <span className="flex shrink-0 items-center gap-1 font-sans text-xs font-semibold text-white/70">
              <Icon name={copied ? "check" : "content_copy"} className="!text-[16px]" /> {copied ? "Copied" : "Copy"}
            </span>
          </button>
          <span className="mt-2 block">
            The first time, it builds for about 20 seconds. If a window asks to install <b>command line developer tools</b>, click Install, wait for it to finish,
            then paste the command again.
          </span>
        </>
      ),
    },
    {
      icon: "check_circle",
      title: "Wait for “Clamshell can feel your lid now”",
      body: <>Then come back to this page. If Chrome asks to <b>look for devices on your local network</b>, click <b>Allow</b>. Keep Terminal open while you play.</>,
    },
  ];
  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[rgb(245_245_247/0.85)] p-4 backdrop-blur-xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="bento w-full max-w-xl p-7 sm:p-8"
        initial={{ y: 24, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 16, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="kicker flex items-center gap-1.5">
            <Icon name="laptop_mac" className="!text-[15px]" /> Use your real lid
          </span>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full bg-[#f0f0f3] hover:bg-[#e5e5ea]" aria-label="Close">
            <Icon name="close" className="!text-[20px]" />
          </button>
        </div>
        <h2 className="big mt-4 text-3xl">Let this page feel your MacBook&apos;s hinge.</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          A website can&apos;t read the lid sensor by itself, so a small helper runs on your Mac and passes the angle to this page. Only this site can read it, and
          it stops when you close Terminal. Takes about a minute.
        </p>

        {!env.mac ? (
          <Notice tone="warn" icon="desktop_access_disabled" title="This part needs a MacBook">
            The lid sensor is a MacBook thing. On this device, use <Kbd>↑</Kbd> <Kbd>↓</Kbd> to tilt and <Kbd>Return</Kbd> to nod, or the buttons at the bottom of the
            page. Everything else works the same.
          </Notice>
        ) : env.browser === "safari" ? (
          <Notice tone="warn" icon="public_off" title="Safari can't do this part">
            Safari won&apos;t let a website talk to a helper on your Mac. Open this page in <b>Chrome</b>, Arc or Edge, then click “Use your MacBook&apos;s lid” again.
            <button onClick={() => copy(location.href)} className="mt-3 flex items-center gap-1 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white">
              <Icon name={copied ? "check" : "link"} className="!text-[16px]" /> {copied ? "Copied" : "Copy this page's link"}
            </button>
          </Notice>
        ) : (
          <>
            <ol className="mt-6 grid gap-4">
              {steps.map((st, i) => (
                <li key={st.title} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{st.title}</p>
                    <div className="text-sm leading-relaxed text-muted">{st.body}</div>
                  </div>
                </li>
              ))}
            </ol>

            {helper === "no-sensor" ? (
              <Notice tone="warn" icon="sensors_off" title="Your Mac doesn't have a lid sensor Clamshell can read">
                Not every MacBook has one (it&apos;s mostly newer MacBook Pros and Airs). You can still use everything with <Kbd>↑</Kbd> <Kbd>↓</Kbd> and{" "}
                <Kbd>Return</Kbd>. Press Control-C in Terminal to stop the helper.
              </Notice>
            ) : (
              <div className={`mt-6 flex items-center gap-3 rounded-2xl p-4 ${helper === "on" ? "bg-[#e8f8ec] text-[#1d6b33]" : "bg-[#f5f5f7] text-muted"}`}>
                {helper === "on" ? (
                  <>
                    <Icon name="check_circle" fill className="!text-[22px]" />
                    <span className="flex-1 font-semibold">Connected. Your lid is at {angle}°. Move your screen!</span>
                    <button onClick={onStop} className="text-xs font-semibold underline">Disconnect</button>
                  </>
                ) : (
                  <>
                    <span className="size-2.5 animate-pulse rounded-full bg-blue" />
                    <span className="flex-1 text-sm font-semibold">Waiting for your lid… this page connects by itself.</span>
                  </>
                )}
              </div>
            )}

            {helper !== "on" && helper !== "no-sensor" && waited >= 30 ? (
              <Notice tone="info" icon="help" title="Still waiting? Check these">
                <ul className="mt-1 list-disc space-y-1.5 pl-5">
                  <li>Terminal should say “Clamshell can feel your lid now”. If it shows anything else, follow what it says, then paste the command again.</li>
                  <li>
                    If you clicked <b>Block</b> on Chrome&apos;s network question: click the icon left of the address bar, set <b>Local network access</b> to Allow, then
                    reload this page.
                  </li>
                  {env.browser === "brave" ? <li>In Brave, click the lion icon and turn Shields off for this site, then reload.</li> : null}
                  {env.browser === "firefox" ? <li>Firefox can be strict about this. If it doesn&apos;t connect, open this page in Chrome.</li> : null}
                </ul>
              </Notice>
            ) : null}
          </>
        )}

        <p className="mt-4 text-xs text-muted">
          Works in Chrome, Arc, Edge and Brave on a MacBook with a lid sensor.{" "}
          <a className="underline" href="https://github.com/ShaheerSaud2004/clamshell/blob/main/public/lid/helper.swift" target="_blank" rel="noreferrer">
            Read the helper&apos;s code
          </a>
          .
        </p>
      </motion.div>
    </motion.div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-[#d2d2d7] bg-white px-1.5 py-0.5 font-sans text-[12px] font-semibold text-ink">{children}</kbd>;
}

function Notice({ tone, icon, title, children }: { tone: "warn" | "info"; icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className={`mt-6 flex gap-3 rounded-2xl p-4 text-sm leading-relaxed ${tone === "warn" ? "bg-[#fff4e5] text-[#7a4a00]" : "bg-[#eef4ff] text-[#1d3f73]"}`}>
      <Icon name={icon} className="!text-[22px]" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        <div className="mt-1">{children}</div>
      </div>
    </div>
  );
}

function About({ onClose }: { onClose: () => void }) {
  const steps = [
    { icon: "swap_vert", title: "Tilt to pick", body: "Move the lid slowly and the highlighted question follows it." },
    { icon: "check_circle", title: "Nod to ask", body: "Dip the lid about 15° and bring it back. Nod again for a new question." },
    { icon: "zoom_in", title: "Tilt to zoom", body: "Close it for less, open it for more. The answer changes as you move." },
  ];
  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-y-auto bg-[rgb(245_245_247/0.85)] p-4 backdrop-blur-xl sm:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="mx-auto grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-4"
        initial={{ y: 24, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 16, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bento flex flex-col gap-5 p-7 sm:p-9 md:col-span-3">
          <div className="flex items-center justify-between">
            <span className="kicker flex items-center gap-1.5">
              <Icon name="info" className="!text-[15px]" /> About Clamshell
            </span>
            <button onClick={onClose} className="grid size-9 place-items-center rounded-full bg-[#f0f0f3] hover:bg-[#e5e5ea]" aria-label="Close">
              <Icon name="close" className="!text-[20px]" />
            </button>
          </div>
          <h2 className="big text-4xl sm:text-5xl">Your MacBook&apos;s lid is the zoom.</h2>
          <p className="max-w-2xl text-[16px] leading-relaxed text-[#424245]">
            Ask anything and the AI writes one answer four ways: a one-line TL;DR, a brief version, the full answer, and an unhinged one. The angle of your laptop&apos;s
            lid decides which you see, live. Closing your laptop is already how you stop dealing with something. Here it&apos;s how you get the short version.
          </p>
        </div>
        <div className="bento bento-blue flex flex-col justify-between gap-4 p-6">
          <span className="kicker flex items-center gap-1.5 !text-white/70">
            <Icon name="layers" className="!text-[15px]" /> Four ways
          </span>
          <ul className="grid gap-2">
            {[...LEVELS].reverse().map((l) => (
              <li key={l.id} className="flex items-baseline justify-between">
                <span className="font-bold">{l.label}</span>
                <span className="font-mono text-xs text-white/75">{l.id === "tldr" ? `<${l.to}°` : l.id === "unhinged" ? `${l.from}°+` : `${l.from}–${l.to}°`}</span>
              </li>
            ))}
          </ul>
        </div>

        {steps.map((st) => (
          <div key={st.title} className="bento flex flex-col gap-3 p-6 md:col-span-1">
            <span className="grid size-10 place-items-center rounded-xl bg-[#eef4ff] text-blue">
              <Icon name={st.icon} fill className="!text-[22px]" />
            </span>
            <p className="text-lg font-bold">{st.title}</p>
            <p className="text-sm text-muted">{st.body}</p>
          </div>
        ))}
        <div className="bento bento-dark flex flex-col gap-3 p-6">
          <span className="grid size-10 place-items-center rounded-xl bg-white/10">
            <Icon name="keyboard" className="!text-[22px]" />
          </span>
          <p className="text-lg font-bold">No MacBook lid?</p>
          <p className="text-sm text-white/65">↑ and ↓ tilt a stand-in lid, Enter nods. On a phone, use the buttons at the bottom.</p>
        </div>

        <div className="bento flex flex-col gap-3 p-7 md:col-span-2">
          <span className="kicker flex items-center gap-1.5">
            <Icon name="memory" className="!text-[15px]" /> How it works
          </span>
          <p className="text-[15px] leading-relaxed text-[#424245]">
            A small Swift program reads the MacBook&apos;s lid-angle sensor and streams it to the page. Your question goes to the model, which replies in{" "}
            <b className="text-ink">OpenUI Lang</b>: one program holding all four versions, built from cards, grids, steps, numbers and notes, each with a Google
            icon. OpenUI renders it as it streams in. The lid just picks which branch is on screen, so moving it is instant and never asks the model again.
          </p>
        </div>
        <div className="bento flex flex-col gap-3 p-7">
          <span className="kicker flex items-center gap-1.5">
            <Icon name="emoji_events" className="!text-[15px]" /> Built for
          </span>
          <p className="text-lg font-bold leading-snug">Burn the Chat, Wildcard track</p>
          <p className="text-sm text-muted">Made with OpenUI, Next.js and Google Material Symbols.</p>
        </div>
        <a
          href="https://github.com/ShaheerSaud2004/clamshell"
          target="_blank"
          rel="noreferrer"
          className="bento bento-hover flex flex-col justify-between gap-3 !bg-ink p-7 text-white"
        >
          <span className="kicker flex items-center gap-1.5 !text-white/60">
            <Icon name="code" className="!text-[15px]" /> Source
          </span>
          <span className="flex items-center gap-1 text-lg font-bold">
            GitHub <Icon name="arrow_outward" className="!text-[20px]" />
          </span>
          <span className="text-sm text-white/60">Run it on your MacBook to use your real lid.</span>
        </a>
      </motion.div>
    </motion.div>
  );
}

export default function Page() {
  return (
    <LidProvider>
      <App />
    </LidProvider>
  );
}

