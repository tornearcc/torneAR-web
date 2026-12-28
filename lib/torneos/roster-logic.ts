import type { RosterPlayer } from "./schemas";
import { documentErrorCode, parseDocument, parseShirtNumber } from "./tournament-helpers";

/** Una fila del plantel mientras se edita. */
export interface PlayerDraft {
  name: string;
  shirt: string;
  document: string;
}

export const EMPTY_DRAFT: PlayerDraft = { name: "", shirt: "", document: "" };

export function draftOf(p: RosterPlayer): PlayerDraft {
  return { name: p.display_name, shirt: p.shirt_number?.toString() ?? "", document: p.document ?? "" };
}

/** Qué cambió en la fila: datos y DNI se guardan con funciones distintas. */
export function draftChanges(p: RosterPlayer, d: PlayerDraft): { data: boolean; document: boolean } {
  return {
    data: d.name.trim() !== p.display_name || parseShirtNumber(d.shirt) !== p.shirt_number,
    document: (parseDocument(d.document) ?? d.document) !== (p.document ?? ""),
  };
}

/** Código de error de la fila (`TOURNAMENT_ERROR_MESSAGES`), o null si se puede guardar. */
export function draftError(d: PlayerDraft): string | null {
  const name = d.name.trim();
  if (name.length < 2 || name.length > 40) return "INVALID_NAME";
  return documentErrorCode(d.document);
}
