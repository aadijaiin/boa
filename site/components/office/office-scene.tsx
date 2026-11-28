"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AGENT_NAMES, LINES } from "../landing/crew";
import { Sprite } from "../landing/sprite";
import { PixelSpinner } from "../ui/loaders";
import { Tooltip } from "../ui/tooltip";
import { useInView } from "../ui/use-in-view";
import { Backdrop } from "./backdrop";
import { Desk, type ScreenKind } from "./desk";
import { ScreenPeek } from "./screens";

// Everything is laid out in the backdrop's 320x180 pixel grid.
const W = 320;
const H = 180;
const AISLE = 132;
const SPEED = 55; // grid pixels per second
const DAY_START = 9 * 60;
const DAY_END = 18 * 60;

type Spot = { x: number; y: number; side: number };

const DESKS: { id: string; cx: number; top: number; kind: ScreenKind; accent: string; task: string }[] = [
  { id: "boa.data", cx: 95, top: 106, kind: "sync", accent: "#f08a24", task: "Syncing 9 data sources" },
  { id: "boa.compute", cx: 160, top: 106, kind: "terminal", accent: "#7c5cff", task: "Reading cluster logs" },
  { id: "boa.contract", cx: 225, top: 106, kind: "doc", accent: "#ffd95c", task: "Citing contract clauses" },
  { id: "boa.payables", cx: 120, top: 140, kind: "sheet", accent: "#45b4ee", task: "Closing the balance sheet" },
  { id: "boa.logistics", cx: 185, top: 140, kind: "trips", accent: "#2f7f6f", task: "Matching trips to GPS" },
  { id: "boa.gst", cx: 250, top: 140, kind: "email", accent: "#e47d97", task: "Chasing GST filings" },
];
const IDS = DESKS.map((d) => d.id);

const seatOf = (id: string): Spot => {
  const d = DESKS.find((d) => d.id === id)!;
  return { x: d.cx - 8, y: d.top + 3, side: d.cx - 30 };
};
const besideDesk = (id: string): Spot => {
  const s = seatOf(id);
  return { x: s.side, y: s.y, side: s.side };
};
const DOOR: Spot = { x: 17, y: 101, side: 17 };
const COFFEE: Spot = { x: 294, y: 108, side: 294 };
const RUG: Spot = { x: 160, y: 172, side: 60 };

// Walk out along your side lane, across the aisle between the desk rows, and in along theirs.
const route = (a: Spot, b: Spot) => [
  { x: a.side, y: a.y },
  { x: a.side, y: AISLE },
  { x: b.side, y: AISLE },
  { x: b.side, y: b.y },
  { x: b.x, y: b.y },
];

type Actor = {
  x: number;
  y: number;
  dur: number;
  left: boolean;
  moving: boolean;
  seated: boolean;
  visible: boolean;
  landed: number;
  cheer: number;
};
type Screen = "off" | "boot" | "on";
type FeedItem = { n: number; time: string; actor: string; text: string };

const fresh = (): Record<string, Actor> =>
  Object.fromEntries(
    [...IDS, "you"].map((id) => [
      id,
      { x: DOOR.x, y: DOOR.y, dur: 0, left: false, moving: false, seated: false, visible: false, landed: 0, cheer: 0 },
    ]),
  );

const clockText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const skyAt = (m: number) =>
  m < 11 * 60 ? "#9fd9f6" : m < 15 * 60 ? "#7cc8f2" : m < 16 * 60 + 30 ? "#a9cde6" : m < 17 * 60 + 15 ? "#f6c58a" : "#e98a6b";

