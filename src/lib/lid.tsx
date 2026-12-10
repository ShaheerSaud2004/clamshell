"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** The comfortable part of the hinge's travel, in degrees. Controls map onto this range. */
export const RANGE = { lo: 72, hi: 132 };

export type LidStatus = "connecting" | "live" | "keyboard" | "no-sensor" | "online";

type LidApi = {
  /** angle that only moves when the lid moves slowly, so a nod doesn't disturb values */
  angle: number | null;
  raw: number | null;
  status: LidStatus;
  /** register the handler that receives nods; returns an unsubscribe */
  onNod: (fn: () => void) => () => void;
  nodAt: number;
  /** on-screen stand-ins for phones and hosted demos */
  nudge: (delta: number) => void;
  nod: () => void;
  /** the lid helper a visitor runs on their own Mac, for the online copy */
  helper: HelperState;
  findHelper: () => void;
  stopHelper: () => void;
};

export type HelperState = "off" | "searching" | "on" | "no-sensor";
export const HELPER_URL = "http://127.0.0.1:4848/lid";
const REMEMBER = "clamshell-helper";

const LidContext = createContext<LidApi | null>(null);

export function useLid() {
  const ctx = useContext(LidContext);
  if (!ctx) throw new Error("useLid outside LidProvider");
  return ctx;
}

/* ---------- sounds: a hinge should click ---------- */

let audio: AudioContext | null = null;
function ctx() {
  if (typeof window === "undefined") return null;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

export function tick(pitch = 1) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(1400 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(500 * pitch, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.06);
}

/** A cartoon spring: plays when the lid goes past upright into unhinged. */
export function boing() {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const lfo = a.createOscillator();
  const depth = a.createGain();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.5);
  lfo.frequency.value = 22;
  depth.gain.value = 40;
  lfo.connect(depth).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  o.connect(g).connect(a.destination);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.6);
  lfo.stop(t + 0.6);
}

export function chime() {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime;
  [660, 990].forEach((f, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.07 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.35);
    o.connect(g).connect(a.destination);
    o.start(t + i * 0.07);
    o.stop(t + i * 0.07 + 0.4);
  });
}

/* ---------- the provider ---------- */

const NOD_DEPTH = 14; // degrees the lid has to dip
const NOD_WINDOW = 1100; // ms for the whole dip-and-return
const SLOW = 45; // deg/s: slower than this counts as "aiming"

