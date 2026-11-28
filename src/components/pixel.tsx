"use client";

/*
 * boa's pixel employees. Each character is built from a shared 16×16 body plus a
 * hairstyle/headwear, a shirt colour and a small prop for its job, then drawn as
 * SVG rects so it stays crisp at any size. Same pieces render inside canvas edges
 * (a runner carrying a note) via <PixelGroup>.
 */

type Look = { hair: keyof typeof HAIR; shirt: string; shirt2: string; prop?: keyof typeof PROP; skin?: string; hairColor?: string };

const SKIN = ["#e8b48a", "#c98d62", "#a8714a", "#f0c49c"];

/** Role → look. Unknown roles get a stable look from their id. */
export const LOOKS: Record<string, Look> = {
  steward: { hair: "bob", shirt: "#5b6cf0", shirt2: "#4352c9", prop: "files", skin: SKIN[0], hairColor: "#2b1d16" },
  compute_auditor: { hair: "hoodie", shirt: "#0e9384", shirt2: "#0b7468", prop: "chip", skin: SKIN[1], hairColor: "#0b7468" },
  revenue_assurance: { hair: "bun", shirt: "#7a5af8", shirt2: "#5f43d6", prop: "chart", skin: SKIN[2], hairColor: "#1f1410" },
  contract_analyst: { hair: "side", shirt: "#26272b", shirt2: "#111113", prop: "scroll", skin: SKIN[3], hairColor: "#3a2a20" },
  tax_compliance: { hair: "specs", shirt: "#c11574", shirt2: "#9a0f5c", prop: "ledger", skin: SKIN[1], hairColor: "#22160f" },
  ap_matcher: { hair: "short", shirt: "#15803d", shirt2: "#0f6630", prop: "stamp", skin: SKIN[2], hairColor: "#1b120c" },
  procurement_auditor: { hair: "hardhat", shirt: "#ea580c", shirt2: "#c2410c", prop: "box", skin: SKIN[0], hairColor: "#facc15" },
  trade_scheme: { hair: "cap", shirt: "#dc2626", shirt2: "#b91c1c", prop: "tag", skin: SKIN[1], hairColor: "#dc2626" },
  logistics_auditor: { hair: "cap", shirt: "#a16207", shirt2: "#854d0e", prop: "pin", skin: SKIN[2], hairColor: "#365314" },
  credit_controller: { hair: "short", shirt: "#1e3a8a", shirt2: "#172e6e", prop: "coin", skin: SKIN[3], hairColor: "#2a1a10" },
  liaison: { hair: "headset", shirt: "#e88b1a", shirt2: "#c2700f", prop: "mail", skin: SKIN[0], hairColor: "#1f1410" },
  controls_lead: { hair: "grey", shirt: "#344054", shirt2: "#1d2939", prop: "shield", skin: SKIN[1], hairColor: "#d0d5dd" },
  you: { hair: "bob", shirt: "#1a1714", shirt2: "#000000", skin: SKIN[2], hairColor: "#1f1410" },
};

/* Head and hair, rows 0–5. h = hair colour, s = skin, a = accent (shirt), w = white, k = outline. */
const HAIR = {
  short: ["................", "................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhk...", "...khsshhsshk..."],
  bob: ["................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhk...", "...khhhhhhhhk...", "...khsssssshk..."],
  bun: ["......kkkk......", ".....khhhhk.....", "....kkhhhhkk....", "...khhhhhhhhk...", "...khhhhhhhhk...", "...khsssssshk..."],
  side: ["................", "................", "....kkkkkkk.....", "...khhhhhhhhk...", "...khhhhhhssk...", "...khssssssk...."],
  specs: ["................", "................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhk...", "...ksssssssk...."],
  grey: ["................", "................", ".....kkkkkk.....", "....khhhhhhk....", "...khhsssshhk...", "...ksssssssk...."],
  hoodie: ["................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhk...", "...khkssssskhk..", "...khssssssshk.."],
  hardhat: ["................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhk...", "..kkkkkkkkkkkk..", "...ksssssssk...."],
  cap: ["................", "................", ".....kkkkkk.....", "....khhhhhhk....", "...khhhhhhhhkkk.", "...ksssssssk...."],
  headset: ["................", ".....kkkkkk.....", "....kkhhhhkk....", "...kkhhhhhhkk...", "..kkhhhhhhhhkk..", "..kksssssssskk.."],
};

