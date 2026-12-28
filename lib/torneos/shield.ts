/** URL pública de un escudo: la base guarda el path del bucket o, en registros viejos, la URL entera. */
export function shieldSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/shields/${url.split("/").map(encodeURIComponent).join("/")}`;
}
