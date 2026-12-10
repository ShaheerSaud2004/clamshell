# Clamshell

**Your MacBook's lid is the zoom.** Close it for the TL;DR. Open it for everything. Push it all the way back and it goes unhinged.

**Try it online:** https://web-production-a01fb379.up.railway.app

On a MacBook, the online copy can use your real lid. Click **Use your MacBook's lid**, then paste this into Terminal:

```bash
curl -fsSL https://web-production-a01fb379.up.railway.app/lid.sh | sh
```

It builds a small helper ([`public/lid/helper.swift`](public/lid/helper.swift)) that reads the lid sensor and shares the angle with the page over `http://127.0.0.1:4848`. It only listens on your own computer, only Clamshell's pages may read it, and it stops when you close Terminal. Without it, the arrow keys and Enter (or the on-screen buttons on a phone) stand in for the lid.

A Wildcard entry for Burn the Chat, built on [OpenUI](https://www.openui.com).

![Home: pick a question by tilting the lid, or type your own](docs/home.jpg)

## What it does

You ask a question. Instead of a chat reply, the model writes **one answer four ways**, as a single OpenUI Lang program, and Clamshell renders it as a grid of tiles. Which version you see is decided, live, by the angle of your laptop's lid:

| Lid | Level | What you get |
| --- | --- | --- |
| Nearly shut (under 55°) | **TL;DR** | One line. The thing to remember if you read nothing else. |
| Half open (55–85°) | **Brief** | One card and the key numbers. |
| Open (85–130°) | **Full** | The complete answer: a plan, cards, steps, numbers, tips. |
| Pushed back (130°+) | **Unhinged** | The same question, answered by a version of the model that has lost it. |

Closing your laptop is already how you stop dealing with something. Here it's how you get the short version.

You don't need to click anything. **Tilt** the lid to pick one of the preset questions, and **nod** it (dip about 15° and bring it back) to ask. Nod again for a new question. You can also type your own.

The same answer ("Plan a week in Tokyo") at three lid angles:

| Open, 108°: **Full** | Nearly shut, 42°: **TL;DR** | Pushed back, 135°: **Unhinged** |
| --- | --- | --- |
| ![Full](docs/full.jpg) | ![TL;DR](docs/tldr.jpg) | ![Unhinged](docs/unhinged.jpg) |

The **About** button explains it all in the app:

![About screen](docs/about.jpg)

## How it works

```
MacBook lid sensor ─▶ sensor/lid.swift ─▶ /api/lid (server-sent events) ─▶ lid.tsx ─▶ level
                                                                                         │
your question ─▶ /api/ask ─▶ model writes OpenUI Lang ─▶ @openuidev/react-lang ─▶ tiles for that level
```

1. **Reading the hinge.** Recent MacBooks have a lid-angle sensor exposed as an HID device (vendor `0x05AC`, product `0x8104`, usage page `0x20`, usage `0x8A`). `sensor/lid.swift` reads it and prints the angle whenever it changes. `src/app/api/lid/route.ts` runs that program and streams the angles to the page.
2. **Steady angle and nods.** `src/lib/lid.tsx` tells aiming apart from nodding: slow movement, or the lid coming to rest, sets the angle; a quick dip-and-return fires a nod. `src/lib/level.tsx` turns the angle into a level, with a few degrees of stickiness so it never flickers on a border.
3. **One answer, four ways, in OpenUI Lang.** `src/lib/defs.ts` defines the components the model may use. The root is `Zoom(title, tldr, brief, full, unhinged)`, and each level is built from `Card`, `Grid`, `Steps`, `Stats` and `Note`. `src/lib/prompt.ts` turns those definitions into the system prompt with OpenUI's `library.prompt()`.
4. **Streaming and rendering.** `src/app/api/ask/route.ts` streams the program from the model, and the page renders it as it arrives with OpenUI's `<Renderer>`. The lid only chooses which branch of the program is on screen, so moving it is instant and never calls the model again.
5. **Icons.** Every piece gets a [Google Material Symbols](https://fonts.google.com/icons) icon, picked by the model from a fixed list in `src/lib/icons.ts`. Anything off the list falls back to a default.

A program looks like this (shortened):

```
root = Zoom("One Week in Tokyo", tldr, brief, full, wild)
tldr = Tldr("Base in Shinjuku, ramen daily, Fuji on day five.", "temple_buddhist")
brief = Brief([b1, b2])
b1 = Card("Stay in Shinjuku", "The trains go everywhere from here...", "Short version", "train")
b2 = Stats([{label: "Budget", value: "¥15,000/day", icon: "payments"}, ...])
full = Full([...])
wild = Unhinged([...])
```

## Project layout

| Path | What's there |
| --- | --- |
| `sensor/lid.swift` | Reads the lid-angle sensor |
| `public/lid.sh`, `public/lid/helper.swift` | The helper visitors run so the online copy can read their lid |
| `src/app/api/lid/route.ts` | Streams lid angles to the browser |
| `src/app/api/ask/route.ts` | Streams the model's OpenUI Lang, with rate limits |
| `src/lib/defs.ts`, `src/lib/prompt.ts` | OpenUI component contracts and the system prompt |
| `src/lib/library.tsx` | Maps each component to its renderer |
| `src/components/blocks.tsx` | The bento tiles for each piece and level |
| `src/lib/lid.tsx`, `src/lib/level.tsx` | Steady angle, nods, sounds, levels |
| `src/lib/icons.ts` | The icons the model may use |
| `src/app/page.tsx` | Home and answer screens |

## Run it

Needs a MacBook with a lid-angle sensor (recent MacBook Pros and some Airs), Node 20+, and the Xcode command line tools to build the sensor reader.

```bash
npm install
echo "THESYS_API_KEY=..." > .env.local
npm run dev
```

Open http://localhost:3000, then tilt and nod. The first `npm run dev` builds `sensor/lid`.

The model can come from any of these; set one key in `.env.local`:

| Variable | Provider |
| --- | --- |
| `THESYS_API_KEY` | OpenUI Gateway (default model `google/gemini-3.6-flash-free`) |
| `ANTHROPIC_API_KEY` | Anthropic |
| `OPENAI_API_KEY` | OpenAI |
| `GEMINI_API_KEY` | Google Gemini |

No sensor? The arrow keys tilt a stand-in lid and Enter nods.

## Hosting it

Off a Mac, or with `CLAMSHELL_ONLINE=1`, the app skips its own sensor and shows the stand-in controls; that's how the online copy runs. Visitors can connect their own lid with the helper above (`public/lid.sh` downloads and builds `public/lid/helper.swift`; to host your own copy, change the site address in both). `/api/ask` is rate limited per visitor (`CLAMSHELL_PER_USER_LIMIT`, default 8 per 10 minutes) and per day (`CLAMSHELL_DAILY_LIMIT`, default 50).

## Thanks

Reading the lid-angle sensor was first shown by Sam Henri Gold's LidAngleSensor. Built with OpenUI, Next.js, Tailwind CSS, Framer Motion and Google Material Symbols.
