import { Reveal } from "@/components/ui/reveal";
import { Tooltip } from "@/components/ui/tooltip";

const TOOLS = [
  { name: "Spreadsheets", color: "#3f8a2f", role: "Sheets and Excel, in whatever shape" },
  { name: "PDF invoices", color: "#e5484d", role: "Read straight off the page" },
  { name: "Databases", color: "#2f6bff", role: "A read-only connection is enough" },
  { name: "SAP S/4HANA", color: "#1f6fb2", role: "Orders, receipts and postings" },
  { name: "GST portal", color: "#f08a24", role: "Supplier filings, checked every morning" },
  { name: "Cluster logs", color: "#7c5cff", role: "Which GPU nodes actually ran" },
  { name: "Yotta · E2E · AWS", color: "#2fbfa5", role: "GPU and cloud invoices" },
  { name: "DMS", color: "#c2383d", role: "Distributor sales, for scheme claims" },
  { name: "Telematics", color: "#2f7f6f", role: "GPS trips, for freight bills" },
  { name: "Chilling-centre lab", color: "#f2b33d", role: "Fat and SNF results, for milk bills" },
  { name: "NVIDIA NIM", color: "#76b900", role: "The model the agents reason with" },
];

function Chip({ name, color, role }: (typeof TOOLS)[number]) {
  return (
    <Tooltip label={role} side="top">
      <span
        tabIndex={0}
        className="flex cursor-default items-center gap-2.5 rounded-xl border-2 border-white bg-white/80 px-4 py-2.5 text-[15px] font-semibold whitespace-nowrap text-[#1f3b5a] shadow-[0_3px_0_rgb(31_59_90/0.08)] transition-transform duration-200 hover:-translate-y-0.5"
      >
        <svg viewBox="0 0 2 2" width={10} height={10} shapeRendering="crispEdges" aria-hidden>
          <rect width={2} height={2} fill={color} />
          <rect width={1} height={1} fill="#ffffff" opacity={0.35} />
        </svg>
        {name}
      </span>
    </Tooltip>
  );
}

export function WorksWith() {
  return (
    <section id="works-with" className="scroll-mt-24 pt-14 pb-6">
      <Reveal className="mx-auto max-w-[1040px] px-6 text-center">
        <p className="text-[14px] font-semibold text-[#1f3b5a]/55">Reads the records your company already keeps</p>
      </Reveal>
      <Reveal delay={120}>
        {/* Top padding leaves room for the tooltips, which would otherwise be clipped. */}
        <div className="marquee-wrap relative -mt-6 overflow-hidden pt-12 pb-3 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
          <div className="marquee flex w-max gap-3 pr-3">
            {[...TOOLS, ...TOOLS].map((t, i) => (
              <span key={i} aria-hidden={i >= TOOLS.length || undefined}>
                <Chip {...t} />
              </span>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
