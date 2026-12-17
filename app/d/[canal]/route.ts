import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/store-links";
import type { Database } from "@/types/supabase";

/**
 * Link de descarga con medición (#37): `tornear.vercel.app/d/<canal>`.
 *
 * Redirige a la ficha de la App Store con `pt` (provider token de la cuenta) y
 * `ct` (el canal). Con eso, App Store Connect → Analytics → Campañas muestra
 * impresiones de la ficha, descargas y primeras aperturas por canal, sin SDK.
 * Además se registra el click (`log_link_click`, migración 20260929150000)
 * para verlo al día en Crecimiento.
 *
 * - Canales: dm, wpp, story, fb (grupos de Facebook), cancha, x (bio de @tornear_app),
 *   ig y tiktok (bio de @tornear.app en cada red), meta (anuncios pagos de
 *   Meta Ads, migración 20261012120000), embajador (botones de la página
 *   /embajadores y de la invitación /i/<username>?emb=1, migración
 *   20261021120000), estadio (botones de la web /estadio, migración
 *   20261104120000), folleto (QR del folleto de las canchas, migración
 *   20261217200000) y equipo (botón
 *   de la invitación a un equipo, /i/<username>?e=<código>). Canal fuera de
 *   la lista: redirige igual, sin `ct` y sin registrar.
 * - Android (desde el 12/10, cuando salió en Play) y `?tienda=play` en
 *   cualquier dispositivo: van a la ficha de Google Play con
 *   `referrer=utm_source=tornear_d&utm_campaign=<canal>`. Play Console →
 *   Adquisición de usuarios muestra las instalaciones por campaña.
 *   `tienda=play` es para el badge de Google Play de la web: alguien que lo
 *   toca en una compu quiere ver la ficha de Play, no la de Apple.
 * - iPhone y `?tienda=ios` en cualquier dispositivo: App Store.
 * - Compu y robots (sin `tienda`): landing, sección «descargar» (12/10, ver
 *   `destination`).
 * - Bots de vista previa (WhatsApp, Instagram, X…): redirigen igual pero no
 *   cuentan. Si no, cada link pegado en un chat sumaría un click.
 * - HEAD (`curl -I`, algunos chequeos de links) no cuenta.
 */

export const dynamic = "force-dynamic";

const CHANNELS = ["dm", "wpp", "story", "fb", "cancha", "equipo", "x", "ig", "tiktok", "meta", "embajador", "estadio", "folleto"] as const;
type Channel = (typeof CHANNELS)[number];

const PROVIDER_TOKEN = "129423221";

const BOT_UA = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embedly|curl|wget/i;

function isChannel(value: string): value is Channel {
  return (CHANNELS as readonly string[]).includes(value);
}

function platformOf(userAgent: string): "ios" | "android" | "otro" {
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  if (/android/i.test(userAgent)) return "android";
  return "otro";
}

function playDestination(channel: Channel | null): URL {
  const url = new URL(PLAY_STORE_URL);
  const referrer = new URLSearchParams({ utm_source: "tornear_d", utm_campaign: channel ?? "sin_canal" });
  url.searchParams.set("referrer", referrer.toString());
  return url;
}

function destination(request: NextRequest, channel: Channel | null, platform: string): URL {
  const tienda = request.nextUrl.searchParams.get("tienda");
  if (tienda === "play" || (!tienda && platform === "android")) {
    return playDestination(channel);
  }
  // Compu, robots y todo lo que no es iPhone ni Android: a la sección de
  // descarga de la landing, que tiene los dos badges. Antes iban a la App
  // Store, y Meta Ads rechazaba /d/meta como destino de una campaña de
  // tráfico: su robot seguía el redirect, veía la ficha de Apple y lo trataba
  // como «App Url» (sólo válido en campañas de instalación de apps, 12/10).
  if (tienda !== "ios" && platform === "otro") {
    return new URL("/#descargar", request.url);
  }
  const url = new URL(APP_STORE_URL);
  url.searchParams.set("pt", PROVIDER_TOKEN);
  if (channel) url.searchParams.set("ct", channel);
  url.searchParams.set("mt", "8");
  return url;
}

async function logClick(channel: Channel, platform: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.rpc("log_link_click", { p_channel: channel, p_platform: platform });
  // Un click que no se pudo registrar no puede frenar la descarga.
  if (error) console.error("[d] log_link_click falló:", error.message);
}

async function handle(request: NextRequest, rawChannel: string, count: boolean) {
  const normalized = rawChannel.trim().toLowerCase();
  const channel = isChannel(normalized) ? normalized : null;
  const userAgent = request.headers.get("user-agent") ?? "";
  const platform = platformOf(userAgent);

  if (count && channel && !BOT_UA.test(userAgent)) {
    await logClick(channel, platform);
  }

  // 302 y sin caché: cada click tiene que llegar hasta acá para contarse.
  const response = NextResponse.redirect(destination(request, channel, platform), 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ canal: string }> }) {
  const { canal } = await params;
  return handle(request, canal, true);
}

export async function HEAD(request: NextRequest, { params }: { params: Promise<{ canal: string }> }) {
  const { canal } = await params;
  return handle(request, canal, false);
}
