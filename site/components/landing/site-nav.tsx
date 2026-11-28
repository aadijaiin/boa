"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/ui/logo";
import { ONBOARD_URL } from "./crew";

const LINKS = [
  { id: "how", label: "How it works" },
  { id: "live", label: "Live audit" },
  { id: "crew", label: "Agents" },
  { id: "ask", label: "Ask" },
  { id: "demos", label: "Demos" },
  { id: "faq", label: "FAQ" },
];

// Floating nav that slides in once the hero is mostly scrolled past, with a reading-progress bar.
export function SiteNav() {
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setVisible(y > window.innerHeight * 0.7);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    };
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Highlight whichever section crosses the upper-middle of the screen.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    const ids = [...LINKS.map((l) => l.id), "works-with", "why", "control"];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div
        aria-hidden
        className={`fixed inset-x-0 top-0 z-[510] h-[3px] transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
      >
        <div ref={bar} className="h-full origin-left scale-x-0 bg-[#7bbf38]" />
      </div>
      <header
        inert={!visible}
        className={`fixed inset-x-0 top-0 z-[500] px-3 pt-3 transition duration-300 ease-out sm:px-6 ${
          visible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-4 opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-4 rounded-2xl border-2 border-white bg-[#fbf8ef]/85 py-2 pr-2 pl-4 shadow-[0_4px_0_rgb(31_59_90/0.08)] backdrop-blur-md">
          <a href="#top" className="flex items-center gap-2 text-[20px] leading-none font-semibold tracking-[-0.03em] text-[#1f3b5a]">
            <LogoMark size={14} />
            boa
          </a>
          <nav aria-label="Sections" className="hidden items-center gap-0.5 md:flex">
            {LINKS.map((l) => (
              <a
                key={l.id}
                href={`#${l.id}`}
                aria-current={active === l.id ? "true" : undefined}
                className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors duration-200 ${
                  active === l.id ? "bg-white text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.08)]" : "text-[#1f3b5a]/55 hover:text-[#1f3b5a]"
                }`}
              >
                {l.label}
              </a>
            ))}
            <Link href="/about" className="rounded-lg px-3 py-1.5 text-[14px] font-semibold text-[#1f3b5a]/55 transition-colors hover:text-[#1f3b5a]">
              About
            </Link>
          </nav>
          <a
            href={ONBOARD_URL}
            className="flex items-center gap-2 rounded-xl bg-[#1f3b5a] px-4 py-2 text-[14px] font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
          >
            Onboard
            <span aria-hidden>→</span>
          </a>
        </div>
      </header>
    </>
  );
}
