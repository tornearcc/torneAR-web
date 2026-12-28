import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/tornear-app";

/**
 * Cliente del navegador, solo para el panel del organizador. Comparte la sesión
 * (cookies) con los clientes de servidor de `lib/supabase/`. Usa la clave
 * pública: qué puede hacer cada uno lo deciden las funciones de la base, igual
 * que en la app.
 */
export const supabase = createBrowserClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
