import { supabase } from "@/lib/torneos/client";

export interface VenueOption {
  id: string;
  name: string;
  address?: string | null;
}

/** Zonas activas, por nombre. `null` si falló. */
export async function fetchZones(): Promise<string[] | null> {
  const { data, error } = await supabase.from("zones").select("name").eq("is_active", true).order("name");
  if (error) console.warn("No se pudieron cargar las zonas", error.message);
  return error ? null : data.map((z) => z.name);
}

/** Canchas activas de una zona. `null` si falló. */
export async function fetchZoneVenues(zone: string): Promise<VenueOption[] | null> {
  const { data, error } = await supabase
    .from("venues")
    .select("id, name, address, zones!inner(name)")
    .eq("zones.name", zone)
    .eq("is_active", true)
    .order("name");
  if (error) console.warn("No se pudieron cargar las canchas", error.message);
  return error ? null : data.map(({ id, name, address }) => ({ id, name, address }));
}