// Scripted moments. Lines are [who, what]; feed is what lands in the activity log.
type Chat = { lines: [string, string][]; feed?: [string, string]; held?: number; emails?: number; toss?: [string, string] };
const CHATS: Chat[] = [
  {
    lines: [
      ["boa.logistics", "@payables PCC/1189 bills 42 trips"],
      ["boa.payables", "how many on GPS?"],
      ["boa.logistics", "36. six ghost trips"],
      ["boa.payables", "holding ₹1.59L then"],
    ],
    feed: ["boa.logistics", "flagged 6 trips with no GPS record"],
    toss: ["boa.logistics", "boa.payables"],
  },
  {
    lines: [
      ["boa.gst", "Anand Cartons hasn't filed GSTR-1"],
      ["boa.contract", "input credit at risk?"],
      ["boa.gst", "₹2.16L of it, yes"],
      ["boa.gst", "emailing them now"],
    ],
    feed: ["boa.gst", "emailed Anand Cartons about a missing GSTR-1"],
    emails: 1,
  },
  {
    lines: [
      ["boa.compute", "Yotta billed past shutdown"],
      ["boa.data", "logs synced, check n09"],
      ["boa.compute", "14 hrs after the drain!"],
      ["boa.contract", "§4.2 backs us up"],
    ],
    feed: ["boa.compute", "found 14.4 GPU-hours billed after shutdown"],
    toss: ["boa.contract", "boa.compute"],
  },
  {
    lines: [
      ["boa.payables", "GPF/1187 looks familiar…"],
      ["boa.data", "same bill, sent twice"],
      ["boa.payables", "blocking ₹4.25L"],
    ],
    feed: ["boa.payables", "blocked a duplicate payment of ₹4,24,800"],
    held: 424800,
  },
  {
    lines: [
      ["boa.data", "chai at 4?"],
      ["boa.gst", "only if it's GST-free"],
      ["boa.compute", "lol"],
    ],
  },
  {
    lines: [
      ["boa.contract", "who signed the reefer contract?"],
      ["boa.data", "procurement head, per the graph"],
      ["boa.contract", "adding it to the case"],
    ],
    feed: ["boa.contract", "attached the signed reefer contract"],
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
    feed: ["boa.payables", "printed PCC/26/1189 for the Logistics Auditor"],
    print: true,
  },
  {
    from: "boa.contract",
    to: "boa.compute",
    lines: [
      ["boa.contract", "clause 4.2, highlighted"],
      ["boa.compute", "you're the best"],
    ],
    feed: ["boa.contract", "walked the Yotta clause over to the Compute Auditor"],
  },
  {
    from: "boa.data",
    to: "boa.gst",
    lines: [
      ["boa.data", "new GST portal pull"],
      ["boa.gst", "ooh, 3 late filers"],
    ],
    feed: ["boa.data", "synced supplier filings from the GST portal"],
  },
];

const COFFEE_LINES = ["☕ refuel time", "brb, coffee", "decaf? never"];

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
  { kind: "chat", i: 4 },
  { kind: "coffee" },
  { kind: "visit", i: 2 },
  { kind: "chat", i: 5 },
];

class Stopped extends Error {}

