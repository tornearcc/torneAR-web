import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/supabase";

/**
 * Pedidos de canchas y ciudades («Sumar una cancha», 10/12). Toda la lógica
 * vive en Postgres (`admin_*_venue_request*`, 20261210190100), con la sesión
 * del admin. Acá solo se lee: las coordenadas de un link de Google Maps se
 * sacan con el botón «Sacar coordenadas del link» (`resolveVenueRequestLinkAction`),
 * no al cargar la página, para no repetir pedidos a Google con links que no
 * resuelven ni demorar la cola.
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
  locationSource: "GPS" | "MAPS_LINK" | "ADMIN" | null;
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
  return listRequests(supabase, view);
}

/** Total de pendientes (la lista corta en 100). null si falla el conteo. */
export async function fetchPendingVenueRequestCount(): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_count_pending_venue_requests");
  return error || typeof data !== "number" ? null : data;
}

export async function fetchZoneOptions(): Promise<ZoneOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("zones").select("id, name").eq("is_active", true).order("name");
  return data ?? [];
}
