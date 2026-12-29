import { Shield } from "@/components/organizer/Shield";
import { tableTies } from "@/lib/torneos/tournament-helpers";
import type { DivisionStandingRow } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

const FULL = [
  ["played", "PJ", "Partidos jugados"],
  ["won", "G", "Ganados"],
  ["drawn", "E", "Empatados"],
  ["lost", "P", "Perdidos"],
  ["goals_for", "GF", "Goles a favor"],
  ["goals_against", "GC", "Goles en contra"],
  ["goal_diff", "DG", "Diferencia de gol"],
] as const;
const COMPACT = FULL.filter(([key]) => key === "played" || key === "goal_diff");

/** Agrupa la tabla por zona, en orden. Sin zonas, un solo grupo con `zone` null. */
export function standingsByZone(rows: DivisionStandingRow[]): { zone: string | null; rows: DivisionStandingRow[] }[] {
  const zones = new Map<string | null, DivisionStandingRow[]>();
  for (const r of rows) {
    const key = r.group_label ?? null;
    zones.set(key, [...(zones.get(key) ?? []), r]);
  }
  return [...zones.entries()]
    .sort(([a], [b]) => (a ?? "").localeCompare(b ?? ""))
    .map(([zone, list]) => ({ zone, rows: list.sort((a, b) => a.position - b.position) }));
}

export function StandingsTable({ rows, qualify, compact = false }: { rows: DivisionStandingRow[]; qualify: number | null; compact?: boolean }) {
  const cols = compact ? COMPACT : FULL;
  const open = tableTies(rows).filter((t) => !t.resolved);
  const tied = new Set(open.flatMap((t) => t.teams.map((x) => x.team_id)));
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full tabular-nums", compact ? "text-sm" : "min-w-[34rem] text-[15px]")}>
        <thead>
          <tr className="text-sm text-chalk-faint">
            <th scope="col" className="w-8 py-2 text-center font-medium"><span className="sr-only">Posición</span></th>
            <th scope="col" className="py-2 text-left font-medium">Equipo</th>
            {cols.map(([key, label, title]) => (
              <th key={key} scope="col" className="w-10 py-2 text-center font-medium"><abbr title={title} className="no-underline">{label}</abbr></th>
            ))}
            <th scope="col" className="w-11 py-2 text-center font-medium"><abbr title="Puntos" className="no-underline">Pts</abbr></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.team_id} className="border-t border-chalk-line">
              <td className={cn("py-2 text-center", tied.has(r.team_id) ? "font-semibold text-card-yellow" : qualify !== null && r.position <= qualify ? "font-semibold text-go" : "text-chalk-faint")}>{r.position}</td>
              <td className="py-2 pr-2">
                <span className="flex items-center gap-2">
                  <Shield url={r.shield_url} name={r.team_name} size={compact ? 22 : 28} />
                  <span className="line-clamp-2 leading-tight">{r.team_name}</span>
                </span>
              </td>
              {cols.map(([key]) => (
                <td key={key} className="py-2 text-center text-chalk-dim">{key === "goal_diff" && r[key] > 0 ? `+${r[key]}` : r[key]}</td>
              ))}
              <td className="py-2 text-center font-semibold">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {open.map((t) => (
        <p key={t.from} className="mt-2 text-sm text-card-yellow">Empate sin definir: {t.teams.map((x) => x.team_name).join(", ")}.</p>
      ))}
    </div>
  );
}
