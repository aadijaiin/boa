"use client";

import { useEffect } from "react";

// A slower, gentler scroll than the browser's built-in smooth scrolling.
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let frame = 0;

export function smoothScrollTo(top: number) {
  cancelAnimationFrame(frame);
  const start = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const end = Math.max(0, Math.min(max, top));
  const distance = end - start;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || Math.abs(distance) < 2) {
    window.scrollTo(0, end);
    return;
  }
  // Longer trips take a little longer, but never drag.
  const duration = Math.min(1700, 900 + Math.abs(distance) * 0.12);
  const t0 = performance.now();

  // Any manual scroll input hands control straight back to the user.
  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
  };
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);

  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    window.scrollTo(0, start + distance * easeInOutCubic(p));
    if (p < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  frame = requestAnimationFrame(step);
}

export function scrollToId(id: string) {
  const el = id === "top" ? document.body : document.getElementById(id);
  if (!el) return false;
  const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  smoothScrollTo(id === "top" ? 0 : el.getBoundingClientRect().top + window.scrollY - offset);
  return true;
}

// Sends every same-page anchor click (#how, /#how) through the slow smooth scroll.
export function useSmoothAnchors() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]");
      if (!a) return;
      const url = new URL(a.getAttribute("href")!, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;
      const id = decodeURIComponent(url.hash.slice(1));
      if (scrollToId(id)) {
        e.preventDefault();
        history.pushState(null, "", id === "top" ? window.location.pathname : `#${id}`);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}
