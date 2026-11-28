"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "@/components/ui/logo";
import { PixelDots } from "@/components/ui/loaders";

const SEEN_KEY = "boa-splash-seen";

// Covers the first paint until the font is ready, so the hero never flashes in a fallback face.
// Shown once per session; a CSS fallback hides it after 3s even if this never runs.
export function Splash() {
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage can be blocked; just show the splash.
    }
    const minWait = new Promise((r) => setTimeout(r, seen ? 0 : 650));
    let removeTimer = 0;
    Promise.all([document.fonts?.ready, minWait]).then(() => {
      setDone(true);
      removeTimer = window.setTimeout(() => setGone(true), 450);
    });
    return () => window.clearTimeout(removeTimer);
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden={done}
      className={`splash fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-4 bg-[#45b4ee] ${done ? "is-done" : ""}`}
    >
      <span className="crew-hop" style={{ animation: "0.7s ease-out infinite px-hop" }}>
        <LogoMark size={40} />
      </span>
      <span className="flex items-center gap-2 text-[15px] font-semibold text-white">
        Waking up the crew
        <PixelDots />
      </span>
    </div>
  );
}
