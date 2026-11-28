// Pixel loaders, drawn on the same crisp grid as the meadow.

const RING = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
  [2, 2],
  [1, 2],
  [0, 2],
  [0, 1],
];

export function PixelSpinner({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 3 3"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role="status"
      aria-label="Loading"
      className={`shrink-0 ${className}`}
    >
      {RING.map(([x, y], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={1}
          height={1}
          fill="currentColor"
          className="pxl-ring"
          style={{ animationDelay: `${(i - RING.length) * 0.1}s` }}
        />
      ))}
    </svg>
  );
}

export function PixelDots({ className = "" }: { className?: string }) {
  return (
    <span role="status" aria-label="Working" className={`inline-flex items-end gap-[3px] ${className}`}>
      {[0, 0.15, 0.3].map((d) => (
        <span key={d} className="think-dot size-[4px] bg-current" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
  );
}

export function Skeleton({ className = "", still = false }: { className?: string; still?: boolean }) {
  return <span aria-hidden className={`block rounded-md ${still ? "skeleton-still" : "skeleton"} ${className}`} />;
}

export function PixelChevron({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 7 4" width={14} height={8} shapeRendering="crispEdges" aria-hidden className={className}>
      {[
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3],
        [4, 2],
        [5, 1],
        [6, 0],
      ].map(([x, y]) => (
        <rect key={x} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}
