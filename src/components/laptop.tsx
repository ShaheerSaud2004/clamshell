"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/** Keys as [label, width, classes]. "ARROWS" is the inverted-T cluster. */
type Key = [string, number, string?];
const FN: Key[] = [["esc", 1.5, "sm l"], ...["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"].map((k): Key => [k, 1, "sm"]), ["", 1, "touch"]];
const ROWS: (Key | "ARROWS")[][] = [
  FN,
  [..."`1234567890-=".split("").map((k): Key => [k, 1]), ["delete", 1.5, "sm r"]],
  [["tab", 1.5, "sm l"], ..."QWERTYUIOP[]\\".split("").map((k): Key => [k, 1])],
  [["caps lock", 1.8, "sm l"], ..."ASDFGHJKL;'".split("").map((k): Key => [k, 1]), ["return", 1.8, "sm r"]],
  [["shift", 2.35, "sm l"], ..."ZXCVBNM,./".split("").map((k): Key => [k, 1]), ["shift", 2.35, "sm r"]],
  [["fn", 1, "sm l"], ["control", 1, "sm l"], ["option", 1, "sm l"], ["command", 1.3, "sm l"], ["", 5.2], ["command", 1.3, "sm r"], ["option", 1, "sm r"], "ARROWS"],
];

function Keyboard() {
  return (
    <div className="lap-well">
      {ROWS.map((row, i) => (
        <div key={i} className={`lap-row ${i === 0 ? "fn" : ""}`}>
          {row.map((k, j) =>
            k === "ARROWS" ? (
              <span key={j} className="lap-arrows">
                {["▲", "◀", "▼", "▶"].map((a) => (
                  <span key={a} className="lap-key sm">
                    {a}
                  </span>
                ))}
              </span>
            ) : (
              <span key={j} className={`lap-key ${k[2] ?? ""}`} style={{ flex: k[1] }}>
                {k[0]}
              </span>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

const Glyph = () => (
  <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.4" strokeLinecap="round" aria-hidden>
    <path d="M3 18h18" />
    <path d="M6 18 9 5.5h11" />
  </svg>
);

/**
 * A laptop drawn in CSS 3D. Its lid sits at `angle` degrees, the same as the
 * real one, and `children` is what's on its screen.
 */
export function Laptop({ angle, wild, children }: { angle: number; wild: boolean; children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);

  // Fit the laptop to the window.
  useEffect(() => {
    const fit = () => scene.current?.style.setProperty("--s", String(Math.max(0.5, Math.min(1, window.innerWidth / 1120, (window.innerHeight - 64) / 880))));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // A little parallax, as if you were walking around it.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      if (rig.current) rig.current.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 4}deg)`;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const style = {
    "--a": angle,
    "--on": angle < 12 ? 0 : 1, // the screen sleeps when it's shut
    "--spill": wild ? "rgb(190 120 255 / .45)" : "rgb(120 170 255 / .32)",
  } as CSSProperties;

  return (
    <div ref={scene} className={`lap-scene ${wild ? "wild" : ""}`} style={style}>
      <div className="lap-deskglow" />
      <div ref={rig} className="lap-rig">
        <div className="lap-shadow" />
        <div className="lap">
          <div className="lap-base">
            <div className="lap-base-top">
              <div className="lap-hinge" />
              <div className="lap-speaker left" />
              <div className="lap-speaker right" />
              <Keyboard />
              <div className="lap-pad" />
              <div className="lap-spill" />
            </div>
            <div className="lap-base-front" />
            <div className="lap-base-side left" />
            <div className="lap-base-side right" />
          </div>
          <div className="lap-lid">
            <div className="lap-face lap-lid-front">
              <div className="lap-screen">
                <div className="lap-screen-body">{children}</div>
                <div className="lap-screen-off" />
                <div className="lap-glare" />
              </div>
              <div className="lap-chin">clamshell</div>
            </div>
            <div className="lap-face lap-lid-back">
              <Glyph />
            </div>
            <div className="lap-lid-edge top" />
            <div className="lap-lid-edge left" />
            <div className="lap-lid-edge right" />
          </div>
        </div>
      </div>
    </div>
  );
}
