"use client";

import { useState } from "react";
import { LogoMark } from "./logo";

// An <img> that holds its space with a shimmering placeholder until it has loaded.
export function SkeletonImage({
  src,
  alt,
  width,
  height,
  className = "",
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={`relative block overflow-hidden ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
      {!loaded && (
        <span className="skeleton absolute inset-0 flex items-center justify-center rounded-none">
          <LogoMark size={18} className="opacity-40" />
        </span>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        // Cached images can finish before hydration, so check on mount as well as onLoad.
        ref={(img) => {
          if (img?.complete && img.naturalWidth) setLoaded(true);
        }}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`block h-full w-full object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}
