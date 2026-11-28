import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { OfficeScene } from "@/components/office/office-scene";
import { LogoMark } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "boa HQ · a day at the office",
  description: "Watch boa's agents walk in, settle at their desks, and work the books together.",
};

export default function OfficePage() {
  return (
    <div className="min-h-dvh bg-[#fbf8ef]">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 pt-6">
        <Link href="/" className="flex items-center gap-2 text-[22px] leading-none font-semibold tracking-[-0.03em] text-[#1f3b5a]">
          <LogoMark size={16} />
          boa
        </Link>
        <span className="rounded-full border-2 border-white bg-[#fdf3d8] px-3 py-1 text-[12px] font-bold tracking-[0.06em] text-[#a36a12] uppercase shadow-[0_2px_0_rgb(31_59_90/0.08)]">
          Test UI
        </span>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 pt-10 pb-20">
        <div className="max-w-[640px]">
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-white bg-[#e7f4fb] px-3 py-1 text-[12px] font-semibold tracking-[0.08em] text-[#2f7fb0] uppercase shadow-[0_2px_0_rgb(31_59_90/0.08)]">
            boa HQ
          </span>
          <h1 className="mt-4 text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-[#1f3b5a] sm:text-[56px]">
            A day at the office
          </h1>
          <p className="mt-4 text-[17px] leading-[1.7] text-[#2c4560]">
            The team walks in at nine, boots up, and gets to work: syncing sources, reading cluster logs, closing the
            balance sheet and chasing GST filings. They talk to each other, pass work around, and stop to ask you when
            it matters. Hover a desk to peek at a screen.
          </p>
        </div>

        <div className="mt-10">
          <OfficeScene />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
