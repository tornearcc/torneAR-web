"use server";

import { redirect } from "next/navigation";
import { ORGANIZER_HOME, ORGANIZER_LOGIN } from "@/lib/organizer-guard";
import { createClient } from "@/lib/supabase/route-handler";

export async function signInOrganizer(_prev: string | null, formData: FormData): Promise<string | null> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return "Completá tu correo y tu contraseña.";
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    return error.code === "invalid_credentials"
      ? "Correo o contraseña incorrectos. Si en la app entrás con Google, usá ese botón."
      : "No se pudo iniciar sesión. Probá de nuevo en un rato.";
  }
  redirect(ORGANIZER_HOME);
}

/** Cierra la sesión de este navegador, no la del celular. */
export async function signOutOrganizer() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect(ORGANIZER_LOGIN);
}
