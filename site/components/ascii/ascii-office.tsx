"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AGENT_NAMES, LINES } from "../landing/crew";
import { Bar, C, Spinner } from "./ascii-ui";

/*
 * The boa office as a living ASCII grid. Every frame is rebuilt from a small "world"
 * (who stands where, who's talking, which screens are on) and drawn as runs of
 * coloured characters. A director script walks the team through a working day.
 */

const W = 100;
const H = 36;
const LH = 1.05; // line height in em; Geist Mono glyphs are 0.6em wide
const AISLE = 24;
const DAY_START = 9 * 60;
const DAY_END = 18 * 60;

type Spot = { x: number; y: number; side: number };
type Kind = "sync" | "terminal" | "doc" | "sheet" | "trips" | "email";

const DESKS: { id: string; cx: number; top: number; kind: Kind; task: string }[] = [
  { id: "boa.data", cx: 26, top: 18, kind: "sync", task: "syncing 9 data sources" },
  { id: "boa.compute", cx: 50, top: 18, kind: "terminal", task: "reading cluster logs" },
  { id: "boa.contract", cx: 74, top: 18, kind: "doc", task: "citing contract clauses" },
  { id: "boa.payables", cx: 34, top: 28, kind: "sheet", task: "closing the balance sheet" },
  { id: "boa.logistics", cx: 58, top: 28, kind: "trips", task: "matching trips to GPS" },
  { id: "boa.gst", cx: 82, top: 28, kind: "email", task: "chasing GST filings" },
];
const IDS = DESKS.map((d) => d.id);

// Head shape and colour for each person.
export const FIG: Record<string, { hat: string; color: string }> = {
  "boa.data": { hat: "~~~", color: C.blue },
  "boa.compute": { hat: "/^\\", color: C.cyan },
  "boa.revenue": { hat: "^ ^", color: C.pink },
  "boa.contract": { hat: "---", color: C.white },
  "boa.gst": { hat: "*-*", color: "#f0abfc" },
  "boa.payables": { hat: "___", color: "#86efac" },
  "boa.procurement": { hat: "[=]", color: "#fde047" },
  "boa.trade": { hat: "=^=", color: "#fca5a5" },
  "boa.logistics": { hat: "=-=", color: "#fdba74" },
  "boa.controls": { hat: "+++", color: C.violet },
  "boa.liaison": { hat: "@-@", color: "#fb923c" },
  you: { hat: "WWW", color: "#fde68a" },
};

const seatOf = (id: string): Spot => {
  const d = DESKS.find((d) => d.id === id)!;
  return { x: d.cx - 5, y: d.top, side: d.cx - 12 };
};
const besideDesk = (id: string): Spot => {
  const s = seatOf(id);
  return { x: s.side, y: s.y, side: s.side };
};
const DOOR: Spot = { x: 6, y: 15, side: 6 };
const COFFEE: Spot = { x: 90, y: 17, side: 90 };
const YOU_SPOT: Spot = { x: 46, y: 31, side: 46 };

const route = (a: Spot, b: Spot) => [
  { x: a.side, y: a.y },
  { x: a.side, y: AISLE },
  { x: b.side, y: AISLE },
  { x: b.side, y: b.y },
  { x: b.x, y: b.y },
];

// ---------- the scripted day ----------

type Chat = { lines: [string, string][]; feed?: [string, string] };
const CHATS: Chat[] = [
  {
    lines: [
      ["boa.logistics", "PCC/1189 bills 42 trips"],
      ["boa.payables", "how many on GPS?"],
      ["boa.logistics", "36. six ghosts"],
      ["boa.payables", "holding ₹1.59L"],
    ],
    feed: ["boa.logistics", "flagged 6 trips with no GPS record"],
  },
  {
    lines: [
      ["boa.gst", "Anand Cartons didn't file"],
      ["boa.contract", "input credit at risk?"],
      ["boa.gst", "₹2.16L of it, yes"],
    ],
    feed: ["boa.gst", "emailed Anand Cartons about GSTR-1"],
  },
  {
    lines: [
      ["boa.compute", "Yotta billed past shutdown"],
      ["boa.data", "logs synced, check n09"],
      ["boa.contract", "§4.2 backs us up"],
    ],
    feed: ["boa.compute", "found 14.4 GPU-hours after shutdown"],
  },
  {
    lines: [
      ["boa.payables", "GPF/1187 looks familiar"],
      ["boa.data", "same bill, sent twice"],
      ["boa.payables", "blocking ₹4.25L"],
    ],
    feed: ["boa.payables", "blocked a ₹4,24,800 duplicate"],
  },
  {
    lines: [
      ["boa.data", "chai at 4?"],
      ["boa.gst", "only if GST-free"],
      ["boa.compute", "lol"],
    ],
  },
];

