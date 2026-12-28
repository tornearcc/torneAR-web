/** Lado mayor de un escudo subido, igual que en la app. */
const MAX_SIDE = 512;

/**
 * Achica la imagen elegida y la devuelve en base64. PNG y WebP salen en PNG para
 * no perder el fondo transparente, que es lo común en un escudo.
 */
export async function shieldFromFile(file: File): Promise<{ base64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * k));
  canvas.height = Math.max(1, Math.round(bitmap.height * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador no puede leer la imagen.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const mimeType = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  return { base64: canvas.toDataURL(mimeType, 0.85).split(",")[1], mimeType };
}
