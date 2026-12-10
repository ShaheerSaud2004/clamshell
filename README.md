# Clamshell

**Ask anything. Answer with your lid.**

**Try it online:** https://web-production-a01fb379.up.railway.app (a server can't feel your lid, so the online copy uses ↑ ↓ and Enter, or on-screen buttons on a phone. For the real hinge, run it on your MacBook as below.)

A Wildcard entry for Burn the Chat. You ask a question, the model answers with an interface written in OpenUI Lang, and every control on that interface is driven by the hinge of your MacBook:

- **Dial**: a number. Open the lid wider for more, close it for less.
- **Pick**: 2 to 5 options laid along the hinge's arc, nearly closed is the first, wide open is the last.
- **YesNo**: lower than upright is no, higher is yes.
- **Nod** (dip the lid about 15° and bring it back) confirms. On the answer screen, each nod walks you to the next step.

The model does both halves: it designs the question screen for your request, then turns your lid answers into a result screen.

## How it works

- `sensor/lid.swift` reads the lid-angle sensor (an Apple SPU HID device, vendor `0x05AC`, product `0x8104`, usage page `0x20`, usage `0x8A`) about 60 times a second.
- `src/app/api/lid/route.ts` runs it and streams angles to the page over server-sent events.
- `src/lib/lid.tsx` turns angles into aiming (only slow movement changes a value, so a nod never disturbs one), nod detection and little hinge clicks.
- `src/lib/defs.ts` holds the OpenUI component contracts; `src/app/api/ask/route.ts` streams the model's OpenUI Lang; `@openuidev/react-lang` renders it.

## Run it

Needs a MacBook with a lid-angle sensor (recent MacBook Pros and some Airs) and Xcode command line tools.

```bash
npm install
echo "THESYS_API_KEY=..." > .env.local   # or ANTHROPIC_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY
npm run dev
```

No sensor? The arrow keys tilt a stand-in lid and Enter nods.