type Visit = { from: string; to: string; lines: [string, string][]; feed: [string, string]; print?: boolean };
const VISITS: Visit[] = [
  {
    from: "boa.payables",
    to: "boa.logistics",
    lines: [
      ["boa.payables", "fresh off the printer"],
      ["boa.logistics", "thanks! checking GPS"],
    ],
    feed: ["boa.payables", "handed PCC/26/1189 over"],
    print: true,
  },
  {
    from: "boa.contract",
    to: "boa.compute",
    lines: [
      ["boa.contract", "clause 4.2, highlighted"],
      ["boa.compute", "you're the best"],
    ],
    feed: ["boa.contract", "walked over the Yotta clause"],
  },
];

type Step = { kind: "chat"; i: number } | { kind: "visit"; i: number } | { kind: "coffee" } | { kind: "you" };
const PLAN: Step[] = [
  { kind: "chat", i: 0 },
  { kind: "visit", i: 0 },
  { kind: "coffee" },
  { kind: "chat", i: 1 },
  { kind: "you" },
  { kind: "chat", i: 2 },
  { kind: "visit", i: 1 },
  { kind: "chat", i: 3 },
  { kind: "coffee" },
  { kind: "chat", i: 4 },
];

// ---------- world and drawing ----------

type Actor = { x: number; y: number; seated: boolean; visible: boolean; moving: boolean; steps: number; cheerUntil: number; seed: number };
type World = {
  t: number;
  now: number;
  minutes: number;
  actors: Record<string, Actor>;
  bubbles: Record<string, { text: string; until: number }>;
  screens: Record<string, "off" | "boot" | "on">;
  doorUntil: number;
  printUntil: number;
  brewing: boolean;
};

const freshWorld = (): World => ({
  t: 0,
  now: 0,
  minutes: DAY_START,
  actors: Object.fromEntries(
    [...IDS, "you"].map((id, i) => [id, { x: DOOR.x, y: DOOR.y, seated: false, visible: false, moving: false, steps: 0, cheerUntil: 0, seed: i * 7 }]),
  ),
  bubbles: {},
  screens: {},
  doorUntil: 0,
  printUntil: 0,
  brewing: false,
});

type Cell = { ch: string; fg: string; bg?: string };
export type Run = { text: string; fg: string; bg?: string };

const skyAt = (m: number) =>
  m < 11 * 60 ? "#12324a" : m < 15 * 60 ? "#174264" : m < 16 * 60 + 30 ? "#2b4a62" : m < 17 * 60 + 15 ? "#5a3a2a" : "#3a2240";

