"use client";

import { useQueryNavigation } from "@/hooks/useQueryNavigation";
import { cn } from "@/lib/utils";

/** Zona en la URL (`?zone=`), como el filtro de fechas. */
export function ZoneFilter({ zones, active }: { zones: string[]; active: string | null }) {
  const { setParams, isPending } = useQueryNavigation();
  return (
    <select
      aria-label="Zona"
      value={active ?? ""}
      onChange={(e) => setParams({ zone: e.target.value || null })}
      className={cn(
        "h-10 max-w-56 rounded-md border border-chalk-line bg-pitch-deep px-3 text-sm text-chalk outline-none focus-visible:ring-2 focus-visible:ring-chalk",
        isPending && "opacity-60",
      )}
    >
      <option value="">Todas las zonas</option>
      {zones.map((z) => <option key={z} value={z}>{z}</option>)}
    </select>
  );
}
