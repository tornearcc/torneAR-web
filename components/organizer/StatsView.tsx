"use client";

import { useEffect, useState } from "react";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { getDivisionScorers, getDivisionStats, type DivisionScorerRow, type DivisionStatRow } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

interface Row {
  key: string;
  position: number;
  name: string;
  detail: string;
  value: string;
  shield?: string | null;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const perMatch = (total: number, played: number) => (Math.round((total / played) * 10) / 10).toString().replace(".", ",");

function sections(stats: DivisionStatRow[], scorers: DivisionScorerRow[]) {
  const of = (kind: string) => stats.filter((s) => s.kind === kind);
  const all: { title: string; hint: string; rows: Row[] }[] = [
    {
      title: "Goleadores",
      hint: "Goles cargados por jugador.",
      rows: scorers.map((s) => ({ key: s.player_id, position: s.position, name: s.display_name, detail: s.team_name, value: String(s.goals) })),
    },
    {
      title: "Valla menos vencida",
      hint: "Goles en contra por partido. Los WO no cuentan.",
      rows: of("VALLA").map((s) => ({
        key: s.team_id,
        position: s.position,
        name: s.team_name,
        detail: `${count(s.total, "gol", "goles")} en ${count(s.played, "partido", "partidos")}`,
        value: perMatch(s.total, s.played),
        shield: s.shield_url ?? null,
      })),
    },
    {
      title: "Figuras",
      hint: "Veces elegido figura del partido.",
      rows: of("FIGURA").map((s) => ({ key: s.player_id, position: s.position, name: s.player_name, detail: s.team_name, value: String(s.total) })),
    },
    {
      title: "Fair play",
      hint: "Amarilla 1 punto, roja 3. Gana el que menos suma.",
      rows: of("FAIR_PLAY").map((s) => ({ key: s.team_id, position: s.position, name: s.team_name, detail: count(s.played, "partido", "partidos"), value: String(s.total), shield: s.shield_url ?? null })),
    },
  ];
  return all.filter((s) => s.rows.length > 0);
}

export function StatsView() {
  const { division, loadedAt } = usePanel();
  const id = division?.id;
  const [data, setData] = useState<{ id: string; list: ReturnType<typeof sections>; error: string | null } | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    void Promise.all([getDivisionStats(id), getDivisionScorers(id)]).then(([st, sc]) => {
      if (alive) setData({ id, list: sections(st.data ?? [], sc.data ?? []), error: st.error ?? sc.error });
    });
    return () => {
      alive = false;
    };
  }, [id, loadedAt]);

  const shown = data?.id === id ? data : null;
  return (
    <div className="max-w-5xl">
      <h1 className="text-[28px] font-semibold tracking-tight">Estadísticas</h1>
      {!id ? (
        <p className="mt-6 text-chalk-dim">Este torneo todavía no tiene divisiones.</p>
      ) : !shown ? (
        <p className="mt-6 text-chalk-dim">Cargando…</p>
      ) : shown.error ? (
        <p role="alert" className="mt-6">{shown.error}</p>
      ) : shown.list.length === 0 ? (
        <p className="mt-6 text-chalk-dim">Todavía no hay estadísticas. Se arman solas al cargar los resultados con goleadores y tarjetas.</p>
      ) : (
        <div className="mt-8 grid items-start gap-x-10 gap-y-10 lg:grid-cols-2">
          {shown.list.map((s) => (
            <section key={s.title}>
              <h2 className="chalk-rule">{s.title}</h2>
              <p className="py-2 text-sm text-chalk-dim">{s.hint}</p>
              <ol>
                {s.rows.map((r) => (
                  <li key={r.key} className="flex items-center gap-3 border-t border-chalk-line py-2">
                    <span className={cn("w-7 text-center tabular-nums", r.position === 1 ? "font-semibold text-go" : "text-chalk-faint")}>{r.position}</span>
                    {r.shield !== undefined ? <Shield url={r.shield} name={r.name} size={32} /> : null}
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block font-medium">{r.name}</span>
                      <span className="text-sm text-chalk-dim">{r.detail}</span>
                    </span>
                    <span className="text-lg font-semibold tabular-nums">{r.value}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