function clock(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function screenText(kind: Kind, t: number): [string, string] {
  const f = Math.floor(t / 4);
  switch (kind) {
    case "sync": {
      const k = f % 7;
      return ["#".repeat(k) + ".".repeat(6 - k), C.green];
    }
    case "terminal":
      return [[">ls_  ", ">grep ", "n09 ok", "!14.4h"][f % 4], C.cyan];
    case "doc":
      return [f % 2 ? "=§4.2=" : " §4.2 ", C.amber];
    case "sheet":
      return [["$ .  .", "$ ok .", "$ ok ok", "BAL OK"][f % 4].slice(0, 6), C.green];
    case "trips":
      return [f % 2 ? "ooooxx" : "oooo  ", f % 2 ? C.red : C.green];
    case "email":
      return [["@     ", "@>    ", "@>>   ", "@>>>  ", "sent! "][f % 5], C.pink];
  }
}

// `pad` extra columns on each side let the room fill wide screens; walls and floor run edge to edge.
function render(w: World, pad = 0): Run[][] {
  const GW = W + pad * 2;
  const g: Cell[][] = Array.from({ length: H }, () => Array.from({ length: GW }, () => ({ ch: " ", fg: C.faint })));
  const put = (x: number, y: number, s: string, fg: string, opts: { bg?: string; clear?: boolean } = {}) => {
    if (y < 0 || y >= H) return;
    for (let i = 0; i < s.length; i++) {
      const cx = x + pad + i;
      if (cx < 0 || cx >= GW) continue;
      if (s[i] === " " && !opts.clear) continue;
      g[y][cx] = { ch: s[i], fg, bg: opts.bg ?? g[y][cx].bg };
    }
  };
  const t = w.t;
  const m = w.minutes;
  const lamps = m >= 16 * 60 + 30;
  const sky = skyAt(m);

  // Ceiling, floor, baseboard
  put(-pad, 0, "=".repeat(GW), "#2f382c");
  for (let y = 15; y < H; y++) for (let x = -pad; x < W + pad; x++) if (((x + 1000) * 7 + y * 13) % 11 === 0) put(x, y, ".", "#232b20");
  put(-pad, 14, "_".repeat(GW), "#4a3f30");

  // Lamps
  for (const lx of [38, 58, 78]) {
    put(lx, 1, "|", C.dim);
    put(lx - 1, 2, "/_\\", "#5eead4");
    if (lamps) {
      put(lx - 1, 3, "'.'", "#fde68a");
      put(lx - 2, 4, ". ' .", "#a1884a");
    }
  }

  // Door and exit sign
  put(3, 4, "[EXIT]", C.green);
  const open = w.now < w.doorUntil;
  const door = open
    ? ["+-------+", "|#|     |", "|#|     |", "|#|     |", "|#|     |", "|#|     |", "|#|     |", "|#|     |", "+-------+"]
    : ["+-------+", "| +---+ |", "| |   | |", "| +---+ |", "|     o |", "| +---+ |", "| |   | |", "| +---+ |", "+-------+"];
  door.forEach((row, i) => put(2, 6 + i, row, "#b08968", { clear: true }));
  if (open) for (let y = 7; y < 14; y++) put(5, y, "░░░░░", "#1a1f18");

  // Whiteboard with live bars
  put(14, 2, "+" + "-".repeat(21) + "+", "#9aa0a8");
  for (let y = 3; y < 10; y++) put(14, y, "|" + " ".repeat(21) + "|", "#9aa0a8", { clear: true });
  put(14, 10, "+" + "-".repeat(21) + "+", "#9aa0a8");
  put(16, 3, "Q4 CLOSE", C.cyan);
  put(16, 9, "‾".repeat(12), C.dim);
  [0, 1, 2, 3].forEach((i) => {
    const h = 2 + ((Math.floor(t / 9) + i * 2) % 4);
    for (let k = 0; k < h; k++) put(16 + i * 3, 8 - k, "██", i === 2 ? C.red : C.green);
  });
  put(30, 4, "[#]", "#fde047");
  put(30, 6, "[#]", C.pink);
  put(30, 8, "[#]", "#86efac");
  put(26, 11, "=====", C.dim);

  // Printer on a cabinet
  put(15, 12, "[ printer ]", "#9aa0a8");
  put(15, 13, "|_________|", "#9aa0a8");
  put(15, 14, "|____o____|", "#9aa0a8");
  if (w.now < w.printUntil) put(18, 11, "[####]", C.white);

  // Windows
  for (const wx of [40, 60]) {
    put(wx, 2, "+---------------+", "#8b6b4a");
    for (let y = 3; y <= 10; y++) {
      put(wx, y, "|", "#8b6b4a");
      put(wx + 16, y, "|", "#8b6b4a");
      for (let x = wx + 1; x <= wx + 15; x++) g[y][x + pad] = { ch: " ", fg: C.white, bg: sky };
    }
    // drifting clouds, clipped to the glass
    const cloud = (row: number, len: number, off: number) => {
      const start = wx + 1 + ((Math.floor(t / 6) + off) % 22) - 4;
      for (let i = 0; i < len; i++) {
        const x = start + i;
        if (x > wx && x < wx + 16) g[row][x + pad] = { ch: "~", fg: "#e2ecf3", bg: sky };
      }
    };
    cloud(4, 5, wx === 40 ? 0 : 11);
    cloud(7, 3, wx === 40 ? 7 : 17);
    const skyline = "▆█▆██▆▄██▆▆█▄▆█";
    for (let i = 0; i < 15; i++) g[10][wx + 1 + i + pad] = { ch: skyline[i], fg: lamps ? "#2a2238" : "#0d2233", bg: sky };
    if (lamps) [2, 6, 11].forEach((i) => (g[10][wx + 1 + i + pad] = { ch: ":", fg: "#fde68a", bg: sky }));
    for (let x = wx + 1; x <= wx + 15; x++) g[6][x + pad] = { ch: "-", fg: "#8b6b4a", bg: sky };
    for (let y = 3; y <= 10; y++) g[y][wx + 8 + pad] = { ch: y === 6 ? "+" : "|", fg: "#8b6b4a", bg: sky };
    put(wx, 11, "+===============+", "#8b6b4a");
  }

  // Clock with a blinking colon
  put(81, 3, "+-----+", C.dim);
  put(81, 4, "|", C.dim);
  put(82, 4, clock(m).replace(":", t % 10 < 5 ? ":" : " "), C.amber);
  put(87, 4, "|", C.dim);
  put(81, 5, "+-----+", C.dim);

  // boa poster: an amber centre ringed by six dots
  put(90, 2, "+-----+", "#8b6b4a");
  for (let y = 3; y <= 7; y++) put(90, y, "|     |", "#8b6b4a", { clear: true });
  put(92, 3, "o o", C.fg);
  put(91, 4, "o", C.fg);
  put(93, 4, "*", C.amber);
  put(95, 4, "o", C.fg);
  put(92, 5, "o o", C.fg);
  put(92, 7, "boa", C.green);
  put(90, 8, "+-----+", "#8b6b4a");

  // Plant that sways
  const sway = Math.floor(t / 16) % 2;
  put(78, 9, sway ? "\\ | /" : "/ | \\", C.green);
  put(78, 10, sway ? " \\|/ " : " /|\\ ", C.green);
  put(78, 11, "  |  ", "#4ade80");
  put(78, 12, "[___]", "#c86b3c");
  put(78, 13, "|   |", "#c86b3c");
  put(78, 14, "\\___/", "#c86b3c");

  // Coffee corner
  put(88, 9, "[=====]", "#9aa0a8");
  put(88, 10, "|  o  |", "#9aa0a8");
  put(91, 10, "o", w.brewing ? C.green : C.red);
  put(88, 11, "|__U__|", "#9aa0a8");
  put(95, 11, "u u", C.pink);
  put(86, 12, "=============", "#8b6b4a");
  put(86, 13, "|  |  |  |  |", "#8b6b4a");
  put(86, 14, "|__|__|__|__|", "#8b6b4a");
  if (w.brewing) {
    put(90, 7, t % 6 < 3 ? "~ ~" : " ~ ", C.white);
    put(90, 8, t % 6 < 3 ? " ~ " : "~ ~", C.white);
  }

  // Rug and the office cat
  put(28, 32, "+" + "=".repeat(43) + "+", "#8a5a2b");
  put(28, 33, "|" + " ~ ".repeat(14) + " |", "#6b4a2a");
  put(28, 34, "+" + "=".repeat(43) + "+", "#8a5a2b");
  put(84, 32, " /\\_/\\ ", C.amber);
  put(84, 33, "( -.- )", C.amber);
  put(84, 34, "[_____]", C.pink);
  const z = Math.floor(t / 7) % 3;
  put(92 + z, 31 - z, z === 2 ? "Z" : "z", C.dim);

  // Desks and people, painted back to front
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  for (const d of DESKS) {
    items.push({
      z: d.top + 2,
      draw: () => {
        const s = w.screens[d.id] ?? "off";
        put(d.cx + 1, d.top - 3, ".------.", "#7c8579");
        put(d.cx + 1, d.top - 2, "|", "#7c8579");
        put(d.cx + 8, d.top - 2, "|", "#7c8579");
        if (s === "on") {
          const [txt, col] = screenText(d.kind, t + d.cx);
          put(d.cx + 2, d.top - 2, txt.padEnd(6).slice(0, 6), col, { bg: "#14261c", clear: true });
        } else if (s === "boot") {
          put(d.cx + 2, d.top - 2, t % 6 < 3 ? " boa  " : "      ", C.amber, { bg: "#14261c", clear: true });
        } else {
          put(d.cx + 2, d.top - 2, "......", "#1d241b", { clear: true });
        }
        put(d.cx + 1, d.top - 1, "'--||--'", "#7c8579");
        put(d.cx - 9, d.top, "[" + "=".repeat(16) + "]", "#b08968", { clear: true });
        put(d.cx - 9, d.top + 1, "| [__]      [__] |", "#8b6b4a", { clear: true });
        put(d.cx - 9, d.top + 2, "|" + "_".repeat(16) + "|", "#8b6b4a", { clear: true });
        put(d.cx - 7, d.top - 1, "u", FIG[d.id].color);
      },
    });
  }
  for (const [id, a] of Object.entries(w.actors)) {
    if (!a.visible) continue;
    items.push({
      z: a.y + 0.5,
      draw: () => {
        const f = FIG[id];
        const talking = !!w.bubbles[id] && w.now < w.bubbles[id].until;
        const cheering = w.now < a.cheerUntil;
        const typing = a.seated && w.screens[id] === "on";
        const blink = (t + a.seed) % 37 === 0;
        put(a.x - 1, a.y - 3, f.hat, f.color);
        put(a.x - 1, a.y - 2, blink ? "(-)" : talking && t % 4 < 2 ? "(O)" : "(o)", "#e8c39e");
        put(a.x - 1, a.y - 1, cheering ? (t % 4 < 2 ? "\\o/" : "-o-").replace("o", "|") : typing ? (t % 4 < 2 ? "/|_" : "_|\\") : "/|\\", f.color);
        put(a.x - 1, a.y, a.moving ? (a.steps % 2 ? " |\\" : "/ \\") : "/ \\", C.dim);
      },
    });
  }
  items.sort((p, q) => p.z - q.z).forEach((it) => it.draw());

  // Speech, on top of everything
  for (const [id, b] of Object.entries(w.bubbles)) {
    const a = w.actors[id];
    if (!a?.visible || w.now >= b.until) continue;
    const text = ` ${b.text} `;
    const x = Math.max(-pad, Math.min(W + pad - text.length, a.x - Math.floor(text.length / 2)));
    put(x, a.y - 5, text, C.bg, { bg: "#dff3d4", clear: true });
    put(a.x, a.y - 4, "v", "#dff3d4");
  }

  // Collapse into colour runs
  return g.map((row) => {
    const runs: Run[] = [];
    for (const c of row) {
      const last = runs[runs.length - 1];
      if (last && last.fg === c.fg && last.bg === c.bg) last.text += c.ch;
      else runs.push({ text: c.ch, fg: c.fg, bg: c.bg });
    }
    return runs;
  });
}

// ---------- screen peeks ----------

function usePeekTicker(ms: number, max: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((v) => (v + 1) % max), ms);
    return () => window.clearInterval(id);
  }, [ms, max]);
  return n;
}

