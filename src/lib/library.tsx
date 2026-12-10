"use client";

import { createLibrary, defineComponent, type ComponentRenderer } from "@openuidev/react-lang";
import { BriefBlock, CardBlock, FullBlock, GridBlock, NoteBlock, StatsBlock, StepsBlock, TldrBlock, UnhingedBlock, ZoomBlock } from "@/components/blocks";
import { defs, ROOT } from "./defs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderers: Record<string, ComponentRenderer<any>> = {
  Zoom: ZoomBlock,
  Tldr: TldrBlock,
  Brief: BriefBlock,
  Full: FullBlock,
  Unhinged: UnhingedBlock,
  Card: CardBlock,
  Grid: GridBlock,
  Steps: StepsBlock,
  Stats: StatsBlock,
  Note: NoteBlock,
};

export const library = createLibrary({
  root: ROOT,
  components: defs.map((d) => defineComponent({ name: d.name, description: d.description, props: d.props, component: renderers[d.name] })),
});
