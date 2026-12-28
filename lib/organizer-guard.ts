import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const ORGANIZER_HOME = "/organizador";
export const ORGANIZER_LOGIN = "/organizador/ingresar";

/**
 * Sesión para el panel del organizador. Solo exige tener la sesión iniciada: a
 * qué torneos entra cada uno lo decide la base (`tournament_staff`), y sin
 * ninguno la portada lo explica. `getUser()` y no `getSession()`, por lo mismo
 * que en `admin-guard.ts`.
 */
export async function requireOrganizerSession(): Promise<{ email: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(ORGANIZER_LOGIN);
  return { email: user.email ?? null };
}