function PeekBody({ kind }: { kind: Kind }) {
  const n = usePeekTicker(kind === "email" ? 45 : kind === "trips" ? 90 : 160, kind === "email" ? 140 : 60);
  switch (kind) {
    case "sync":
      return (
        <>
          {["yotta-invoices", "gst-portal", "dms-sales", "gps-trips"].map((s, i) => {
            const v = Math.max(0, Math.min(1, (n - i * 8) / 24));
            return (
              <div key={s}>
                {s.padEnd(15)} <Bar value={v} width={8} /> {v >= 1 ? <span style={{ color: C.green }}>ok</span> : `${Math.round(v * 100)}%`}
              </div>
            );
          })}
        </>
      );
    case "terminal": {
      const log = ["$ pull yotta --node n09", "drained    02:14", "billed to  16:38", "! 14.4 hrs after drain", "-> contract-analyst"];
      return (
        <>
          {log.slice(0, Math.min(log.length, Math.floor(n / 5) + 1)).map((l) => (
            <div key={l} style={{ color: l.startsWith("!") ? C.amber : C.green }}>
              {l}
            </div>
          ))}
          <span className="ascii-blink" style={{ color: C.green }}>▌</span>
        </>
      );
    }
    case "doc": {
      const k = Math.floor(n / 9) % 4;
      return (
        <>
          <div style={{ color: C.white }}>§4.{k + 1} Billing</div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ color: i === k ? C.amber : C.faint }}>
              {i === k ? ">> " : "   "}
              {"~".repeat([18, 15, 19, 12][i])}
            </div>
          ))}
        </>
      );
    }
    case "sheet": {
      const k = Math.floor(n / 8) % 6;
      const rows = [
        ["cash", "110.6"],
        ["receivables", "20.4"],
        ["payables", "-7.3"],
        ["gst payable", "-1.1"],
      ];
      return (
        <>
          {rows.map(([a, b], i) => (
            <div key={a} style={{ color: i === k ? C.white : C.fg }}>
              {a.padEnd(13)}
              {`₹${b}Cr`.padStart(9)} {i < k ? <span style={{ color: C.green }}>✓</span> : " "}
            </div>
          ))}
          <div style={{ color: k >= 4 ? C.green : C.faint }}>{"".padStart(15)}balanced ✓</div>
        </>
      );
    }
    case "trips": {
      const shown = Math.min(42, n);
      return (
        <>
          <div>
            {Array.from({ length: 42 }, (_, i) => (
              <span key={i} style={{ color: i >= shown ? C.faint : i < 36 ? C.green : C.red }}>
                {i >= shown ? "." : i < 36 ? "o" : "x"}
                {i % 21 === 20 ? "\n" : ""}
              </span>
            ))}
          </div>
          <div>gps-confirmed {String(Math.min(shown, 36)).padStart(2)}/42</div>
        </>
      );
    }
    case "email": {
      const body = "hi team, your GSTR-1 for oct isn't on the portal. ₹2.16L of input credit depends on it.";
      const sent = n >= body.length + 10;
      return (
        <>
          <div style={{ color: C.dim }}>to: billing@anandcartons.in</div>
          <div style={{ color: C.white }}>re: GSTR-1 for October</div>
          <div className="whitespace-pre-wrap">
            {body.slice(0, n)}
            {!sent && <span className="ascii-blink">▌</span>}
          </div>
          <div style={{ color: sent ? C.green : C.faint }}>[ sent ✓ ]</div>
        </>
      );
    }
  }
}

