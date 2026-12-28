import type { RosterPlayer, TournamentMatchDetail } from "@/lib/torneos/schemas";

/** Cálculos propios de la web (los compartidos con la app están en tournament-helpers). */

export interface ScoreDraft {
  a: string;
  b: string;
}

/** Los dos goles escritos y válidos, o null si falta alguno. */
export function parseDraft(draft: ScoreDraft | undefined): { a: number; b: number } | null {
  if (!draft || !/^\d{1,2}$/.test(draft.a) || !/^\d{1,2}$/.test(draft.b)) return null;
  return { a: Number(draft.a), b: Number(draft.b) };
}

/** Lo que define un resultado: si cambia mientras se edita, otra persona lo tocó. */
export function resultSignature(d: Pick<TournamentMatchDetail, "match" | "events">): string {
  const m = d.match;
  const events = d.events.map((e) => `${e.player_id}:${e.kind}:${e.quantity}`).sort();
  return JSON.stringify([m.status, m.goals_a, m.goals_b, m.penalties_a ?? null, m.penalties_b ?? null, events]);
}

const two = (n: number) => String(n).padStart(2, "0");

/** ISO → valores de <input type="date"> y <input type="time">, en la hora de la compu. */
export function toLocalInputs(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  return { date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, time: `${two(d.getHours())}:${two(d.getMinutes())}` };
}

/** Vuelve a ISO. Los dos vacíos: sin horario (null). Uno solo: undefined, está incompleto. */
export function fromLocalInputs(date: string, time: string): string | null | undefined {
  if (!date && !time) return null;
  if (!date || !time) return undefined;
  const d = new Date(`${date}T${time}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function sortPlayers(players: RosterPlayer[]): RosterPlayer[] {
  return [...players].sort((a, b) => (a.shirt_number ?? 1000) - (b.shirt_number ?? 1000) || a.display_name.localeCompare(b.display_name, "es"));
}

/** Conserva los cruces armados a mano si la propuesta nueva trae a los mismos equipos. */
export function keepBracketOrder<T extends { team_id: string } | null>(previous: T[], next: T[]): T[] {
  const ids = (list: T[]) => list.map((s) => s?.team_id ?? "").sort().join("|");
  return previous.length === next.length && ids(previous) === ids(next) ? previous : next;
}
