import { buildMatchSheetsPdf, sheetFileName } from "@/lib/torneos/match-sheet";
import { getMatchSheets } from "@/lib/torneos/tournaments-api";

/**
 * Abre las planillas en una pestaña nueva, lista para imprimir. La pestaña se
 * abre antes de pedir los datos: si no, el navegador la bloquea. Si igual la
 * bloquea, descarga el PDF. Devuelve el mensaje de error, o null.
 */
export async function openMatchSheets(matchIds: string[]): Promise<string | null> {
  const tab = window.open("", "_blank");
  if (tab) {
    tab.document.title = "Armando las planillas…";
    tab.document.body.textContent = "Armando las planillas…";
  }
  const r = await getMatchSheets(matchIds);
  if (r.error !== null) {
    tab?.close();
    return r.error;
  }
  try {
    const bytes = await buildMatchSheetsPdf(r.data);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    if (tab && !tab.closed) tab.location.href = url;
    else downloadUrl(url, sheetFileName(r.data));
    // Lleva DNI: el enlace no queda vivo después de abrirlo.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return null;
  } catch (error) {
    console.error("No se pudo armar la planilla", error);
    tab?.close();
    return "No se pudo armar la planilla. Probá de nuevo.";
  }
}

export function downloadUrl(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}
