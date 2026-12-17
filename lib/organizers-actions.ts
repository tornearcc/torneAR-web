"use server";

import { revalidatePath } from "next/cache";

import { requireAdminAction } from "@/lib/admin-guard";
import type { ActionResult } from "@/lib/admin-queues-actions";
import { createClient } from "@/lib/supabase/route-handler";

export interface OrganizerCandidate {
  profile_id: string;
  username: string;
  full_name: string;
  zone: string | null;
}

const MAX_CANDIDATES = 8;

/** Cuentas activas por nombre o usuario, para elegir a quién habilitar. */
export async function searchOrganizerCandidatesAction(
  search: string,
): Promise<{ ok: true; rows: OrganizerCandidate[] } | { ok: false; error: string }> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const term = search.trim().replace(/^@/, "").slice(0, 100);
  if (term.length < 2) return { ok: true, rows: [] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_users_list", {
    p_search: term,
    p_status: "active",
    p_limit: MAX_CANDIDATES,
    p_offset: 0,
  });

  if (error) {
    console.error("[organizers] búsqueda falló:", error.message);
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    rows: (data ?? []).map(({ profile_id, username, full_name, zone }) => ({
      profile_id,
      username,
      full_name,
      zone,
    })),
  };
}

export async function setOrganizerAction(input: {
  profileId: string;
  enabled: boolean;
}): Promise<ActionResult> {
  const auth = await requireAdminAction();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_tournament_organizer", {
    p_profile_id: input.profileId,
    p_enabled: input.enabled,
  });

  if (error) {
    console.error("[organizers] admin_set_tournament_organizer falló:", error.message);
    return { ok: false, error: humanizeError(error.message) };
  }

  revalidatePath("/dashboard/organizers");

  return {
    ok: true,
    message: input.enabled
      ? "Ya puede crear torneos desde la app."
      : "No puede crear torneos nuevos. Los que tiene los sigue manejando.",
  };
}

function humanizeError(message: string): string {
  if (message.includes("NOT_ADMIN")) return "No tenés permisos para esta acción.";
  if (message.includes("PROFILE_NOT_FOUND")) return "Esa cuenta ya no existe.";
  if (message.includes("ACCOUNT_SUSPENDED")) return "La cuenta está suspendida.";
  return message;
}
