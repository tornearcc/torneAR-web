import { createClient } from "@/lib/supabase/server";

export interface OrganizerTournament {
  id: string;
  name: string;
  status: "BORRADOR" | "INSCRIPCION" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  teams: number;
}

export interface Organizer {
  profile_id: string;
  username: string;
  full_name: string;
  enabled_at: string;
  /** Con fecha = ya no tiene permiso para crear torneos. */
  revoked_at: string | null;
  tournaments: OrganizerTournament[];
}

export async function fetchOrganizers(): Promise<{ data: Organizer[]; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_tournament_organizers");

  if (error) {
    console.error("[organizers] dashboard_tournament_organizers falló:", error.message);
    return { data: [], error: error.message };
  }

  // `tournaments` es jsonb: la forma la arma la función de la base.
  return { data: (data ?? []) as unknown as Organizer[], error: null };
}
