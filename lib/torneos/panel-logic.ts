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

const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** Los días de cada fecha, con la misma cuenta que `generate_league_fixture`. `weekdays`: 0 es domingo. */
export function fixtureDates(start: string, weekdays: number[], skip: string[], rounds: number): string[] {
  const d = new Date(`${start}T12:00`); // mediodía: un cambio de hora no corre el día
  if (Number.isNaN(d.getTime()) || weekdays.length === 0) return [];
  const out: string[] = [];
  while (out.length < rounds) {
    if (weekdays.includes(d.getDay()) && !skip.includes(toDay(d))) out.push(toDay(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/**
 * A qué hora arranca el último partido de una fecha completa. `null` si se pasa
 * de la medianoche: la base lo pondría a la madrugada de ese mismo día.
 */
export function lastKickoff(time: string, minutes: number, matches: number, venues: number): string | null {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + (Math.ceil(matches / Math.max(1, venues)) - 1) * minutes;
  return total < 24 * 60 ? `${two(Math.floor(total / 60))}:${two(total % 60)}` : null;
}

/** El próximo sábado (si hoy es sábado, el de la semana que viene). */
export function nextSaturday(today: Date): string {
  const d = new Date(today);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return toDay(d);
}

/** Cada zona guarda su propia ronda de la fecha: la que corresponde a esta zona, o la primera. */
export function roundIdForZone(round: { roundId: string; matches: { round_id: string; group_label: string | null }[] }, zone: string | null): string {
  return round.matches.find((m) => (m.group_label ?? null) === zone)?.round_id ?? round.roundId;
}
