"use client";

import { useEffect, useState } from "react";
import { FIELD } from "@/components/organizer/field";
import { fetchZoneVenues, type VenueOption } from "@/lib/torneos/venues";
import { cn } from "@/lib/utils";

/** Las canchas del torneo. Pueden ser de más de una zona. */
export function VenuePicker({ zone, zones, value, disabled, onChange }: { zone: string; zones: string[]; value: VenueOption[]; disabled?: boolean; onChange: (v: VenueOption[]) => void }) {
  const [other, setOther] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{ zone: string; venues: VenueOption[] | null } | null>(null);
  const shown = other ?? zone;

  useEffect(() => {
    if (!shown) return;
    let alive = true;
    void fetchZoneVenues(shown).then((venues) => alive && setLoaded({ zone: shown, venues }));
    return () => {
      alive = false;
    };
  }, [shown]);

  if (!zone) return <p className="text-[15px] text-chalk-dim">Elegí la zona para ver sus canchas.</p>;
  const ready = loaded?.zone === shown;
  const venues = ready ? (loaded.venues ?? []) : [];
  const picked = new Set(value.map((v) => v.id));
  const rows = [...value.filter((v) => !venues.some((x) => x.id === v.id)), ...venues];

  return (
    <div>
      <label className="flex flex-wrap items-center gap-3 text-sm text-chalk-dim">
        Ver canchas de
        <select value={shown} disabled={disabled} onChange={(e) => setOther(e.target.value)} className={cn(FIELD, "w-56")}>
          {(zones.includes(shown) ? zones : [shown, ...zones]).map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>
      </label>
      <ul className="mt-3 max-h-72 overflow-y-auto">
        {rows.map((v) => (
          <li key={v.id} className="border-t border-chalk-line">
            <label className="flex cursor-pointer items-start gap-3 py-2.5">
              <input
                type="checkbox"
                checked={picked.has(v.id)}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x.id !== v.id))}
                className="mt-1 size-4 shrink-0 accent-go"
              />
              <span>
                <span className="block text-[15px] font-medium">{v.name}</span>
                {v.address ? <span className="block text-sm text-chalk-dim">{v.address}</span> : null}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {!ready ? (
        <p className="py-2 text-sm text-chalk-dim">Cargando canchas…</p>
      ) : loaded.venues === null ? (
        <p role="alert" className="py-2 text-sm text-card-red">No se pudieron cargar las canchas. Actualizá la página.</p>
      ) : venues.length === 0 ? (
        <p className="py-2 text-sm text-chalk-dim">No hay {rows.length > 0 ? "otras " : ""}canchas cargadas en {shown}. Se pueden pedir desde la app.</p>
      ) : null}
    </div>
  );
}
