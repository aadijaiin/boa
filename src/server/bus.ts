import { EventEmitter } from "node:events";

export type BusEvent =
  | { type: "changed"; scope?: string }
  | { type: "handoff"; from: string; to: string; workItemId: string; label: string }
  | { type: "step"; agentId: string | null; workItemId: string; title: string; card: string }
  | { type: "toast"; text: string; agentId?: string; workItemId?: string }
  | { type: "onboarding"; phase: string; data?: unknown };

type G = typeof globalThis & { __sabhaBus?: EventEmitter };

function bus() {
  const g = globalThis as G;
  if (!g.__sabhaBus) {
    g.__sabhaBus = new EventEmitter();
    g.__sabhaBus.setMaxListeners(200);
  }
  return g.__sabhaBus;
}

export function emit(companyId: string, ev: BusEvent) {
  bus().emit(companyId, ev);
}

export function subscribe(companyId: string, fn: (ev: BusEvent) => void) {
  bus().on(companyId, fn);
  return () => bus().off(companyId, fn);
}