export function LidProvider({ children }: { children: React.ReactNode }) {
  const [raw, setRaw] = useState<number | null>(null);
  const [angle, setAngle] = useState<number | null>(null);
  const [status, setStatus] = useState<LidStatus>("connecting");
  const [nodAt, setNodAt] = useState(0);
  const history = useRef<{ t: number; a: number }[]>([]);
  const steady = useRef<number | null>(null);
  const handlers = useRef<(() => void)[]>([]);
  const cooldown = useRef(0);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [helper, setHelper] = useState<HelperState>("off");

  const fireNod = useCallback(() => {
    const now = performance.now();
    if (now < cooldown.current) return;
    cooldown.current = now + 700;
    history.current = [];
    setNodAt(Date.now());
    chime();
    handlers.current.at(-1)?.();
  }, []);

  const feed = useCallback(
    (a: number) => {
      const now = performance.now();
      const h = history.current;
      h.push({ t: now, a });
      while (h.length && now - h[0].t > NOD_WINDOW) h.shift();
      setRaw(a);

      // The sensor only reports changes, so once the lid stops there are no more
      // readings. When it has been still for a moment, that's where it is.
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        if (steady.current !== a) {
          steady.current = a;
          setAngle(a);
        }
      }, 300);

      // Only adopt the angle when the lid is moving slowly: that is someone aiming, not nodding.
      const prev = h.length > 1 ? h[h.length - 2] : null;
      const speed = prev ? Math.abs(a - prev.a) / Math.max(1, now - prev.t) * 1000 : 0;
      const sinceFast = h.some((p, i) => i > 0 && Math.abs(p.a - h[i - 1].a) / Math.max(1, p.t - h[i - 1].t) * 1000 > SLOW * 2);
      if (steady.current === null || (speed < SLOW && !sinceFast) || Math.abs(a - steady.current) < 1.5) {
        if (steady.current !== a) {
          steady.current = a;
          setAngle(a);
        }
      }

      // A nod: from a level, down by NOD_DEPTH, and back up to within a few degrees, quickly.
      if (h.length > 3) {
        let minI = 0;
        h.forEach((p, i) => p.a < h[minI].a && (minI = i));
        const before = h.slice(0, minI + 1);
        const peak = Math.max(...before.map((p) => p.a));
        const dip = h[minI].a;
        if (minI > 0 && minI < h.length - 1 && peak - dip >= NOD_DEPTH && a >= peak - 6) fireNod();
      }
    },
    [fireNod],
  );

  // The hinge, streamed from the Mac.
  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let online = false;
    const connect = () => {
      es = new EventSource("/api/lid");
      es.onmessage = (e) => {
        const msg = JSON.parse(e.data) as { angle?: number; error?: string };
        if (typeof msg.angle === "number") {
          setStatus((s) => (s === "keyboard" ? s : "live"));
          feed(msg.angle);
        } else if (msg.error === "online") {
          online = true;
          es?.close();
          setStatus("online");
          if (steady.current === null) {
            steady.current = 105;
            setRaw(105);
            setAngle(105);
          }
        } else if (msg.error) setStatus((s) => (s === "keyboard" ? s : "no-sensor"));
      };
      es.onerror = () => {
        es?.close();
        if (online) return;
        retry = setTimeout(connect, 1500);
      };
    };
    connect();
    return () => {
      es?.close();
      clearTimeout(retry);
    };
  }, [feed]);

  // The online copy: a visitor can run the lid helper on their own Mac and the page reads it from there.
  // Only looked for once they ask (or asked on an earlier visit), so other visitors never see a permission prompt.
  useEffect(() => {
    if (status === "online" && helper === "off" && localStorage.getItem(REMEMBER) === "1") setHelper("searching");
  }, [status, helper]);

  useEffect(() => {
    if (helper === "off") return;
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let stopped = false;
    const connect = () => {
      es = new EventSource(HELPER_URL);
      es.onmessage = (e) => {
        const msg = JSON.parse(e.data) as { angle?: number; error?: string };
        if (msg.error === "no-sensor") return setHelper("no-sensor");
        if (typeof msg.angle !== "number") return;
        localStorage.setItem(REMEMBER, "1");
        setHelper("on");
        setStatus("live");
        feed(msg.angle);
      };
      es.onerror = () => {
        es?.close();
        setHelper((h) => (h === "on" ? "searching" : h));
        setStatus((s) => (s === "live" ? "online" : s));
        if (!stopped) retry = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => {
      stopped = true;
      es?.close();
      clearTimeout(retry);
    };
  }, [helper === "off", feed]); // eslint-disable-line react-hooks/exhaustive-deps

  const findHelper = useCallback(() => setHelper((h) => (h === "off" ? "searching" : h)), []);
  const stopHelper = useCallback(() => {
    localStorage.removeItem(REMEMBER);
    setHelper("off");
    setStatus((s) => (s === "live" ? "online" : s));
  }, []);

  const nudge = useCallback((delta: number) => {
    setStatus((s) => (s === "online" ? s : "keyboard"));
    const next = Math.max(0, Math.min(180, (steady.current ?? 105) + delta));
    steady.current = next;
    setRaw(next);
    setAngle(next);
  }, []);

  // Keyboard stand-in for rehearsing without a MacBook: arrows tilt, Enter nods.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea")) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        nudge(e.key === "ArrowUp" ? 3 : -3);
      } else if (e.key === "Enter") {
        e.preventDefault();
        fireNod();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fireNod, nudge]);

  const onNod = useCallback((fn: () => void) => {
    handlers.current.push(fn);
    return () => {
      handlers.current = handlers.current.filter((h) => h !== fn);
    };
  }, []);

  return <LidContext.Provider value={{ angle, raw, status, onNod, nodAt, nudge, nod: fireNod, helper, findHelper, stopHelper }}>{children}</LidContext.Provider>;
}

/* ---------- mapping the hinge onto values ---------- */

export const fraction = (angle: number) => Math.max(0, Math.min(1, (angle - RANGE.lo) / (RANGE.hi - RANGE.lo)));

/** Index into n bands along the hinge, with a little stickiness so it doesn't flicker on a border. */
export function band(angle: number, n: number, current: number | null) {
  const f = fraction(angle) * n;
  let i = Math.min(n - 1, Math.floor(f));
  if (current !== null && current !== i) {
    const edge = i > current ? i : current; // the border between them, in band units
    if (Math.abs(f - edge) < 0.18) i = current;
  }
  return i;
}
