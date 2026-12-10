"use client";

import { createLibrary, defineComponent, type ComponentRenderer } from "@openuidev/react-lang";
import { CardBlock, DialBlock, NoteBlock, PickBlock, ScreenBlock, StatsBlock, StepsBlock, YesNoBlock } from "@/components/blocks";
import { defs, ROOT } from "./defs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderers: Record<string, ComponentRenderer<any>> = {
  Screen: ScreenBlock,
  Dial: DialBlock,
  Pick: PickBlock,
  YesNo: YesNoBlock,
  Card: CardBlock,
  Steps: StepsBlock,
  Stats: StatsBlock,
  Note: NoteBlock,
};

export const library = createLibrary({
  root: ROOT,
  components: defs.map((d) => defineComponent({ name: d.name, description: d.description, props: d.props, component: renderers[d.name] })),
});
