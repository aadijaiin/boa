/*
 * A desk in its own 48×32 box on the office grid. The monitor shows a tiny animated
 * version of whatever its owner is working on; the scene decides when it is on.
 */

export type ScreenKind = "sync" | "terminal" | "doc" | "sheet" | "trips" | "email";

function ScreenPixels({ kind }: { kind: ScreenKind }) {
  switch (kind) {
    case "sync":
      return (
        <>
          {[3, 5, 7].map((y, i) => (
            <g key={y}>
              <rect x={28} y={y} width={12} height={1} fill="#1b1a17" opacity={0.15} />
              <rect x={28} y={y} width={12} height={1} fill="#2f9e5b" className="ofc-type" style={{ animationDelay: `${-i * 0.7}s` }} />
            </g>
          ))}
        </>
      );
    case "terminal":
      return (
        <>
          <rect x={27} y={2} width={14} height={8} fill="#1b1a17" />
          {[3, 5, 7].map((y, i) => (
            <rect key={y} x={28} y={y} width={i === 2 ? 6 : 10} height={1} fill="#5eead4" className="ofc-type" style={{ animationDelay: `${-i * 0.5}s` }} />
          ))}
          <rect x={35} y={7} width={1} height={1} fill="#5eead4" className="ofc-blink" />
        </>
      );
    case "doc":
      return (
        <>
          <rect x={29} y={2} width={10} height={8} fill="#ffffff" />
          {[3, 5, 7].map((y) => (
            <rect key={y} x={30} y={y} width={8} height={1} fill="#1b1a17" opacity={0.3} />
          ))}
          <rect x={30} y={5} width={8} height={1} fill="#fcd34d" className="ofc-blink" />
        </>
      );
    case "sheet":
      return (
        <>
          <rect x={27} y={2} width={14} height={2} fill="#2f9e5b" opacity={0.7} />
          {[5, 7, 9].map((y) => (
            <g key={y}>
              <rect x={28} y={y - 1} width={5} height={1} fill="#1b1a17" opacity={0.25} />
              <rect x={35} y={y - 1} width={5} height={1} fill="#1b1a17" opacity={0.5} className="ofc-type" />
            </g>
          ))}
        </>
      );
    case "trips":
      return (
        <>
          {Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x={28 + (i % 6) * 2}
              y={3 + Math.floor(i / 6) * 3}
              width={1}
              height={2}
              fill={i >= 10 ? "#c8372d" : "#2f9e5b"}
              className={i >= 10 ? "ofc-blink" : undefined}
            />
          ))}
        </>
      );
    case "email":
      return (
        <>
          <rect x={27} y={2} width={14} height={2} fill="#e8771b" />
          {[5, 7].map((y, i) => (
            <rect key={y} x={28} y={y} width={i ? 8 : 11} height={1} fill="#1b1a17" opacity={0.35} className="ofc-type" style={{ animationDelay: `${-i * 0.9}s` }} />
          ))}
          <rect x={36} y={9} width={4} height={1} fill="#2f9e5b" />
        </>
      );
  }
}

export function Desk({ kind, on, booting, accent }: { kind: ScreenKind; on: boolean; booting: boolean; accent: string }) {
  return (
    <svg viewBox="0 0 48 32" shapeRendering="crispEdges" className="block size-full overflow-visible" aria-hidden>
      {/* Monitor */}
      <rect x={33} y={11} width={2} height={3} fill="#55555e" />
      <rect x={30} y={13} width={8} height={1} fill="#55555e" />
      <rect x={26} y={1} width={16} height={10} fill="#2a2420" />
      <rect x={27} y={2} width={14} height={8} fill={on ? "#eef7f6" : "#3d4250"} />
      {on && !booting && <ScreenPixels kind={kind} />}
      {on && booting && (
        <g className="ofc-blink">
          <rect x={33} y={5} width={2} height={2} fill="#e8771b" />
          <rect x={31} y={5} width={1} height={1} fill="#1b1a17" />
          <rect x={36} y={6} width={1} height={1} fill="#1b1a17" />
        </g>
      )}
      {!on && <rect x={28} y={3} width={2} height={1} fill="#55555e" />}
      {on && <rect x={24} y={0} width={20} height={13} fill="#eef7f6" opacity={0.12} />}

      {/* Desk clutter: keyboard, mug, sticky note */}
      <rect x={12} y={12} width={12} height={2} fill="#d8dde3" />
      <rect x={13} y={12} width={10} height={1} fill="#eef0f3" />
      <rect x={4} y={10} width={3} height={4} fill="#fbfbf8" />
      <rect x={7} y={11} width={1} height={2} fill="#fbfbf8" />
      <rect x={4} y={10} width={3} height={1} fill={accent} />
      <rect x={43} y={11} width={4} height={3} fill="#fbfbf8" />
      <rect x={43} y={10} width={4} height={1} fill="#fcd34d" />

      {/* Desk */}
      <rect x={0} y={14} width={48} height={3} fill="#a7825a" />
      <rect x={0} y={14} width={48} height={1} fill="#b8936a" />
      <rect x={2} y={17} width={44} height={15} fill="#7a5a3c" />
      <rect x={5} y={20} width={38} height={9} fill="#6b4e33" />
      <rect x={21} y={24} width={6} height={1} fill="#c9b48f" />
      <rect x={2} y={17} width={44} height={1} fill="#5e432b" />
    </svg>
  );
}