/* Face rows 6–9 (eyes, glasses for "specs"), body rows 10–15. */
const FACE = ["...kskssssksk...", "...ksssssssk....", "...kssswwssk....", "....kkkkkkk....."];
const FACE_SPECS = ["...kkkskkkssk...", "...ksssssssk....", "...kssswwssk....", "....kkkkkkk....."];
const BODY = ["...kkaaaaaakk...", "..kaaaaaaaaaak..", "..kaabaaaabaak..", "..ksaaaaaaaask..", "...kaaaaaaaak...", "...kkkk..kkkk..."];

/* Props drawn over the body's right side: [x, y, w, h, colour] in grid units. */
const PROP: Record<string, [number, number, number, number, string][]> = {
  files: [[10, 11, 4, 3, "#f5e6c8"], [10, 12, 4, 1, "#d8b977"]],
  chip: [[10, 11, 3, 3, "#1d2939"], [11, 12, 1, 1, "#5eead4"]],
  chart: [[10, 11, 4, 3, "#ffffff"], [11, 12, 1, 2, "#7a5af8"], [12, 11, 1, 3, "#22c55e"]],
  scroll: [[10, 11, 4, 3, "#fff7e0"], [10, 11, 4, 1, "#c8a96a"]],
  ledger: [[10, 11, 4, 3, "#8b5e34"], [11, 11, 2, 3, "#f5e6c8"]],
  stamp: [[11, 10, 2, 2, "#7c2d12"], [10, 12, 4, 2, "#ef4444"]],
  box: [[10, 11, 4, 3, "#c69c6d"], [10, 12, 4, 1, "#8b6a45"]],
  tag: [[10, 11, 3, 3, "#fde047"], [11, 12, 1, 1, "#b91c1c"]],
  pin: [[11, 10, 2, 2, "#ef4444"], [11, 12, 2, 2, "#ef4444"], [11, 12, 2, 1, "#ffffff"]],
  coin: [[10, 11, 3, 3, "#facc15"], [11, 12, 1, 1, "#a16207"]],
  mail: [[10, 11, 4, 3, "#ffffff"], [10, 11, 4, 1, "#e88b1a"]],
  shield: [[10, 10, 3, 4, "#93c5fd"], [11, 11, 1, 2, "#1d4ed8"]],
  paper: [[10, 10, 4, 4, "#ffffff"], [10, 10, 4, 1, "#e88b1a"], [11, 12, 2, 1, "#98a2b3"]],
};

function lookFor(id: string): Look {
  if (LOOKS[id]) return LOOKS[id];
  const keys = Object.keys(LOOKS).filter((k) => k !== "you");
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return LOOKS[keys[Math.abs(h) % keys.length]];
}

function rects(look: Look, holding?: keyof typeof PROP) {
  const rows = [...HAIR[look.hair], ...(look.hair === "specs" ? FACE_SPECS : FACE), ...BODY];
  const pal: Record<string, string> = { k: "#2a2420", h: look.hairColor ?? "#2b1d16", s: look.skin ?? SKIN[0], w: "#ffffff", a: look.shirt, b: look.shirt2 };
  const out: { x: number; y: number; w: number; c: string }[] = [];
  rows.forEach((row, y) => {
    // merge runs of the same colour into one rect
    let x = 0;
    while (x < 16) {
      const ch = row[x];
      if (ch === "." || !pal[ch]) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < 16 && row[x + w] === ch) w++;
      out.push({ x, y, w, c: pal[ch] });
      x += w;
    }
  });
  const prop = holding ?? look.prop;
  const extra = (prop ? PROP[prop] : []).map(([x, y, w, h, c]) => ({ x, y, w, h, c }));
  return { out, extra };
}

/** Raw SVG group, 16×16 units, for use inside another SVG (e.g. an edge). */
export function PixelGroup({ role, holding, scale = 1 }: { role: string; holding?: keyof typeof PROP; scale?: number }) {
  const { out, extra } = rects(lookFor(role), holding);
  return (
    <g transform={`scale(${scale})`} shapeRendering="crispEdges">
      {out.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />)}
      {extra.map((r, i) => <rect key={`p${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.c} />)}
    </g>
  );
}

export type PixelMood = "idle" | "working" | "waiting" | "walking" | "cheer" | "nod";

/** A pixel employee. `mood` picks the animation. */
export function Pixel({ role, size = 48, mood = "idle", holding, className, title }: { role: string; size?: number; mood?: PixelMood; holding?: keyof typeof PROP; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={`px-${mood} ${className ?? ""}`} style={{ imageRendering: "pixelated" }} aria-label={title} role="img">
      {title && <title>{title}</title>}
      <ellipse cx="8" cy="15.6" rx="4.5" ry="0.6" fill="rgba(0,0,0,.12)" />
      <g className="px-body">
        <PixelGroup role={role} holding={holding} />
      </g>
    </svg>
  );
}
