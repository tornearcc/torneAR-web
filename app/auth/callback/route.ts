import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/route-handler";

/**
 * Intercambia el `code` del magic link o de Google por una sesión (§4.4 de
 * WEB_SPECIFICATION.md). Vive en `app/auth/callback`, fuera de `(admin)` y
 * `(public)`, porque no pertenece a ninguna de las dos zonas.
 *
 * `?para=organizador` lo manda el ingreso del panel del organizador. Es una
 * palabra y no una URL a propósito: así el link no puede redirigir a otro sitio.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const organizer = searchParams.get("para") === "organizador";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${organizer ? "/organizador" : "/dashboard"}`);
    }
  }

  return NextResponse.redirect(`${origin}${organizer ? "/organizador/ingresar" : "/login"}?error=1`);
}