const PEEK_TITLE: Record<Kind, string> = {
  sync: "data-sync",
  terminal: "cluster-logs",
  doc: "msa.pdf",
  sheet: "balance-sheet",
  trips: "trips.gps",
  email: "mail --compose",
};

// ---------- the scene ----------

class Stopped extends Error {}

export function AsciiOffice({ onFeed }: { onFeed?: (line: { time: string; who: string; text: string }) => void }) {
  const world = useRef<World>(freshWorld());
  const [rows, setRows] = useState<Run[][]>(() => render(freshWorld()));
  const [fs, setFs] = useState(14);
  const [pad, setPad] = useState(0);
  const padRef = useRef(0);
  const [minutes, setMinutes] = useState(DAY_START);
  const [phase, setPhase] = useState<"running" | "done">("running");
  const [ask, setAsk] = useState<"closed" | "open" | "approving">("closed");
  const [focus, setFocus] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [screensOn, setScreensOn] = useState("");
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const run = useRef<AbortController | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  const feedRef = useRef(onFeed);
  const restart = useRef<() => void>(() => {});

  useEffect(() => {
    feedRef.current = onFeed;
  });

  // Size the grid to cover its box, like background-size: cover.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      // Fit the room's full height; extend walls and floor sideways to fill the width.
      const { width, height } = e.contentRect;
      const size = Math.min(height / (H * LH), width / (W * 0.6) * 1.35);
      const extra = Math.max(0, Math.ceil((width / (size * 0.6) - W) / 2));
      padRef.current = extra;
      setFs(size);
      setPad(extra);
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting));
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // The frame loop: advance time, redraw at ~10fps while on screen.
  useEffect(() => {
    let last = performance.now();
    let acc = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const w = world.current;
      w.now = now;
      acc += now - last;
      last = now;
      while (acc >= 250) {
        acc -= 250;
        if (w.minutes < DAY_END) w.minutes++;
      }
      w.t++;
      if (!visible.current) return;
      setRows(render(w, padRef.current));
      setMinutes(w.minutes);
      setScreensOn(IDS.filter((d) => w.screens[d] === "on").join(","));
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const startDay = useCallback(() => {
    run.current?.abort();
    const ctl = new AbortController();
    run.current = ctl;
    const { signal } = ctl;
    const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const w = freshWorld();
    w.now = performance.now();
    world.current = w;

    const sleep = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(new Stopped());
        const t = window.setTimeout(resolve, ms);
        signal.addEventListener(
          "abort",
          () => {
            window.clearTimeout(t);
            reject(new Stopped());
          },
          { once: true },
        );
      });
    const log = (who: string, text: string) => feedRef.current?.({ time: clock(world.current.minutes), who, text });
    const say = (id: string, text: string, ms = 2300) => (w.bubbles[id] = { text, until: performance.now() + ms });
    const openDoor = () => (w.doorUntil = performance.now() + 1400);

    // One cell at a time; rows are taller than columns are wide, so vertical steps take longer.
    const walk = async (id: string, points: { x: number; y: number }[]) => {
      const a = w.actors[id];
      a.moving = true;
      for (const p of points) {
        if (reduced) {
          a.x = p.x;
          a.y = p.y;
          continue;
        }
        while (a.x !== p.x || a.y !== p.y) {
          if (a.x !== p.x) {
            a.x += Math.sign(p.x - a.x);
            a.steps++;
            await sleep(55);
          } else {
            a.y += Math.sign(p.y - a.y);
            a.steps++;
            await sleep(95);
          }
        }
      }
      a.moving = false;
    };
    const sit = (id: string) => (w.actors[id].seated = true);
    const stand = (id: string) => (w.actors[id].seated = false);

    const chat = async (c: Chat) => {
      for (const [who, text] of c.lines) {
        say(who, text);
        await sleep(2400);
      }
      if (c.feed) log(...c.feed);
    };

    const visit = async (v: Visit) => {
      stand(v.from);
      if (v.print) {
        w.printUntil = performance.now() + 1600;
        log(v.from, "sent a bill to the printer");
      }
      await walk(v.from, route(seatOf(v.from), besideDesk(v.to)));
      for (const [who, text] of v.lines) {
        say(who, text);
        await sleep(2300);
      }
      log(...v.feed);
      await walk(v.from, route(besideDesk(v.to), seatOf(v.from)));
      sit(v.from);
    };

    const coffee = async (id: string) => {
      stand(id);
      await walk(id, route(seatOf(id), COFFEE));
      w.brewing = true;
      say(id, ["refuel time", "brb, coffee", "decaf? never"][Math.floor(Math.random() * 3)]);
      await sleep(2600);
      w.brewing = false;
      await walk(id, route(COFFEE, seatOf(id)));
      sit(id);
    };

    const you = async () => {
      openDoor();
      Object.assign(w.actors.you, { x: DOOR.x, y: DOOR.y, visible: true });
      await walk("you", route(DOOR, YOU_SPOT));
      say("you", "morning, team!");
      await sleep(1000);
      say("boa.logistics", "need your OK on PCC/1189", 3000);
      await sleep(600);
      setAsk("open");
      const ok = await Promise.race([new Promise<boolean>((r) => (answer.current = r)), sleep(14000).then(() => false)]);
      answer.current = null;
      if (ok) {
        setAsk("approving");
        await sleep(800);
        setAsk("closed");
        say("you", "approved ✓");
        const until = performance.now() + 2200;
        [...IDS, "you"].forEach((id) => (w.actors[id].cheerUntil = until));
        log("you", "approved the ₹1,59,300 short-pay");
        await sleep(2400);
      } else {
        setAsk("closed");
        say("you", "let me sleep on it");
        log("you", "left the short-pay for later");
        await sleep(1800);
      }
      await walk("you", route(YOU_SPOT, DOOR));
      openDoor();
      await sleep(250);
      w.actors.you.visible = false;
      return ok;
    };

    const day = async () => {
      setPhase("running");
      setAsk("closed");
      log("you", "unlocked the office");
      await Promise.all(
        IDS.map(async (id, i) => {
          await sleep(500 + i * 1200);
          openDoor();
          w.actors[id].visible = true;
          await walk(id, route(DOOR, seatOf(id)));
          sit(id);
          say(id, LINES[id][0], 1800);
          w.screens[id] = "boot";
          await sleep(1300);
          w.screens[id] = "on";
          log(id, `clocked in · ${DESKS.find((d) => d.id === id)!.task}`);
        }),
      );
      let i = 0;
      let approved = false;
      while (w.minutes < DAY_END - 25) {
        await sleep(1600 + Math.random() * 1600);
        const step = i < PLAN.length ? PLAN[i] : PLAN[Math.floor(Math.random() * PLAN.length)];
        i++;
        if (step.kind === "chat") await chat(CHATS[step.i]);
        else if (step.kind === "visit") await visit(VISITS[step.i]);
        else if (step.kind === "coffee") await coffee(IDS[Math.floor(Math.random() * IDS.length)]);
        else if (!approved) approved = await you();
      }
      log("you", "called it a day");
      IDS.forEach((id, k) => say(id, ["good night!", "see you tomorrow", "bye!"][k % 3], 1800));
      await sleep(1500);
      await Promise.all(
        IDS.map(async (id, k) => {
          await sleep(k * 800);
          w.screens[id] = "off";
          stand(id);
          await walk(id, route(seatOf(id), DOOR));
          openDoor();
          w.actors[id].visible = false;
        }),
      );
      setPhase("done");
      // Next morning comes round on its own.
      await sleep(6000);
      restart.current();
    };

    day().catch((e) => {
      if (!(e instanceof Stopped)) throw e;
    });
  }, []);

  useEffect(() => {
    restart.current = startDay;
    const t = window.setTimeout(startDay, 400);
    return () => {
      window.clearTimeout(t);
      run.current?.abort();
    };
  }, [startDay]);

  // A screen peek hops from desk to desk while nobody is talking.
  useEffect(() => {
    let k = 0;
    const id = window.setInterval(() => {
      const w = world.current;
      const on = IDS.filter((d) => w.screens[d] === "on");
      const talking = Object.values(w.bubbles).some((b) => b.until > performance.now());
      setFocus(on.length && !talking ? on[k++ % on.length] : null);
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  const cw = fs * 0.6;
  const lh = fs * LH;
  const peekId = hover ?? focus;
  const peekDesk = peekId ? DESKS.find((d) => d.id === peekId) : null;

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden" style={{ background: C.bg }}>
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: (W + pad * 2) * cw, height: H * lh, fontSize: fs, lineHeight: LH }}
      >
        <pre aria-hidden className="m-0 font-mono select-none" style={{ fontSize: fs, lineHeight: LH, letterSpacing: 0 }}>
          {rows.map((row, y) => (
            <div key={y} className="whitespace-pre">
              {row.map((r, i) => (
                <span key={i} style={{ color: r.fg, backgroundColor: r.bg }}>
                  {r.text}
                </span>
              ))}
            </div>
          ))}
        </pre>

        {/* Desk hit areas: hover to peek, click to say hi */}
        {DESKS.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-label={`${AGENT_NAMES[d.id]}: ${d.task}`}
            className="absolute cursor-pointer"
            style={{ left: (pad + d.cx - 9) * cw, top: (d.top - 3) * lh, width: 18 * cw, height: 6 * lh }}
            onMouseEnter={() => setHover(d.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(d.id)}
            onBlur={() => setHover(null)}
            onClick={() => {
              const w = world.current;
              if (!w.actors[d.id].seated) return;
              const lines = LINES[d.id];
              w.bubbles[d.id] = { text: lines[w.t % lines.length], until: performance.now() + 2000 };
            }}
          />
        ))}
      </div>

      {/* Screen peek, pinned above the desk's monitor */}
      {peekDesk && screensOn.split(",").includes(peekDesk.id) && (
        <PeekWindow key={peekDesk.id} kind={peekDesk.kind} owner={AGENT_NAMES[peekDesk.id]} boxRef={box} cx={pad + peekDesk.cx + 4} top={peekDesk.top - 3} cw={cw} lh={lh} cols={W + pad * 2} />
      )}

      {/* Time of day */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 border border-dashed px-[1ch] py-[0.2lh] font-mono text-[12px]" style={{ background: C.bg, borderColor: C.dim, color: C.fg }}>
        <span style={{ color: phase === "running" ? C.green : C.dim }}>●</span> {clock(minutes)} <Bar value={(minutes - DAY_START) / (DAY_END - DAY_START)} width={14} />
      </div>

      {/* Your approval */}
      {ask !== "closed" && (
        <div className="ascii-pop absolute top-3 right-3 z-30 w-[38ch] border px-[1.5ch] py-[0.6lh] font-mono text-[13px]" style={{ background: C.bg, borderColor: C.amber, color: C.fg }}>
          <div style={{ color: C.amber }}>! needs your OK</div>
          <div className="mt-1" style={{ color: C.white }}>
            short-pay transporter <span style={{ color: C.red }}>₹1,59,300</span>
          </div>
          <div className="mt-1" style={{ color: C.dim }}>
            42 trips billed, 36 on GPS + receipts.
            <br />
            pay ₹7,88,900, hold the rest.
          </div>
          <div className="mt-2 flex gap-[1ch]">
            <button type="button" className="ascii-btn ascii-btn-primary px-[1ch]" disabled={ask === "approving"} onClick={() => answer.current?.(true)}>
              {ask === "approving" ? (
                <>
                  <Spinner /> approving
                </>
              ) : (
                "[y] approve"
              )}
            </button>
            <button type="button" className="ascii-btn px-[1ch]" disabled={ask === "approving"} onClick={() => answer.current?.(false)}>
              [n] not now
            </button>
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="ascii-pop absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 border px-[2ch] py-[1lh] text-center font-mono text-[14px]" style={{ background: C.bg, borderColor: C.green, color: C.fg }}>
          <div style={{ color: C.green }}>18:00 · that&apos;s a wrap</div>
          <div className="mt-1" style={{ color: C.dim }}>
            <Spinner /> next morning loading
          </div>
        </div>
      )}
    </div>
  );
}