export function OfficeScene() {
  const [actors, setActors] = useState(fresh);
  const actorsRef = useRef(actors);
  const [bubbles, setBubbles] = useState<Record<string, { text: string; n: number }>>({});
  const [screens, setScreens] = useState<Record<string, Screen>>({});
  const [door, setDoor] = useState(false);
  const [printing, setPrinting] = useState(0);
  const [brewing, setBrewing] = useState(false);
  const [minutes, setMinutes] = useState(DAY_START);
  const minutesRef = useRef(DAY_START);
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [spotlight, setSpotlight] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [peek, setPeek] = useState(true);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [kpi, setKpi] = useState({ bills: 0, held: 0, emails: 0, chats: 0 });
  const [ask, setAsk] = useState<"closed" | "open" | "approving">("closed");
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const run = useRef<AbortController | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fx = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState(3);
  const [viewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.35 });
  const seq = useRef(0);

  // Sprites are 16 grid pixels wide, so they stay on the same pixel grid as the room.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setUnit(e.contentRect.width / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const update = useCallback((id: string, patch: Partial<Actor>) => {
    actorsRef.current = { ...actorsRef.current, [id]: { ...actorsRef.current[id], ...patch } };
    setActors(actorsRef.current);
  }, []);

  const log = useCallback((actor: string, text: string) => {
    const item = { n: ++seq.current, time: clockText(minutesRef.current), actor, text };
    setFeed((f) => [item, ...f].slice(0, 40));
  }, []);

  // ---------- the director ----------

  const startDay = useCallback(() => {
    run.current?.abort();
    const ctl = new AbortController();
    run.current = ctl;
    const { signal } = ctl;

    const sleep = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(new Stopped());
        const t = window.setTimeout(resolve, ms);
        signal.addEventListener("abort", () => {
          window.clearTimeout(t);
          reject(new Stopped());
        }, { once: true });
      });

    const walk = async (id: string, points: { x: number; y: number }[]) => {
      update(id, { moving: true });
      for (const p of points) {
        const a = actorsRef.current[id];
        const d = Math.hypot(p.x - a.x, p.y - a.y);
        if (d < 0.5) continue;
        const dur = d / SPEED;
        update(id, { x: p.x, y: p.y, dur, left: p.x < a.x - 0.1 ? true : p.x > a.x + 0.1 ? false : a.left });
        await sleep(dur * 1000);
      }
      update(id, { moving: false, dur: 0 });
    };

    let doorTimer = 0;
    const openDoor = () => {
      setDoor(true);
      window.clearTimeout(doorTimer);
      doorTimer = window.setTimeout(() => setDoor(false), 1400);
    };

    const say = (id: string, text: string, ms = 2300) => {
      const n = ++seq.current;
      setBubbles((b) => ({ ...b, [id]: { text, n } }));
      window.setTimeout(() => setBubbles((b) => (b[id]?.n === n ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== id)) : b)), ms);
    };

    const sit = (id: string) => update(id, { seated: true, landed: actorsRef.current[id].landed + 1 });
    const stand = (id: string) => update(id, { seated: false });

    const toss = (from: string, to: string) => {
      const box = stage.current?.getBoundingClientRect();
      const layer = fx.current;
      if (!box || !layer) return;
      const u = box.width / W;
      const a = seatOf(from);
      const b = seatOf(to);
      const el = document.createElement("div");
      el.innerHTML =
        '<svg viewBox="0 0 6 7" width="100%" height="100%" shape-rendering="crispEdges"><rect width="6" height="7" fill="#fbfbf8"/><rect x="1" y="1" width="4" height="1" fill="#45b4ee"/><rect x="1" y="3" width="3" height="1" fill="#1f3b5a" opacity=".35"/><rect x="1" y="5" width="4" height="1" fill="#1f3b5a" opacity=".35"/></svg>';
      Object.assign(el.style, { position: "absolute", left: `${a.x * u}px`, top: `${(a.y - 14) * u}px`, width: `${6 * u}px`, height: `${7 * u}px` });
      layer.appendChild(el);
      const dx = (b.x - a.x) * u;
      const dy = (b.y - a.y) * u;
      const anim = el.animate(
        [
          { transform: "translate(0, 0) rotate(0deg)" },
          { transform: `translate(${dx / 2}px, ${dy / 2 - 34 * u}px) rotate(180deg)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) rotate(360deg)` },
        ],
        { duration: 1100, easing: "steps(12, end)" },
      );
      anim.onfinish = () => el.remove();
    };

    const confetti = (x: number, y: number) => {
      const box = stage.current?.getBoundingClientRect();
      const layer = fx.current;
      if (!box || !layer) return;
      const u = box.width / W;
      const colors = ["#ff9fbd", "#ffd95c", "#9bd551", "#45b4ee", "#c3aeff", "#ffffff"];
      for (let i = 0; i < 36; i++) {
        const el = document.createElement("span");
        Object.assign(el.style, {
          position: "absolute",
          left: `${x * u}px`,
          top: `${(y - 18) * u}px`,
          width: `${2 * u}px`,
          height: `${2 * u}px`,
          background: colors[i % colors.length],
        });
        layer.appendChild(el);
        const angle = (Math.PI * 2 * i) / 36 + Math.random() * 0.4;
        const dist = (30 + Math.random() * 40) * u;
        const anim = el.animate(
          [
            { transform: "translate(0,0)", opacity: 1 },
            { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 20 * u}px)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${Math.cos(angle) * dist * 1.1}px, ${Math.sin(angle) * dist + 30 * u}px)`, opacity: 0 },
          ],
          { duration: 1400 + Math.random() * 500, easing: "steps(14, end)" },
        );
        anim.onfinish = () => el.remove();
      }
    };

    const chat = async (c: Chat) => {
      for (const [who, text] of c.lines) {
        say(who, text);
        setKpi((k) => ({ ...k, chats: k.chats + 1 }));
        await sleep(2400);
      }
      if (c.toss) toss(...c.toss);
      if (c.feed) log(...c.feed);
      if (c.held) setKpi((k) => ({ ...k, held: k.held + c.held! }));
      if (c.emails) setKpi((k) => ({ ...k, emails: k.emails + c.emails! }));
    };

    const visit = async (v: Visit) => {
      stand(v.from);
      if (v.print) {
        setPrinting((p) => p + 1);
        log(v.from, "sent a bill to the printer");
      }
      await walk(v.from, route(seatOf(v.from), besideDesk(v.to)));
      for (const [who, text] of v.lines) {
        say(who, text);
        await sleep(2300);
      }
      toss(v.from, v.to);
      log(...v.feed);
      await sleep(600);
      await walk(v.from, route(besideDesk(v.to), seatOf(v.from)));
      sit(v.from);
    };

    const coffee = async (id: string) => {
      stand(id);
      await walk(id, route(seatOf(id), COFFEE));
      update(id, { left: false });
      setBrewing(true);
      say(id, COFFEE_LINES[Math.floor(Math.random() * COFFEE_LINES.length)]);
      await sleep(2600);
      setBrewing(false);
      await walk(id, route(COFFEE, seatOf(id)));
      sit(id);
    };

    const you = async () => {
      openDoor();
      update("you", { x: DOOR.x, y: DOOR.y, visible: true, dur: 0 });
      await walk("you", route(DOOR, RUG));
      say("you", "morning, team!");
      await sleep(900);
      say("boa.logistics", "need your OK on PCC/1189", 3000);
      await sleep(700);
      setAsk("open");
      const ok = await Promise.race([
        new Promise<boolean>((resolve) => (answer.current = resolve)),
        sleep(14000).then(() => false),
      ]);
      answer.current = null;
      if (ok) {
        setAsk("approving");
        await sleep(700);
        setAsk("closed");
        say("you", "approved ✓");
        confetti(RUG.x, RUG.y);
        IDS.forEach((id) => update(id, { cheer: actorsRef.current[id].cheer + 1 }));
        update("you", { cheer: actorsRef.current.you.cheer + 1 });
        setKpi((k) => ({ ...k, held: k.held + 159300 }));
        log("you", "approved the ₹1,59,300 short-pay to Patel Cold Chain");
        await sleep(900);
        say("boa.payables", "paying ₹7,88,900 now");
        say("boa.logistics", "woohoo!");
        await sleep(2000);
      } else {
        setAsk("closed");
        say("you", "let me sleep on it");
        log("you", "left the short-pay for later");
        await sleep(1800);
      }
      await walk("you", route(RUG, DOOR));
      openDoor();
      await sleep(300);
      update("you", { visible: false });
      return ok;
    };

    const day = async () => {
      // Reset the room.
      actorsRef.current = fresh();
      setActors(actorsRef.current);
      setBubbles({});
      setScreens({});
      setFeed([]);
      setKpi({ bills: 0, held: 0, emails: 0, chats: 0 });
      setAsk("closed");
      minutesRef.current = DAY_START;
      setMinutes(DAY_START);
      setPhase("running");
      log("you", "unlocked the office");

      // Everyone walks in and settles down.
      await Promise.all(
        IDS.map(async (id, i) => {
          await sleep(600 + i * 1300);
          openDoor();
          update(id, { x: DOOR.x, y: DOOR.y, visible: true, dur: 0 });
          await walk(id, route(DOOR, seatOf(id)));
          sit(id);
          say(id, LINES[id][0], 1800);
          setScreens((s) => ({ ...s, [id]: "boot" }));
          await sleep(1400);
          setScreens((s) => ({ ...s, [id]: "on" }));
          log(id, `clocked in · ${DESKS.find((d) => d.id === id)!.task.toLowerCase()}`);
        }),
      );

      // The working day.
      let i = 0;
      let approved = false;
      while (minutesRef.current < DAY_END - 25) {
        await sleep(1800 + Math.random() * 1600);
        const step: Step = i < PLAN.length ? PLAN[i] : PLAN[Math.floor(Math.random() * PLAN.length)];
        i++;
        if (step.kind === "chat") await chat(CHATS[step.i]);
        else if (step.kind === "visit") await visit(VISITS[step.i]);
        else if (step.kind === "coffee") await coffee(IDS[Math.floor(Math.random() * IDS.length)]);
        else if (!approved) approved = await you();
      }

      // Pack up and head home.
      log("you", "called it a day");
      IDS.forEach((id, k) => window.setTimeout(() => say(id, ["good night!", "see you tomorrow", "bye!"][k % 3], 1800), k * 200));
      await sleep(1200);
      await Promise.all(
        IDS.map(async (id, k) => {
          await sleep(k * 900);
          setScreens((s) => ({ ...s, [id]: "off" }));
          stand(id);
          await walk(id, route(seatOf(id), DOOR));
          openDoor();
          update(id, { visible: false });
        }),
      );
      setPhase("done");
    };

    day().catch((e) => {
      if (!(e instanceof Stopped)) throw e;
    });
  }, [log, update]);

  // Start the day once the office scrolls into view.
  useEffect(() => {
    if (!inView || phase !== "idle") return;
    const t = window.setTimeout(startDay, 300);
    return () => window.clearTimeout(t);
  }, [inView, phase, startDay]);

  useEffect(() => () => run.current?.abort(), []);

  // The clock: one in-game minute every 250ms.
  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => {
      minutesRef.current = Math.min(DAY_END, minutesRef.current + 1);
      setMinutes(minutesRef.current);
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  // Seated agents chip away at the pile of bills.
  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => {
      const working = IDS.filter((a) => actorsRef.current[a].seated).length;
      if (working) setKpi((k) => ({ ...k, bills: k.bills + Math.ceil(Math.random() * working) }));
    }, 1300);
    return () => window.clearInterval(id);
  }, [phase]);

  // The screen spotlight moves from desk to desk.
  useEffect(() => {
    if (phase !== "running") return;
    let k = 0;
    const id = window.setInterval(() => {
      const on = IDS.filter((a) => actorsRef.current[a].seated);
      if (on.length) setSpotlight(on[k++ % on.length]);
    }, 5200);
    return () => window.clearInterval(id);
  }, [phase]);

  const restart = () => {
    run.current?.abort();
    setSpotlight(null);
    startDay();
  };

  const poke = (id: string) => {
    const lines = LINES[id];
    const n = ++seq.current;
    setBubbles((b) => ({ ...b, [id]: { text: lines[n % lines.length], n } }));
    window.setTimeout(() => setBubbles((b) => (b[id]?.n === n ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== id)) : b)), 2000);
  };

  const focus = hover ?? spotlight;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const dayProgress = (minutes - DAY_START) / (DAY_END - DAY_START);

  return (
    <div ref={viewRef}>
      {/* Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 rounded-xl border-2 border-white bg-white px-3 py-2 font-mono text-[15px] font-semibold text-[#1f3b5a] tabular-nums shadow-[0_3px_0_rgb(31_59_90/0.08)]">
            <span className={`size-2 rounded-full ${phase === "running" ? "live-ping bg-[#7bbf38]" : "bg-[#1f3b5a]/25"}`} />
            {clockText(minutes)}
          </span>
          <div className="hidden h-2 w-40 overflow-hidden rounded-full bg-[#1f3b5a]/10 sm:block" aria-label="Day progress">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#9fd9f6,#7cc8f2,#f6c58a,#e98a6b)] transition-[width] duration-300" style={{ width: `${dayProgress * 100}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={peek}
            onClick={() => setPeek((p) => !p)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-[14px] font-semibold text-[#1f3b5a] transition-colors hover:bg-[#1f3b5a]/5"
          >
            <span className={`relative h-5 w-9 rounded-full transition-colors ${peek ? "bg-[#7bbf38]" : "bg-[#1f3b5a]/20"}`}>
              <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform duration-200 ${peek ? "translate-x-4" : ""}`} />
            </span>
            Peek at screens
          </button>
          <Tooltip label="Back to 09:00, doors closed" side="bottom" align="end">
            <button
              type="button"
              onClick={restart}
              className="flex items-center gap-2 rounded-xl bg-[#1f3b5a] px-4 py-2 text-[14px] font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M2.5 8a5.5 5.5 0 1 0 1.7-4M2.5 2.5v3h3" />
              </svg>
              Restart day
            </button>
          </Tooltip>
        </div>
      </div>

      {/* The office */}
      <div className="-mx-6 overflow-x-auto px-6 pb-2 sm:mx-0 sm:px-0">
        <div className="min-w-[720px] overflow-hidden rounded-[22px] border-4 border-white shadow-[0_6px_0_rgb(31_59_90/0.14)] ring-1 ring-[#1f3b5a]/10">
          <div ref={stage} className="relative aspect-video w-full select-none" style={{ backgroundColor: "#f3ead7" }}>
            <Backdrop
              sky={skyAt(minutes)}
              lampsOn={minutes >= 16 * 60 + 30}
              doorOpen={door}
              minutes={minutes}
              printing={printing}
              brewing={brewing}
            />

            {/* Evening tint */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[900] bg-[#f29b6b] mix-blend-multiply transition-opacity duration-[3000ms]"
              style={{ opacity: minutes >= 17 * 60 ? 0.14 : 0 }}
            />

            {/* Desks */}
            {DESKS.map((d) => (
              <div
                key={d.id}
                className="group absolute cursor-pointer"
                style={{ left: pct(d.cx - 24, W), top: pct(d.top - 14, H), width: pct(48, W), height: pct(32, H), zIndex: d.top + 18 }}
                onMouseEnter={() => setHover(d.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => actors[d.id].seated && poke(d.id)}
              >
                <Desk kind={d.kind} on={screens[d.id] === "on" || screens[d.id] === "boot"} booting={screens[d.id] === "boot"} accent={d.accent} />
                <span className="pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 rounded-md bg-[#1f3b5a] px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  {AGENT_NAMES[d.id]}
                </span>
              </div>
            ))}

            {/* People */}
            {Object.entries(actors).map(([id, a]) =>
              a.visible ? (
                <div
                  key={id}
                  className="pointer-events-none absolute"
                  style={{
                    left: pct(a.x, W),
                    top: pct(a.y, H),
                    zIndex: Math.round(a.y),
                    transform: "translate(-50%, -100%)",
                    transition: a.dur ? `left ${a.dur}s linear, top ${a.dur}s linear` : "none",
                  }}
                >
                  {bubbles[id] && (
                    <div key={bubbles[id].n} className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap">
                      <div className="px-say relative rounded-lg border-2 border-[#1f3b5a] bg-white px-2 py-1 text-[11px] leading-none font-semibold text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.2)]" style={{ animationDuration: "2.4s" }}>
                        {bubbles[id].text}
                        <span className="absolute top-full left-1/2 -mt-px size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r-2 border-b-2 border-[#1f3b5a] bg-white" />
                      </div>
                    </div>
                  )}
                  <div key={`c${a.cheer}`} className={a.cheer ? "cheer" : undefined}>
                    <div key={`l${a.landed}`} className={a.landed ? "px-land" : undefined}>
                      <div className={a.moving ? "px-run" : undefined} style={{ transform: a.left ? "scaleX(-1)" : undefined }}>
                        <Sprite actorId={id} size={Math.round(unit * 16)} working={a.moving || (a.seated && screens[id] === "on")} />
                      </div>
                    </div>
                  </div>
                  {!a.seated && <div className="mx-auto -mt-1 h-1.5 rounded-full bg-[#5e432b]/25" style={{ width: unit * 10 }} />}
                </div>
              ) : null,
            )}

            {/* Screen peek */}
            {peek && focus && screens[focus] === "on" && (hover || Object.keys(bubbles).length === 0) && (() => {
              const d = DESKS.find((d) => d.id === focus)!;
              return (
                <div
                  key={focus}
                  className="pointer-events-none absolute z-[700]"
                  style={{ left: pct(d.cx + 10, W), top: pct(d.top - 12, H), transform: "translate(-50%, -100%)" }}
                >
                  <div className="done-pop origin-bottom">
                    <ScreenPeek kind={d.kind} />
                    <span className="mx-auto -mt-1 block size-3 rotate-45 border-r-2 border-b-2 border-white bg-white" />
                  </div>
                </div>
              );
            })()}

            {/* Paper and confetti */}
            <div ref={fx} className="pointer-events-none absolute inset-0 z-[800]" />

            {/* Your approval */}
            {ask !== "closed" && (
              <div className="done-pop absolute top-3 right-3 z-[950] w-[270px] rounded-2xl border-2 border-white bg-white p-3.5 shadow-[0_6px_0_rgb(31_59_90/0.18)] ring-1 ring-[#1f3b5a]/10">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-[#e7f4fb]">
                    <Sprite actorId="boa.logistics" size={24} />
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-[#a36a12]">Needs your OK</p>
                    <p className="text-[13px] leading-tight font-semibold text-[#1f3b5a]">Short-pay transporter ₹1,59,300</p>
                  </div>
                </div>
                <p className="mt-2 text-[12px] leading-snug text-[#2c4560]/80">
                  Patel Cold Chain billed 42 trips; GPS and receipts back 36. Pay ₹7,88,900 and hold the rest.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => answer.current?.(true)}
                    disabled={ask === "approving"}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1f3b5a] py-2 text-[13px] font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait"
                  >
                    {ask === "approving" ? <PixelSpinner size={12} /> : null}
                    {ask === "approving" ? "Approving" : "Approve"}
                  </button>
                  <button
                    type="button"
                    onClick={() => answer.current?.(false)}
                    disabled={ask === "approving"}
                    className="rounded-xl px-3 py-2 text-[13px] font-semibold text-[#1f3b5a]/60 transition-colors hover:bg-[#1f3b5a]/5 hover:text-[#1f3b5a]"
                  >
                    Not now
                  </button>
                </div>
                {ask === "open" && (
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#1f3b5a]/8">
                    <div className="h-full origin-left rounded-full bg-[#f2b33d]" style={{ animation: "14s linear forwards ask-timer" }} />
                  </div>
                )}
              </div>
            )}

            {/* Doors-closed and end-of-day states */}
            {phase !== "running" && (
              <div className="absolute inset-0 z-[960] flex items-center justify-center bg-[#1f3b5a]/35 backdrop-blur-[2px]">
                <div className="done-pop w-[300px] rounded-2xl border-4 border-white bg-[#fbf8ef] p-5 text-center shadow-[0_6px_0_rgb(31_59_90/0.2)]">
                  {phase === "idle" ? (
                    <>
                      <p className="flex items-center justify-center gap-2 text-[15px] font-semibold text-[#1f3b5a]">
                        <PixelSpinner size={14} />
                        Unlocking the office
                      </p>
                      <p className="mt-1 text-[13px] text-[#2c4560]/70">The team arrives at 09:00.</p>
                    </>
                  ) : (
                    <>
                      <p className="text-[22px] font-semibold tracking-[-0.02em] text-[#1f3b5a]">That&apos;s a wrap</p>
                      <p className="mt-1 text-[13px] text-[#2c4560]/70">18:00 · everyone&apos;s headed home</p>
                      <dl className="mt-4 grid grid-cols-2 gap-2 text-left">
                        {[
                          ["Bills checked", kpi.bills.toLocaleString("en-IN")],
                          ["Held back", `₹${kpi.held.toLocaleString("en-IN")}`],
                          ["Emails sent", kpi.emails],
                          ["Team chats", kpi.chats],
                        ].map(([k, v]) => (
                          <div key={k as string} className="rounded-xl bg-white px-3 py-2">
                            <dt className="text-[11px] font-semibold text-[#1f3b5a]/50">{k}</dt>
                            <dd className="text-[16px] font-semibold text-[#1f3b5a] tabular-nums">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <button
                        type="button"
                        onClick={restart}
                        className="mt-4 w-full rounded-xl bg-[#1f3b5a] py-2.5 text-[14px] font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
                      >
                        Start another day
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Below the office: numbers, the feed, and who's who */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Bills checked", value: kpi.bills.toLocaleString("en-IN"), tip: "Every line matched against the other records" },
              { label: "Held back", value: `₹${kpi.held.toLocaleString("en-IN")}`, tip: "Money not paid out because nothing supported it" },
              { label: "Emails sent", value: kpi.emails, tip: "Vendor follow-ups, only where policy allows" },
              { label: "Team chats", value: kpi.chats, tip: "Agents coordinating on a case" },
            ].map((s) => (
              <Tooltip key={s.label} label={s.tip} wide className="block">
                <div tabIndex={0} className="w-full rounded-2xl border-2 border-white bg-white/70 p-4 shadow-[0_4px_0_rgb(31_59_90/0.08)]">
                  <p className="text-[12px] font-semibold text-[#1f3b5a]/50">{s.label}</p>
                  <p key={String(s.value)} className="el-enter mt-1 rounded-md text-[24px] leading-none font-semibold tracking-[-0.03em] text-[#1f3b5a] tabular-nums">
                    {s.value}
                  </p>
                </div>
              </Tooltip>
            ))}
          </div>
          <div className="rounded-2xl border-2 border-white bg-white/70 p-4 shadow-[0_4px_0_rgb(31_59_90/0.08)]">
            <p className="text-[13px] font-semibold text-[#1f3b5a]">Who&apos;s who</p>
            <p className="text-[12px] text-[#2c4560]/60">Hover a name to peek at their screen, or click a desk to say hi.</p>
            <ul className="mt-3 grid grid-cols-2 gap-1.5">
              {DESKS.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setHover(d.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(d.id)}
                    onBlur={() => setHover(null)}
                    onClick={() => actors[d.id].seated && poke(d.id)}
                    className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors ${focus === d.id ? "bg-[#e7f4fb]" : "hover:bg-[#1f3b5a]/5"}`}
                  >
                    <Sprite actorId={d.id} size={22} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-[#1f3b5a]">{AGENT_NAMES[d.id]}</span>
                      <span className="block truncate text-[11px] text-[#2c4560]/60">{d.task}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex min-h-[340px] flex-col rounded-2xl border-2 border-white bg-white/70 shadow-[0_4px_0_rgb(31_59_90/0.08)]">
          <div className="flex items-center justify-between border-b-2 border-[#1f3b5a]/6 px-4 py-3">
            <p className="text-[13px] font-semibold text-[#1f3b5a]">Activity</p>
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#3f8a2f]">
              <span className={`size-1.5 rounded-full ${phase === "running" ? "live-ping bg-[#7bbf38]" : "bg-[#1f3b5a]/25"}`} />
              {phase === "running" ? "Live" : phase === "done" ? "Closed" : "Waiting"}
            </span>
          </div>
          <ol className="max-h-[420px] flex-1 overflow-y-auto px-2 py-2">
            {feed.length === 0 && (
              <li className="space-y-2 px-2 py-2">
                <span className="skeleton block h-3 w-3/4 rounded-md" />
                <span className="skeleton block h-3 w-1/2 rounded-md" />
              </li>
            )}
            {feed.map((f) => (
              <li key={f.n} className="el-enter flex items-start gap-2.5 rounded-xl px-2 py-2">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#e7f4fb]">
                  <Sprite actorId={f.actor} size={18} />
                </span>
                <p className="min-w-0 flex-1 text-[13px] leading-snug text-[#2c4560]">
                  <span className="font-semibold text-[#1f3b5a]">{AGENT_NAMES[f.actor]}</span> {f.text}
                </p>
                <span className="shrink-0 font-mono text-[11px] text-[#1f3b5a]/40 tabular-nums">{f.time}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
