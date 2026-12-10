"use client";

import { createContext, useContext } from "react";

export type ControlMeta = { label: string; read: () => string | null };

export type SessionApi = {
  /** statement id of the control the lid currently drives */
  activeId: string | null;
  /** committed answers by statement id */
  answers: Record<string, string>;
  register: (id: string, meta: ControlMeta) => void;
  /** current step of a Steps block */
  step: number;
  phase: "asking" | "answering" | "thinking" | "answer";
};

export const SessionContext = createContext<SessionApi | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession outside a session");
  return ctx;
}