function PeekWindow({
  kind,
  owner,
  boxRef,
  cx,
  top,
  cw,
  lh,
  cols,
}: {
  kind: Kind;
  owner: string;
  boxRef: React.RefObject<HTMLDivElement | null>;
  cx: number;
  top: number;
  cw: number;
  lh: number;
  cols: number;
}) {
  // Grid coordinates are relative to the centred grid, so offset by where it sits in the box.
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setOffset({ x: (el.clientWidth - cols * cw) / 2, y: (el.clientHeight - H * lh) / 2 });
    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [boxRef, cw, lh, cols]);

  return (
    <div
      className="pointer-events-none absolute z-20"
      style={{ left: offset.x + cx * cw, top: offset.y + top * lh, transform: "translate(-50%, -100%)" }}
    >
      <div className="ascii-pop mb-1 min-w-[30ch] border font-mono text-[11.5px] leading-[1.35]" style={{ background: C.bg, borderColor: C.green, color: C.fg }}>
        <div className="flex justify-between gap-[2ch] border-b border-dashed px-[1ch]" style={{ borderColor: C.dim, color: C.dim }}>
          <span>
            <span style={{ color: C.green }}>●</span> {PEEK_TITLE[kind]}
          </span>
          <span>{owner.toLowerCase()}</span>
        </div>
        <div className="px-[1ch] py-[0.3lh] whitespace-pre">
          <PeekBody kind={kind} />
        </div>
      </div>
    </div>
  );
}
