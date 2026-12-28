"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { shieldSrc } from "@/lib/torneos/shield";

/** Escudo de un equipo o torneo; sin imagen, las iniciales. */
export function Shield({ url, name, size = 28, className }: { url: string | null; name: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const path = shieldSrc(url);
  const src = path === broken ? null : path;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-high font-semibold text-chalk-dim", className)}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- escudos chicos del bucket público; el optimizador no tiene remotos habilitados.
        <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(src)} className="size-[72%] object-contain" />
      ) : (
        initials
      )}
    </span>
  );
}
