import { useId } from "react";

// Column heights (in 6px blocks) for one 96px tile of grass tufts, roughly the meadow's own pixel size.
const PX = 6;
const TUFTS = [3, 2, 3, 1, 2, 3, 2, 1, 3, 2, 1, 2, 3, 1, 2, 2];

const safeId = (id: string) => id.replace(/[^a-zA-Z0-9]/g, "");

// Grass hanging down over the next section, e.g. where the meadow meets the page.
export function GrassEdge({
  grass = "#7bbf38",
  shade = "#6aae2e",
  ground = "#fbf8ef",
  className = "",
}: {
  grass?: string;
  shade?: string;
  ground?: string;
  className?: string;
}) {
  const id = "g" + safeId(useId());
  return (
    <svg aria-hidden shapeRendering="crispEdges" className={`block h-6 w-full ${className}`}>
      <defs>
        <pattern id={id} width={TUFTS.length * PX} height={24} patternUnits="userSpaceOnUse">
          <rect width={TUFTS.length * PX} height={24} fill={ground} />
          {TUFTS.map((h, i) => (
            <rect key={i} x={i * PX} y={0} width={PX} height={(h + 1) * PX} fill={grass} />
          ))}
          {TUFTS.map((h, i) => (h > 1 ? <rect key={"s" + i} x={i * PX} y={h * PX} width={PX} height={PX} fill={shade} /> : null))}
        </pattern>
      </defs>
      <rect width="100%" height={24} fill={`url(#${id})`} />
    </svg>
  );
}

// A checkerboard band that blends one flat colour into the next, like the sky bands in the meadow.
export function DitherEdge({ from, to, className = "" }: { from: string; to: string; className?: string }) {
  const id = "d" + safeId(useId());
  return (
    <svg aria-hidden shapeRendering="crispEdges" className={`block h-4 w-full ${className}`}>
      <defs>
        <pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse">
          <rect width={8} height={8} fill={from} />
          <rect width={4} height={4} fill={to} />
          <rect x={4} y={4} width={4} height={4} fill={to} />
        </pattern>
      </defs>
      <rect width="100%" height={8} fill={`url(#${id})`} />
      <rect y={8} width="100%" height={8} fill={to} />
    </svg>
  );
}
