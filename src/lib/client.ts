"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { snapshot, workItemDetail } from "@/server/queries";

export type Snapshot = NonNullable<Awaited<ReturnType<typeof snapshot>>>;
export type AgentView = Snapshot["agents"][number];
export type WorkItemView = Snapshot["workItems"][number];
export type Detail = NonNullable<Awaited<ReturnType<typeof workItemDetail>>>;

export type LiveHandoff = { id: string; from: string; to: string; workItemId: string; label: string; at: number };
export type Toast = { text: string; agentId?: string; workItemId?: string; at: number };
type PolledEvent = { id: number; type: string; from: string; to: string; workItemId: string; label: string; text: string; agentId?: string };

export async function api<T = unknown>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
  return data as T;
}

/** Live company state: snapshot + a short poll for events (works across serverless instances). */
export function useCompany(id: string) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [handoffs, setHandoffs] = useState<LiveHandoff[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [version, setVersion] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const s = await api<Snapshot>(`/api/c/${id}/state`);
      setSnap(s);
      setVersion((v) => v + 1);
    } catch {
      /* ignore */
    }
  }, [id]);

  const schedule = useCallback(() => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      refresh();
    }, 250);
  }, [refresh]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    let cursor = -1;
    let stop = false;
    let t: ReturnType<typeof setTimeout> | undefined;
    let lastFull = Date.now();
    const loop = async () => {
      if (stop) return;
      if (document.visibilityState === "visible") {
        try {
          const r = await api<{ cursor: number; events: PolledEvent[] }>(`/api/c/${id}/events?after=${cursor}`);
          cursor = r.cursor;
          for (const ev of r.events) {
            if (ev.type === "handoff") {
              const h = { id: `${ev.workItemId}-${ev.id}`, from: ev.from, to: ev.to, workItemId: ev.workItemId, label: ev.label, at: Date.now() };
              setHandoffs((xs) => [...xs.filter((x) => Date.now() - x.at < 8000), h]);
            }
            if (ev.type === "toast") setToast({ text: ev.text, agentId: ev.agentId, workItemId: ev.workItemId, at: Date.now() });
          }
          if (r.events.some((ev) => ev.type === "changed" || ev.type === "step" || ev.type === "handoff") || Date.now() - lastFull > 15000) {
            lastFull = Date.now();
            schedule();
          }
        } catch {
          /* offline or cold start; try again */
        }
      }
      t = setTimeout(loop, 1200);
    };
    loop();
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [id, refresh, schedule]);

  return { snap, handoffs, toast, refresh, version };
}

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** A clock that ticks in state, so render stays pure. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
