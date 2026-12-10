// Component contracts, shared by the server (to build the prompt) and the client (to render).
// No React in here so the route handler can import it.
import { defineComponent } from "@openuidev/lang-core";
import { z } from "zod/v4";

const Dial = defineComponent({
  name: "Dial",
  description:
    "A number the user sets by opening or closing their laptop lid: wider open is higher. Use for anything on a scale (how hungry, how much time, budget, spice, mood, how many people). Keep the range small enough to aim at with a hinge: about 4 to 12 steps.",
  props: z.object({
    label: z.string().describe("The question, short: 'How hungry are you?'"),
    min: z.number(),
    max: z.number(),
    step: z.number().describe("Distance between values. Choose it so there are 4 to 12 steps."),
    unit: z.string().optional().describe("Shown after the number: 'min', '$', 'people'. Leave out for plain scales."),
    lowLabel: z.string().optional().describe("Words for the low end: 'Peckish'"),
    highLabel: z.string().optional().describe("Words for the high end: 'Starving'"),
  }),
  component: null,
});

const Pick = defineComponent({
  name: "Pick",
  description:
    "One choice from 2 to 5 options, picked by tilting the lid: options are laid along the hinge's arc, nearly closed is the first option and wide open is the last. Order options so that order means something (cheap to fancy, calm to wild, near to far).",
  props: z.object({
    label: z.string().describe("The question, short."),
    options: z.array(z.object({ label: z.string().describe("1 to 3 words"), hint: z.string().optional().describe("Up to 6 words") })),
  }),
  component: null,
});

const YesNo = defineComponent({
  name: "YesNo",
  description: "A yes or no question. Lowering the lid past upright means no, raising it means yes.",
  props: z.object({
    label: z.string(),
    yes: z.string().optional().describe("Label for yes, if better than 'Yes'"),
    no: z.string().optional().describe("Label for no, if better than 'No'"),
  }),
  component: null,
});

const Card = defineComponent({
  name: "Card",
  description: "The heart of an answer: a title and a short body. Use one big Card for the main answer.",
  props: z.object({
    title: z.string(),
    body: z.string().describe("2 to 4 sentences, concrete."),
    tag: z.string().optional().describe("Tiny label above the title: 'Tonight', 'Your pick'"),
  }),
  component: null,
});

const Steps = defineComponent({
  name: "Steps",
  description: "An ordered plan or recipe. The user walks through it with the lid: each nod moves to the next step.",
  props: z.object({
    title: z.string(),
    items: z.array(z.string()).describe("3 to 7 short imperative steps"),
  }),
  component: null,
});

const Stats = defineComponent({
  name: "Stats",
  description: "2 to 4 key numbers or facts side by side.",
  props: z.object({ items: z.array(z.object({ label: z.string(), value: z.string() })) }),
  component: null,
});

const Note = defineComponent({
  name: "Note",
  description: "One line of extra context or a gentle caveat.",
  props: z.object({ text: z.string() }),
  component: null,
});

const Screen = defineComponent({
  name: "Screen",
  description:
    "The root. A question screen holds 2 to 4 lid controls (Dial, Pick, YesNo) in the order they should be answered. An answer screen holds Card first, then Steps, Stats or Note as needed, and no controls.",
  props: z.object({
    title: z.string().describe("3 to 6 words"),
    intro: z.string().describe("One sentence"),
    children: z.array(z.union([Dial.ref, Pick.ref, YesNo.ref, Card.ref, Steps.ref, Stats.ref, Note.ref])),
  }),
  component: null,
});

export const defs = [Screen, Dial, Pick, YesNo, Card, Steps, Stats, Note];
export const ROOT = "Screen";
export const CONTROLS = ["Dial", "Pick", "YesNo"] as const;
