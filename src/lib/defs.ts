// Component contracts, shared by the server (to build the prompt) and the client (to render).
// No React in here so the route handler can import it.
import { defineComponent } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { ICON_HINT } from "./icons";

const icon = () => z.string().optional().describe(ICON_HINT);

/* ---------- pieces an answer is built from ---------- */

const Card = defineComponent({
  name: "Card",
  description: "A headline answer: a title and a short body. The main answer of a level is usually one Card.",
  props: z.object({
    title: z.string(),
    body: z.string().describe("1 to 4 sentences, concrete."),
    tag: z.string().optional().describe("Tiny label above the title: 'The plan', 'Short version'"),
    icon: icon(),
  }),
  component: null,
});

const Grid = defineComponent({
  name: "Grid",
  description: "2 to 6 small cards side by side: days of a trip, options compared, parts of an idea.",
  props: z.object({
    title: z.string(),
    items: z.array(z.object({ title: z.string().describe("1 to 4 words"), body: z.string().describe("Up to 18 words"), tag: z.string().optional(), icon: icon() })),
  }),
  component: null,
});

const Steps = defineComponent({
  name: "Steps",
  description: "An ordered plan, recipe or method.",
  props: z.object({
    title: z.string(),
    items: z.array(z.string()).describe("3 to 7 short imperative steps"),
    icon: icon(),
  }),
  component: null,
});

const Stats = defineComponent({
  name: "Stats",
  description: "2 to 4 key numbers or facts side by side.",
  props: z.object({ items: z.array(z.object({ label: z.string(), value: z.string().describe("Short: '¥15,000', '3 hrs', 'Low'"), icon: icon() })) }),
  component: null,
});

const Note = defineComponent({
  name: "Note",
  description: "One line of extra context or a caveat.",
  props: z.object({ text: z.string(), icon: icon() }),
  component: null,
});

const PIECES = [Card.ref, Grid.ref, Steps.ref, Stats.ref, Note.ref];

/* ---------- the four levels the hinge moves between ---------- */

const Tldr = defineComponent({
  name: "Tldr",
  description: "Lid nearly shut. The whole answer as one line, the thing to remember if you read nothing else.",
  props: z.object({
    line: z.string().describe("At most 12 words. The actual answer, not a summary of the question."),
    icon: icon(),
  }),
  component: null,
});

const Brief = defineComponent({
  name: "Brief",
  description: "Lid half open. The short version: one Card, optionally followed by Stats.",
  props: z.object({ children: z.array(z.union([Card.ref, Stats.ref])) }),
  component: null,
});

const Full = defineComponent({
  name: "Full",
  description: "Lid open at a normal working angle. The complete, genuinely useful answer: 4 to 6 pieces, starting with a Card.",
  props: z.object({ children: z.array(z.union(PIECES)) }),
  component: null,
});

const Unhinged = defineComponent({
  name: "Unhinged",
  description:
    "Lid pushed all the way back. The same question answered by an unhinged version of you: surreal, chaotic and funny, but harmless and still about the request. 2 to 4 pieces.",
  props: z.object({ children: z.array(z.union(PIECES)) }),
  component: null,
});

const Zoom = defineComponent({
  name: "Zoom",
  description: "The root. One answer at four levels of detail; the angle of the user's laptop lid picks which one they see.",
  props: z.object({
    title: z.string().describe("2 to 5 words"),
    tldr: Tldr.ref,
    brief: Brief.ref,
    full: Full.ref,
    unhinged: Unhinged.ref,
  }),
  component: null,
});

export const defs = [Zoom, Tldr, Brief, Full, Unhinged, Card, Grid, Steps, Stats, Note];
export const ROOT = "Zoom";
