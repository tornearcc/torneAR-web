"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { BracketBuilder } from "@/components/organizer/BracketBuilder";
import { BracketBoard } from "@/components/organizer/BracketBoard";
import { MatchDialog } from "@/components/organizer/MatchDialog";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import type { DivisionBracket } from "@/lib/torneos/schemas";
import { getDivisionBracket } from "@/lib/torneos/tournaments-api";

/** La llave de la división: armarla o, si ya está, verla y cargar resultados. */
export function BracketSection() {
  const { detail, division, canManage, loadedAt, reload } = usePanel();
  const [loaded, setLoaded] = useState<{ divisionId: string; bracket: DivisionBracket | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const divisionId = division?.id;
  const stage = division?.stages.find((s) => s.kind === "LLAVE");

  const load = useCallback(async () => {
    if (!divisionId) return;
    const r = await getDivisionBracket(divisionId);
    setError(r.error);
    if (r.error === null) setLoaded({ divisionId, bracket: r.data });
  }, [divisionId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load, loadedAt]);

  const refresh = async () => {
    await Promise.all([load(), reload()]);
  };

  const title = <h1 className="text-[28px] font-semibold tracking-tight">Llave</h1>;
  if (!division || !stage) return <div>{title}<p className="mt-4 text-chalk-dim">Esta división no tiene llave.</p></div>;
  if (loaded?.divisionId !== division.id) {
    return <div>{title}{error ? <p role="alert" className="mt-4">{error}</p> : <p className="mt-4 text-chalk-dim">Cargando la llave…</p>}</div>;
  }

  const bracket = loaded.bracket?.brackets.length ? loaded.bracket : null;
  if (!bracket || rebuilding) {
    if (!canManage) return <div>{title}<p className="mt-4 text-chalk-dim">El organizador todavía no armó la llave.</p></div>;
    return (
      <div className="max-w-5xl">
        {title}
        <BracketBuilder
          key={division.id}
          division={division}
          stageId={stage.id}
          rebuilding={rebuilding}
          onCancel={() => setRebuilding(false)}
          onBuilt={async () => {
            await refresh();
            setRebuilding(false);
          }}
        />
      </div>
    );
  }

  const hasResults = bracket.brackets.some((b) => b.rounds.some((r) => r.slots.some((s) => s.winner !== null && s.match_id !== null)));
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {title}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link href={`/organizador/${detail.tournament.id}/fechas`}>Horarios, planillas y placas</Link></Button>
          {canManage && !hasResults ? <Button variant="outline" onClick={() => setRebuilding(true)}><RefreshCw aria-hidden /> Volver a armar</Button> : null}
        </div>
      </div>
      {canManage && bracket.table_changed && !bracket.brackets.some((b) => b.champion) ? (
        <p role="status" className="mt-4 max-w-prose rounded-md border border-card-yellow/50 p-3 text-[15px]">
          {hasResults
            ? "La tabla cambió después de armar la llave. Como ya tiene resultados, los cruces quedan como estaban."
            : "La tabla cambió después de armar la llave: los cruces son los de antes. Con «Volver a armar» quedan al día."}
        </p>
      ) : null}
      <p className="mt-3 text-chalk-dim">Tocá un partido para cargar el resultado. El que gana pasa solo a la ronda siguiente.</p>
      <BracketBoard bracket={bracket} onOpenMatch={setOpen} />
      {open ? (
        <MatchDialog
          key={open}
          matchId={open}
          onClose={() => setOpen(null)}
          onSaved={async () => {
            setOpen(null);
            await refresh();
          }}
        />
      ) : null}
    </div>
  );
}
