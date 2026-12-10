/**
 * Coordenadas a partir del link de Google Maps de un pedido de cancha
 * («Sumar una cancha», 10/12).
 *
 * La app guarda el link tal como lo pegó la persona (casi siempre un link corto
 * `maps.app.goo.gl/…`). El servidor del panel lo sigue para llegar a la URL
 * larga, que trae las coordenadas. Como es un pedido saliente con una URL que
 * escribió un usuario, solo se siguen hosts de Google (lista cerrada), con
 * `redirect: 'manual'` para revisar cada salto, como mucho 5 saltos y 5 s por
 * pedido. Si algo no cierra, devuelve `null` y el admin carga las coordenadas
 * a mano: nunca se inventan.
 *
 * Solo sintaxis TS que Node puede borrar (sin enum ni namespace): el test corre
 * con `node --test` sin compilar.
 */

export type LatLng = { lat: number; lng: number };

export const ALLOWED_MAPS_HOSTS: readonly string[] = [
  "maps.app.goo.gl",
  "goo.gl",
  "www.google.com",
  "google.com",
  "maps.google.com",
  "www.google.com.ar",
];

const MAX_HOPS = 5;
const TIMEOUT_MS = 5000;

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const PLACE_RE = new RegExp(String.raw`!3d${NUM}!4d${NUM}`);
const AT_RE = new RegExp(String.raw`@${NUM},${NUM}`);
// `ll` no: es el centro del mapa, no un pin.
const QUERY_RE = new RegExp(String.raw`[?&](?:q|query)=${NUM},\+?${NUM}(?:[&#]|$)`);

function inArgentina({ lat, lng }: LatLng): boolean {
  return lat >= -56 && lat <= -21 && lng >= -74 && lng <= -53;
}

function safeDecode(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

/**
 * Busca coordenadas en la URL: `!3d…!4d…` (el lugar), `@lat,lng` o `q=lat,lng`.
 *
 * El `@` es dónde está centrado el mapa. Solo vale en un lugar (`/maps/place/…`)
 * o en la vista simple (`/maps/@…`). En una búsqueda o un recorrido
 * (`/maps/search/`, `/maps/dir/`) no dice dónde está la cancha: devuelve null y
 * el admin la ubica a mano.
 */
export function parseMapsCoords(url: string): LatLng | null {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  if (/\/maps\/(dir|search)\//.test(path)) return null;
  const patterns = /^\/maps\/(place\/|@)/.test(path) ? [PLACE_RE, AT_RE, QUERY_RE] : [PLACE_RE, QUERY_RE];

  const text = safeDecode(url);
  for (const re of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    const coords = { lat: Number(m[1]), lng: Number(m[2]) };
    if (Number.isFinite(coords.lat) && Number.isFinite(coords.lng) && inArgentina(coords)) return coords;
    return null;
  }
  return null;
}

function allowedUrl(raw: string, base?: string): URL | null {
  try {
    const url = new URL(raw, base);
    // Solo https al puerto por defecto: un puerto explícito no es un link de Maps.
    if (url.protocol !== "https:" || url.port !== "") return null;
    return ALLOWED_MAPS_HOSTS.includes(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

/** Sigue el link (si hace falta) hasta encontrar coordenadas. Nunca lanza. */
export async function resolveMapsLink(url: string, fetchImpl: typeof fetch = fetch): Promise<LatLng | null> {
  let current = allowedUrl(url.trim());
  if (!current) return null;

  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const coords = parseMapsCoords(current.href);
    if (coords) return coords;
    if (hop === MAX_HOPS) return null;

    let response: Response;
    try {
      response = await fetchImpl(current.href, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": "Mozilla/5.0 (compatible; TorneAR-panel)" },
      });
    } catch {
      return null;
    }

    // Solo importan el estado y el Location: el cuerpo se descarta para no
    // dejar la conexión ocupada.
    void response.body?.cancel().catch(() => {});

    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return null;

    current = allowedUrl(location, current.href);
    if (!current) return null;
  }
  return null;
}
