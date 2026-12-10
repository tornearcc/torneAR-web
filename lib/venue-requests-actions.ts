"use server";

import { revalidatePath } from "next/cache";

import { requireAdminAction } from "@/lib/admin-guard";
import { resolveMapsLink } from "@/lib/maps-link";
import type { ActionResult } from "@/lib/admin-queues-actions";
import { createClient } from "@/lib/supabase/route-handler";
import type { TeamFormat } from "@/lib/venue-requests-data";

/**
 * Resoluciones de «Pedidos de canchas». Cada una llama a su RPC `admin_*`
 * con la sesión del admin; la RPC valida `is_admin`, bloquea el pedido y le
 * manda el aviso a quien lo pidió. Mismo contrato que `admin-queues-actions`:
 * devuelven `ActionResult` en vez de tirar.
 */

const ERROR_MESSAGES: Record<string, string> = {
  NOT_AUTHORIZED: "Tu cuenta no es admin.",
  NOT_FOUND: "El pedido ya no existe.",
  NOT_PENDING: "Otro admin ya resolvió este pedido. Recargá la página.",
  WRONG_KIND: "Esta acción no corresponde a este tipo de pedido.",
  LOCATION_REQUIRED: "El pedido no tiene coordenadas: cargalas antes de aprobar.",
  OUT_OF_RANGE: "Esas coordenadas no caen en Argentina.",
  INVALID_SOURCE: "Este pedido no tiene link de Google Maps.",
  REASON_REQUIRED: "Escribí el motivo (hasta 300 caracteres).",
  NAME_INVALID: "El nombre tiene que tener entre 2 y 80 caracteres.",
  ZONE_REQUIRED: "Elegí una zona de la lista.",
  FORMATS_REQUIRED: "Elegí al menos un formato.",
  VENUE_NOT_FOUND: "La cancha elegida no existe o está inactiva.",
};

function toError(rpc: string, message: string): ActionResult {
  console.error(`[admin] ${rpc} falló:`, message);
  const code = message.match(/^([A-Z_]+):/)?.[1];
  return { ok: false, error: (code && ERROR_MESSAGES[code]) || message };
}

function done(message: string): ActionResult {
  revalidatePath("/dashboard/venue-requests");
  revalidatePath("/dashboard", "layout");
  return { ok: true, message };
}

export async function approveVenueRequestAction(input: {
  id: string;
  name: string;
  address: string;
  zoneId: string;
  formats: TeamFormat[];
}): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_approve_venue_request", {
    p_id: input.id,
    p_name: input.name.trim(),
    p_address: input.address.trim(),
    p_zone_id: input.zoneId,
    p_formats: input.formats,
  });
  if (error) return toError("admin_approve_venue_request", error.message);
  return done("Cancha creada. Le avisamos a quien la pidió.");
}

export async function linkVenueRequestAction(input: { id: string; venueId: string }): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_link_venue_request", {
    p_id: input.id,
    p_venue_id: input.venueId,
  });
  if (error) return toError("admin_link_venue_request", error.message);
  return done("Marcado como «ya existía». Le avisamos a quien lo pidió.");
}

export async function rejectVenueRequestAction(input: { id: string; reason: string }): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_reject_venue_request", {
    p_id: input.id,
    p_reason: input.reason,
  });
  if (error) return toError("admin_reject_venue_request", error.message);
  return done("Pedido rechazado. Le avisamos el motivo.");
}

export async function resolveCityRequestAction(input: { id: string; zoneId: string }): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_city_request", {
    p_id: input.id,
    p_zone_id: input.zoneId,
  });
  if (error) return toError("admin_resolve_city_request", error.message);
  return done("Ciudad marcada como cargada. Le avisamos a quien la pidió.");
}

export async function setVenueRequestLocationAction(input: {
  id: string;
  lat: number;
  lng: number;
}): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) {
    return { ok: false, error: "Escribí latitud y longitud como números (ej: -34.6037)." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_venue_request_location", {
    p_id: input.id,
    p_lat: input.lat,
    p_lng: input.lng,
    p_source: "ADMIN",
  });
  if (error) return toError("admin_set_venue_request_location", error.message);
  revalidatePath("/dashboard/venue-requests");
  return { ok: true, message: "Coordenadas guardadas." };
}

/**
 * Sigue el link de Google Maps que pegó la persona (ver `lib/maps-link.ts`:
 * solo hosts de Google, 5 saltos, 5 s) y guarda las coordenadas como
 * MAPS_LINK. La RPC exige que el pedido tenga link.
 */
export async function resolveVenueRequestLinkAction(input: { id: string; mapsUrl: string }): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const coords = await resolveMapsLink(input.mapsUrl);
  if (!coords) {
    return {
      ok: false,
      error: "El link no trae la ubicación de la cancha. Abrilo, ubicala en el mapa y cargá las coordenadas a mano.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_venue_request_location", {
    p_id: input.id,
    p_lat: coords.lat,
    p_lng: coords.lng,
    p_source: "MAPS_LINK",
  });
  if (error) return toError("admin_set_venue_request_location", error.message);
  revalidatePath("/dashboard/venue-requests");
  return { ok: true, message: `Coordenadas del link: ${coords.lat}, ${coords.lng}.` };
}
