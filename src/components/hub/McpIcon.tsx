"use client";

import { useState } from "react";

interface McpIconProps {
  /** Used for the monogram when no image loads. */
  name: string;
  /** Ordered candidates from iconCandidates(); empty renders the monogram. */
  candidates: string[];
  size?: number;
  className?: string;
}

/**
 * Renders a logo with a fallback chain. Plain <img> on purpose: an SVG served by
 * a remote MCP server can carry script, and an <img> never executes it.
 */
export default function McpIcon({ name, candidates, size = 20, className = "" }: McpIconProps) {
  // Key failures to the candidate list contents (callers rebuild the array each
  // render), so a new server resets the attempt index without resetting on every
  // parent re-render.
  const candidatesKey = candidates.join("\n");
  const [failures, setFailures] = useState<{ key: string; count: number }>({
    key: candidatesKey,
    count: 0,
  });
  const failedCount = failures.key === candidatesKey ? failures.count : 0;
  const src = candidates[failedCount];

  if (!src) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.5)) }}
        className={`flex shrink-0 items-center justify-center rounded bg-light-surface-container font-semibold uppercase text-light-on-surface-variant ${className}`}
      >
        {name.trim().slice(0, 1) || "?"}
      </span>
    );
  }

  return (
    // biome-ignore lint/performance/noImgElement: remote logos are arbitrary hosts, not build-time assets
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      className={`shrink-0 rounded object-contain ${className}`}
      onError={() => setFailures({ key: candidatesKey, count: failedCount + 1 })}
    />
  );
}
