"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { LINES } from "./crew";
import { Sprite } from "./sprite";

const CREW = [
  "boa.data",
  "boa.compute",
  "boa.contract",
  "you",
  "boa.payables",
  "boa.logistics",
  "boa.gst",
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Roamer = {
  x: number; // % of container width, sprite's bottom-center
  y: number; // % of container height
  dur: number;
  ease: string;
  left: boolean;
  moving: boolean;
  held: boolean;
  landed: number;
  lean: number;
};

type Drag = { i: number; dx: number; dy: number; lastX: number; t: number };

export function Roamers() {
  const [roamers, setRoamers] = useState<Roamer[]>(() =>
    CREW.map((_, i) => ({
      x: 8 + ((i + 0.5) / CREW.length) * 84,
      y: 72 + (((37 * i) % 100) / 100) * 20,
      dur: 0,
      ease: "linear",
      left: false,
      moving: false,
      held: false,
      landed: 0,
      lean: 0,
    })),
  );
  const state = useRef(roamers);
  const timers = useRef<number[]>([]);
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const leanTimer = useRef(0);
  const reduced = useRef(false);
  const wander = useRef<(i: number) => void>(() => {});
  const [speech, setSpeech] = useState<{ i: number; text: string; n: number } | null>(null);

  const update = (i: number, fn: (r: Roamer) => Roamer) => {
    state.current = state.current.map((r, j) => (j === i ? fn(r) : r));
    setRoamers(state.current);
  };

  // Every few seconds someone who isn't being carried says something.
  useEffect(() => {
    let timer = 0;
    let n = 0;
    const next = (delay: number) => {
      timer = window.setTimeout(() => {
        const free = CREW.map((_, i) => i).filter((i) => !state.current[i].held);
        if (!free.length) return next(1500);
        const i = free[Math.floor(Math.random() * free.length)];
        const lines = LINES[CREW[i]];
        setSpeech({ i, text: lines[Math.floor(Math.random() * lines.length)], n: ++n });
        timer = window.setTimeout(() => {
          setSpeech(null);
          next(2500 + 4000 * Math.random());
        }, 2800);
      }, delay);
    };
    next(1800);
    return () => window.clearTimeout(timer);
  }, []);

  // Alternate between strolling to a random spot and resting.
  useEffect(() => {
    reduced.current = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t = timers.current;
    const step = (i: number) => {
      const r = state.current[i];
      if (r.held) return;
      if (r.moving) {
        update(i, (r) => ({ ...r, moving: false }));
        t[i] = window.setTimeout(() => step(i), 1200 + 3200 * Math.random());
        return;
      }
      const x = 8 + 84 * Math.random();
      const y = 72 + 20 * Math.random();
      const dur = Math.max(1.6, Math.hypot(x - r.x, (y - r.y) * 2) / 4.5);
      update(i, (r) => ({ ...r, x, y, dur, ease: "linear", left: x < r.x, moving: true }));
      t[i] = window.setTimeout(() => step(i), 1000 * dur);
    };
    wander.current = step;
    if (!reduced.current) CREW.forEach((_, i) => (t[i] = window.setTimeout(() => step(i), 400 + 450 * i)));
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);

  const toPercent = (e: PointerEvent) => {
    const box = container.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * 100,
      y: ((e.clientY - box.top) / box.height) * 100,
    };
  };

  const onPointerDown = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    window.clearTimeout(timers.current[i]);
    const p = toPercent(e);
    const box = container.current!.getBoundingClientRect();
    const own = e.currentTarget.getBoundingClientRect();
    const x = ((own.left + own.width / 2 - box.left) / box.width) * 100;
    const y = ((own.bottom - box.top) / box.height) * 100;
    drag.current = { i, dx: x - p.x, dy: y - p.y, lastX: e.clientX, t: e.timeStamp };
    update(i, (r) => ({ ...r, x, y, dur: 0, moving: false, held: true }));
  };

  const onPointerMove = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.i !== i) return;
    const p = toPercent(e);
    const x = clamp(p.x + d.dx, 2, 98);
    const velocity = (e.clientX - d.lastX) / Math.max(8, e.timeStamp - d.t);
    d.lastX = e.clientX;
    d.t = e.timeStamp;
    const lean = clamp(-(28 * velocity), -40, 40);
    update(i, (r) => ({
      ...r,
      x,
      y: clamp(p.y + d.dy, 12, 99),
      lean,
      left: x < r.x || (!(x > r.x) && r.left),
    }));
    window.clearTimeout(leanTimer.current);
    leanTimer.current = window.setTimeout(() => update(i, (r) => ({ ...r, lean: 0 })), 90);
  };

  // Drop back onto the grass, falling faster from higher up.
  const release = (i: number) => () => {
    if (drag.current?.i !== i) return;
    drag.current = null;
    update(i, (r) => {
      const ground = clamp(r.y, 72, 92);
      const dur = ground > r.y + 1 ? Math.min(0.9, 0.25 + 0.7 * Math.sqrt((ground - r.y) / 100)) : 0.15;
      return {
        ...r,
        lean: 0,
        x: clamp(r.x, 8, 92),
        y: ground,
        dur,
        ease: "cubic-bezier(0.55, 0, 1, 0.45)",
        held: false,
        landed: r.landed + 1,
      };
    });
    if (!reduced.current) {
      timers.current[i] = window.setTimeout(() => wander.current(i), 1600 + 1500 * Math.random());
    }
  };

  return (
    <div ref={container} className="pointer-events-none absolute inset-0" aria-hidden>
      {roamers.map((r, i) => {
        const id = CREW[i];
        // Sprites further down the field are closer, so they're drawn larger.
        const size = (id === "you" ? 56 : 44) * (0.78 + 0.32 * (r.held ? 1.25 : clamp((r.y - 72) / 20, 0, 1)));
        return (
          <div
            key={id}
            className={`pointer-events-auto absolute touch-none select-none ${r.held ? "cursor-grabbing" : "cursor-grab"}`}
            onPointerDown={onPointerDown(i)}
            onPointerMove={onPointerMove(i)}
            onPointerUp={release(i)}
            onPointerCancel={release(i)}
            style={{
              left: r.x + "%",
              top: r.y + "%",
              zIndex: r.held ? 400 : Math.round(r.y),
              transform: "translate(-50%, -100%)",
              transition: r.dur ? `left ${r.dur}s ${r.ease}, top ${r.dur}s ${r.ease}` : "none",
            }}
          >
            {speech?.i === i && !r.held && (
              <div
                key={speech.n}
                className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap"
              >
                <div className="px-say relative rounded-lg border-2 border-[#1f3b5a] bg-white px-2 py-1 text-[12px] leading-none font-semibold text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.2)]">
                  {speech.text}
                  <span className="absolute top-full left-1/2 -mt-px size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r-2 border-b-2 border-[#1f3b5a] bg-white" />
                </div>
              </div>
            )}
            <div className="px-lean" style={{ transform: `rotate(${r.lean}deg)` }}>
              <div
                key={r.landed}
                className={r.held ? "px-held" : r.landed ? "px-land" : ""}
                style={
                  {
                    "--px-fall": r.dur + "s",
                    animationDelay: r.held ? -(0.13 * i) + "s" : undefined,
                  } as React.CSSProperties
                }
              >
                <div className={r.moving ? "px-run" : ""} style={{ transform: r.left ? "scaleX(-1)" : undefined }}>
                  <div className="px-kick">
                    <Sprite actorId={id} size={Math.round(size)} working={r.moving || r.held} className="h-auto" />
                  </div>
                </div>
              </div>
            </div>
            <div
              className="mx-auto -mt-1 h-1.5 rounded-full bg-[#3f7a2c]/25 transition-opacity"
              style={{ width: 0.6 * size, opacity: r.held ? 0 : 1 }}
            />
          </div>
        );
      })}
    </div>
  );
}
