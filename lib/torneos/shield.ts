import { mainColors } from "@/lib/torneos/theme";

/** URL pública de un escudo: la base guarda el path del bucket o, en registros viejos, la URL entera. */
export function shieldSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/shields/${url.split("/").map(encodeURIComponent).join("/")}`;
}

/** Los colores del escudo, para sugerir el del torneo. Vacío si no se puede leer. */
export async function shieldColors(url: string | null): Promise<string[]> {
  const src = shieldSrc(url);
  if (!src) return [];
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return [];
    ctx.drawImage(img, 0, 0, 64, 64);
    return mainColors(ctx.getImageData(0, 0, 64, 64).data);
  } catch (e) {
    console.warn("No se pudieron leer los colores del escudo", e);
    return [];
  }
}
