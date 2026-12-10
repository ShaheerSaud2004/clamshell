# Clamshell

**Your MacBook's lid is the zoom. Close it for the TL;DR. Open it for everything. Push it all the way back and it goes unhinged.**

**Try it online:** https://web-production-a01fb379.up.railway.app (a server can't feel your lid, so the online copy uses ↑ ↓ and Enter, or on-screen buttons on a phone. For the real hinge, run it on your MacBook as below.)

A Wildcard entry for Burn the Chat. Ask anything and the model writes one answer four ways, as a single OpenUI Lang program. The angle of your laptop's lid picks which one you see, live:

| Lid | Level | What you get |
| --- | --- | --- |
| Nearly shut (under 55°) | **TL;DR** | One line. The thing to remember. |
| Half open (55–85°) | **Brief** | One card and the key numbers. |
| Open (85–130°) | **Full** | The complete answer: plans, grids, steps, stats. |
| Pushed back (130°+) | **Unhinged** | The same question, answered by a version of the model that has lost it. |

Closing your laptop is already how you stop dealing with something. Here it's how you get the short version.

Tilt to pick a preset and **nod** (dip the lid about 15° and bring it back) to ask; nod again for a new question.

## Screenshots

![Home: pick a question by tilting the lid, or type your own](docs/home.jpg)

The same answer ("Plan a week in Tokyo") at three lid angles:

| Open, 108°: **Full** | Nearly shut, 42°: **TL;DR** | Pushed back, 135°: **Unhinged** |
| --- | --- | --- |
| ![Full](docs/full.jpg) | ![TL;DR](docs/tldr.jpg) | ![Unhinged](docs/unhinged.jpg) |

## How it works

- `sensor/lid.swift` reads the lid-angle sensor (an Apple SPU HID device, vendor `0x05AC`, product `0x8104`, usage page `0x20`, usage `0x8A`) about 60 times a second.
- `src/app/api/lid/route.ts` runs it and streams angles to the page over server-sent events.
- `src/lib/lid.tsx` turns angles into a steady reading (a quick nod never changes the level), nod detection and hinge sounds; `src/lib/level.tsx` maps the angle to a level.
- `src/lib/defs.ts` holds the OpenUI component contracts: a `Zoom` root with `Tldr`, `Brief`, `Full` and `Unhinged` levels built from `Card`, `Grid`, `Steps`, `Stats` and `Note`; `src/app/api/ask/route.ts` streams the model's OpenUI Lang; `@openuidev/react-lang` renders it.

## Run it

Needs a MacBook with a lid-angle sensor (recent MacBook Pros and some Airs) and Xcode command line tools.

```bash
npm install
echo "THESYS_API_KEY=..." > .env.local   # or ANTHROPIC_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY
npm run dev
```

No sensor? The arrow keys tilt a stand-in lid and Enter nods.
