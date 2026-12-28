"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Check, Choice, Field, OptionalNumber } from "@/components/organizer/form";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { categoryLabel, formatLabel } from "@/lib/torneos/labels";
import type { TournamentDivision } from "@/lib/torneos/schemas";
import { updateTournamentStage, upsertTournamentDivision, type DivisionInput } from "@/lib/torneos/tournaments-api";

const RESULT_MODES = [
  { value: "STAFF", label: "Cargo yo", hint: "Vos, un administrador o un árbitro. Es oficial al guardarlo." },
  { value: "CAPITANES", label: "Cargan los capitanes", hint: "Cada capitán carga el suyo. Si coinciden queda oficial; si no, lo validás vos." },
];
const GROUPS = "ABCDEFGH";
type Patch = Omit<Partial<DivisionInput>, "id" | "category" | "format">;

/** Reglas de la división elegida: plantel, quién carga los resultados, check-in y suspensiones. */
export function RulesSection({ division: d, editable }: { division: TournamentDivision; editable: boolean }) {
  const { detail, entries, fixture, reload } = usePanel();
  const [patch, setPatch] = useState<Patch>({});
  const [zones, setZones] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const v = { ...d, ...patch };
  const set = (p: Patch) => setPatch((x) => ({ ...x, ...p }));
  const league = d.stages.find((s) => s.kind === "LIGA");
  const usedZones = Math.max(1, ...entries.filter((e) => e.status === "ACEPTADO").map((e) => GROUPS.indexOf(e.group_label ?? "A") + 1));
  const canZone = editable && league !== undefined && fixture.length === 0;
  const dirty = Object.keys(patch).length > 0 || zones !== null;

  const save = async () => {
    if (v.min_roster && v.max_roster && v.max_roster < v.min_roster) {
      toast.error(`El máximo no puede ser menor que el mínimo (${v.min_roster} jugadores).`);
      return;
    }
    if (!v.name.trim()) {
      toast.error("Poné un nombre para la división.");
      return;
    }
    setBusy(true);
    let error: string | null = null;
    if (Object.keys(patch).length > 0) {
      const r = await upsertTournamentDivision(detail.tournament.id, {
        ...patch,
        id: d.id,
        name: v.name.trim(),
        category: d.category as DivisionInput["category"],
        format: d.format as DivisionInput["format"],
      });
      error = r.error;
    }
    if (error === null && zones !== null && league) {
      error = (await updateTournamentStage(league.id, league.legs === 2 ? 2 : 1, zones, league.qualify_per_group ?? undefined)).error;
    }
    if (error !== null) toast.error(error);
    else {
      await reload();
      setPatch({});
      setZones(null);
      toast.success("Reglas guardadas.");
    }
    setBusy(false);
  };

  const suspension = (key: "red_suspension" | "double_yellow_suspension") => (
    <select value={v[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} className={FIELD}>
      {[...new Set([0, 1, 2, 3, d[key]])].sort((a, b) => a - b).map((n) => (
        <option key={n} value={n}>{n === 0 ? "No suspende" : n === 1 ? "1 fecha" : `${n} fechas`}</option>
      ))}
    </select>
  );

  return (
    <section>
      <h2 className="chalk-rule">Reglas de {d.name}</h2>
      <p className="mt-4 text-[15px] text-chalk-dim">
        {categoryLabel(d.category)}, {formatLabel(d.format)}. Gana {d.points_win}, empata {d.points_draw}, pierde {d.points_loss}. {d.counts_for_ranking ? "Suma" : "No suma"} al ranking de TorneAR.
      </p>
      <fieldset disabled={!editable || busy} className="mt-4 space-y-6">
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Nombre de la división"><input maxLength={40} value={v.name} onChange={(e) => set({ name: e.target.value })} className={FIELD} /></Field>
          <Field label="Plantel mínimo"><OptionalNumber value={v.min_roster} max={30} placeholder="Sin mínimo" onChange={(min_roster) => set({ min_roster })} /></Field>
          <Field label="Plantel máximo" hint="Vos podés pasarte."><OptionalNumber value={v.max_roster} max={60} placeholder="Sin máximo" onChange={(max_roster) => set({ max_roster })} /></Field>
        </div>
        {canZone ? (
          <Field label="Zonas" hint="Se puede cambiar hasta armar el fixture. En «Equipos» elegís la zona de cada uno." className="sm:max-w-64">
            <select value={zones ?? league.group_count} onChange={(e) => setZones(Number(e.target.value))} className={FIELD}>
              {Array.from({ length: 8 }, (_, i) => i + 1).filter((n) => n >= usedZones || n === league.group_count).map((n) => (
                <option key={n} value={n}>{n === 1 ? "Una sola tabla" : `${n} zonas`}</option>
              ))}
            </select>
          </Field>
        ) : null}
        <Check label="Plantel abierto" hint="Los capitanes cambian su plantel. Cerrado, solo lo cambiás vos." checked={v.roster_open} onChange={(roster_open) => set({ roster_open })} />
        <div>
          <p className="mb-2 text-sm text-chalk-dim">Quién carga los resultados</p>
          <Choice name={`modo-${d.id}`} options={RESULT_MODES} value={v.result_mode} onChange={(m) => set({ result_mode: m as DivisionInput["result_mode"] })} />
        </div>
        <Check label="Check-in de los equipos" hint="El capitán avisa desde la app que llegó, desde 1 hora antes y en la cancha." checked={v.checkin_required} onChange={(checkin_required) => set({ checkin_required })} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Amarillas para 1 fecha">
            <select value={v.yellow_limit ?? ""} onChange={(e) => set({ yellow_limit: e.target.value ? Number(e.target.value) : null })} className={FIELD}>
              <option value="">No suspenden</option>
              {[...new Set([3, 4, 5, 6, ...(d.yellow_limit ? [d.yellow_limit] : [])])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} amarillas</option>)}
            </select>
          </Field>
          <Field label="Roja directa">{suspension("red_suspension")}</Field>
          <Field label="Roja por doble amarilla" hint="Se carga como 2 amarillas y 1 roja. Esas amarillas no se acumulan.">{suspension("double_yellow_suspension")}</Field>
        </div>
      </fieldset>
      {editable ? (
        <Button size="lg" className="mt-5" disabled={!dirty || busy} onClick={() => void save()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar las reglas
        </Button>
      ) : null}
    </section>
  );
}
