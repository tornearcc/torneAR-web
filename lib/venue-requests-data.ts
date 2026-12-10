import { createClient } from "@/lib/supabase/server";
import { resolveMapsLink } from "@/lib/maps-link";
import type { Database } from "@/types/supabase";

/**
 * Pedidos de canchas y ciudades («Sumar una cancha», 10/12). Toda la lógica
 * vive en Postgres (`admin_*_venue_request*`, 20261210190100), con la sesión
 * del admin. Acá se lee y, para los pedidos que llegaron solo con link de
 * Google Maps, se sacan las coordenadas del lado del servidor (ver
 * `lib/maps-link.ts`) y se guardan antes de mostrar la cola.
 */

export type TeamFormat = Database["public"]["Enums"]["team_format"];
export type VenueRequestView = "PENDIENTE" | "RESUELTOS";

export interface NearbyVenue {
  id: string;
  name: string;
  address: string | null;
  distanceM: number;
}

export interface VenueRequestRow {
  id: string;
  kind: "CANCHA" | "CIUDAD";
  name: string;
  province: string | null;
  zoneId: string | null;
  zoneName: string | null;
  formats: TeamFormat[];
  lat: number | null;
  lng: number | null;
  locationSource: "GPS" | "MAPS_LINK" | null;
  mapsUrl: string | null;
  notes: string | null;
  status: "PENDIENTE" | "APROBADO" | "YA_EXISTIA" | "RECHAZADO";
  venueId: string | null;
  venueName: string | null;
  rejectReason: string | null;
  createdAt: string;
  resolvedAt: string | null;
  requester: { profileId: string; username: string; fullName: string | null };
  nearby: NearbyVenue[];
}

export interface ZoneOption {
  id: string;
  name: string;
}

/** Cuántos links se resuelven por carga, para no demorar la página. */
const MAX_LINKS_PER_LOAD = 10;

interface RawRow {
  id: string;
  kind: VenueRequestRow["kind"];
  name: string;
  province: string | null;
  zone_id: string | null;
  zone_name: string | null;
  formats: TeamFormat[] | null;
  lat: number | null;
  lng: number | null;
  location_source: VenueRequestRow["locationSource"];
  maps_url: string | null;
  notes: string | null;
  status: VenueRequestRow["status"];
  venue_id: string | null;
  venue_name: string | null;
  reject_reason: string | null;
  created_at: string;
  resolved_at: string | null;
  requester: { profile_id: string; username: string; full_name: string | null };
  nearby: { id: string; name: string; address: string | null; distance_m: number }[] | null;
}

function mapRow(r: RawRow): VenueRequestRow {
  return {
    id: r.id,
    kind: r.kind,
    name: r.name,
    province: r.province,
    zoneId: r.zone_id,
    zoneName: r.zone_name,
    formats: r.formats ?? [],
    lat: r.lat === null ? null : Number(r.lat),
    lng: r.lng === null ? null : Number(r.lng),
    locationSource: r.location_source,
    mapsUrl: r.maps_url,
    notes: r.notes,
    status: r.status,
    venueId: r.venue_id,
    venueName: r.venue_name,
    rejectReason: r.reject_reason,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
    requester: {
      profileId: r.requester.profile_id,
      username: r.requester.username,
      fullName: r.requester.full_name,
    },
    nearby: (r.nearby ?? []).map((n) => ({
      id: n.id,
      name: n.name,
      address: n.address,
      distanceM: Number(n.distance_m),
    })),
  };
}

async function listRequests(
  supabase: Awaited<ReturnType<typeof createClient>>,
  view: VenueRequestView,
): Promise<{ requests: VenueRequestRow[]; error: string | null }> {
  const { data, error } = await supabase.rpc("admin_list_venue_requests", { p_status: view });
  if (error) return { requests: [], error: error.message };
  return { requests: ((data as unknown as RawRow[] | null) ?? []).map(mapRow), error: null };
}

export async function fetchVenueRequests(
  view: VenueRequestView = "PENDIENTE",
): Promise<{ requests: VenueRequestRow[]; error: string | null }> {
  const supabase = await createClient();
  const first = await listRequests(supabase, view);
  if (first.error || view !== "PENDIENTE") return first;

  const toResolve = first.requests
    .filter((r) => r.kind === "CANCHA" && r.lat === null && r.mapsUrl)
    .slice(0, MAX_LINKS_PER_LOAD);
  if (toResolve.length === 0) return first;

  const resolved = await Promise.all(
    toResolve.map(async (r) => {
      const coords = await resolveMapsLink(r.mapsUrl as string);
      if (!coords) return false;
      const { error } = await supabase.rpc("admin_set_venue_request_location", {
        p_id: r.id,
        p_lat: coords.lat,
        p_lng: coords.lng,
      });
      if (error) console.error("[admin] admin_set_venue_request_location falló:", error.message);
      return !error;
    }),
  );

  // Con coordenadas nuevas, la lista se vuelve a pedir para traer las canchas cercanas.
  return resolved.some(Boolean) ? listRequests(supabase, view) : first;
}

export async function fetchZoneOptions(): Promise<ZoneOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("zones").select("id, name").eq("is_active", true).order("name");
  return data ?? [];
}
