import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";

export const dynamic = "force-dynamic";

/* One sensor process shared by every open tab. It only runs on the Mac itself. */

type Listener = (line: string) => void;
const state = globalThis as unknown as { lid?: { child: ChildProcess | null; listeners: Set<Listener>; last: string | null } };
const lid = (state.lid ??= { child: null, listeners: new Set(), last: null });

function ensureSensor() {
  if (lid.child && lid.child.exitCode === null) return;
  const bin = path.join(process.cwd(), "sensor", "lid");
  const child = spawn(bin, [], { stdio: ["ignore", "pipe", "pipe"] });
  lid.child = child;
  let buffer = "";
  child.stdout?.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const msg = /^\d+$/.test(line) ? `{"angle":${line}}` : `{"error":${JSON.stringify(line.replace(/^error\s*/, ""))}}`;
      lid.last = msg;
      lid.listeners.forEach((l) => l(msg));
    }
  });
  const fail = (why: string) => {
    const msg = JSON.stringify({ error: why });
    lid.last = msg;
    lid.listeners.forEach((l) => l(msg));
    lid.child = null;
  };
  child.on("error", () => fail("no-sensor-binary"));
  child.on("exit", (code) => code !== null && code !== 0 && fail(code === 2 ? "no-sensor" : "sensor-stopped"));
}

function stopIfIdle() {
  setTimeout(() => {
    if (lid.listeners.size === 0 && lid.child) {
      lid.child.kill();
      lid.child = null;
      lid.last = null;
    }
  }, 5000);
}

const onMac = process.platform === "darwin" && !process.env.CLAMSHELL_ONLINE;

export async function GET(request: Request) {
  // A hosted copy runs on a server with no lid: say so once and keep the stream quiet.
  if (!onMac) {
    return new Response(`retry: 600000\ndata: {"error":"online"}\n\n`, {
      headers: { "content-type": "text/event-stream", "cache-control": "no-store" },
    });
  }
  ensureSensor();
  const enc = new TextEncoder();
  let listener: Listener | null = null;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (msg: string) => {
        try {
          controller.enqueue(enc.encode(`data: ${msg}\n\n`));
        } catch {}
      };
      if (lid.last) send(lid.last);
      listener = send;
      lid.listeners.add(send);
      request.signal.addEventListener("abort", () => {
        if (listener) lid.listeners.delete(listener);
        stopIfIdle();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      if (listener) lid.listeners.delete(listener);
      stopIfIdle();
    },
  });
  return new Response(body, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" },
  });
}
