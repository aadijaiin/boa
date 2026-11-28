import { SPRITES, type Rect } from "./sprites";

// boa's agents reuse the base sprites, some with a palette swap so every seat looks distinct.
const LOOKS: Record<string, { base: string; swap?: Record<string, string>; delay: string }> = {
  "boa.data": { base: "agent.capacity", delay: "1.9s" },
  "boa.compute": { base: "agent.compute", delay: "0s" },
  "boa.revenue": { base: "agent.budget", delay: "0.7s" },
  "boa.contract": { base: "agent.finance", delay: "1.3s" },
  "boa.gst": { base: "agent.policy", swap: { "#8a6bc0": "#e47d97", "#2f2b4d": "#6b2a45" }, delay: "2.2s" },
  "boa.payables": { base: "agent.vendor", delay: "2.6s" },
  "boa.procurement": { base: "agent.capacity", swap: { "#f5c518": "#7bbf38", "#f08a24": "#2f8fd6", "#fff1a6": "#d9f2b8" }, delay: "0.4s" },
  "boa.trade": {
    base: "agent.compute",
    swap: { "#9a6a44": "#c2383d", "#d0a463": "#e2574c", "#6e4528": "#7a2430", "#a87d42": "#a8323a" },
    delay: "1.6s",
  },
  "boa.logistics": { base: "agent.vendor", swap: { "#3f4f86": "#2f7f6f", "#55555e": "#3d6b5f", "#c6d600": "#f2b33d" }, delay: "1.1s" },
  "boa.liaison": { base: "agent.vendor", swap: { "#3f4f86": "#c76a1e", "#55555e": "#6b5a4e" }, delay: "2.9s" },
  "boa.controls": { base: "agent.policy", delay: "3.1s" },
  you: { base: "you", delay: "0s" },
};

const recolor = (rects: Rect[], swap?: Record<string, string>): Rect[] =>
  swap ? rects.map(([x, y, w, h, fill]) => [x, y, w, h, swap[fill] ?? fill]) : rects;

export function Sprite({
  actorId,
  size = 48,
  working = false,
  className = "",
}: {
  actorId: string;
  size?: number;
  working?: boolean;
  className?: string;
}) {
  const look = LOOKS[actorId];
  const sprite = look && SPRITES[look.base];
  if (!sprite) return null;
  const body = recolor(sprite.body, look.swap);
  const blink = recolor(sprite.blink, look.swap);
  return (
    <svg
      viewBox="0 -1 16 17"
      width={size}
      height={(17 * size) / 16}
      shapeRendering="crispEdges"
      aria-hidden
      className={`shrink-0 overflow-visible ${className}`}
    >
      <g>
        <g className={working ? "px-bob-fast" : "px-bob"} style={{ animationDelay: look.delay }}>
          {body.map(([x, y, w, h, fill], i) => (
            <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
          ))}
          <g className="px-blink" style={{ animationDelay: look.delay }}>
            {blink.map(([x, y, w, h, fill], i) => (
              <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}
