"use client";

import { createContext, useContext } from "react";

/** The four ways an answer is written, and the hinge angles that show each one. */
export type Level = "tldr" | "brief" | "full" | "unhinged";

export const LEVELS: { id: Level; label: string; from: number; to: number; hint: string }[] = [
  { id: "tldr", label: "TL;DR", from: 0, to: 55, hint: "Nearly shut: one line" },
  { id: "brief", label: "Brief", from: 55, to: 85, hint: "Half open: the short version" },
  { id: "full", label: "Full", from: 85, to: 130, hint: "Open: everything" },
  { id: "unhinged", label: "Unhinged", from: 130, to: 181, hint: "Pushed back: unhinged" },
];

const STICK = 3; // degrees of hysteresis so a level doesn't flicker on a border

export function levelFor(angle: number, prev: Level | null): Level {
  if (prev) {
    const p = LEVELS.find((l) => l.id === prev)!;
    if (angle >= p.from - STICK && angle < p.to + STICK) return prev;
  }
  return (LEVELS.find((l) => angle >= l.from && angle < l.to) ?? LEVELS[2]).id;
}

export const LevelContext = createContext<Level>("full");
export const useLevel = () => useContext(LevelContext);

/** True inside the unhinged version, so pieces can misbehave. */
export const WildContext = createContext(false);
export const useWild = () => useContext(WildContext);

/** The live lid tile, which the answer places in its own grid. */
export const LidSlot = createContext<React.ReactNode>(null);
export const useLidSlot = () => useContext(LidSlot);
