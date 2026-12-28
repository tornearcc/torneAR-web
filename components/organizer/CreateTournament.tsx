"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Check, Choice, Field, OptionalNumber, TEXTAREA } from "@/components/organizer/form";
import { ShieldPicker } from "@/components/organizer/ShieldPicker";
import { VenuePicker } from "@/components/organizer/VenuePicker";
import { Button } from "@/components/ui/button";
import { categoryLabel, CATEGORY_OPTIONS, FORMAT_OPTIONS, TEMPLATE_OPTIONS } from "@/lib/torneos/labels";
import { createTournament, isTournamentOrganizer, updateTournament, upsertTournamentDivision, type DivisionInput, type DivisionTemplate } from "@/lib/torneos/tournaments-api";
import { fetchZones, type VenueOption } from "@/lib/torneos/venues";

const POINTS = [
  { key: "points_win", label: "Ganado" },
  { key: "points_draw", label: "Empatado" },
  { key: "points_loss", label: "Perdido" },
] as const;

/** Crear un torneo en una sola página. Queda en borrador hasta publicarlo. */
export function CreateTournament() {
  const router = useRouter();
  const [zones, setZones] = useState<string[] | null>([]);
  const [allowed, setAllowed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState("");
  const [zone, setZone] = useState("");
  const [shield, setShield] = useState<string | null>(null);
  const [venues, setVenues] = useState<VenueOption[]>([]);
  const [texts, setTexts] = useState({ instagram: "", description: "", rules_text: "", prizes: "" });
  const [division, setDivision] = useState<DivisionInput>({
    name: "",
    category: "HOMBRES",
    format: "FUTBOL_5",
    points_win: 3,
    points_draw: 1,
    points_loss: 0,
    counts_for_ranking: true,
    min_roster: null,
  });
  const [template, setTemplate] = useState<DivisionTemplate>("LIGA");

  useEffect(() => {
    void fetchZones().then(setZones);
    void isTournamentOrganizer().then((r) => setAllowed(r.error !== null || r.data));
  }, []);

  const set = (patch: Partial<DivisionInput>) => setDivision((d) => ({ ...d, ...patch }));
  const text = (key: keyof typeof texts) => ({
    value: texts[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setTexts((t) => ({ ...t, [key]: e.target.value })),
  });

  const save = async () => {
    setSaving(true);
    const created = await createTournament(name.trim(), zone, texts.description.trim() || undefined);
    if (created.error !== null) {
      toast.error(created.error);
      setSaving(false);
      return;
    }
    const id = created.data;
    const info = await updateTournament(id, {
      shield_url: shield,
      venue_ids: venues.map((v) => v.id),
      instagram: texts.instagram.trim() || null,
      rules_text: texts.rules_text.trim() || null,
      prizes: texts.prizes.trim() || null,
    });
    const div = await upsertTournamentDivision(id, { ...division, name: division.name.trim() || categoryLabel(division.category) }, template);
    // El torneo ya existe: aunque algo falle se sigue en el panel, donde se completa.
    const failure = info.error ?? div.error;
    if (failure) toast.error(`El torneo se creó, pero faltó guardar algo: ${failure} Completalo desde acá.`);
    else toast.success("Torneo creado en borrador.");
    router.replace(`/organizador/${id}/torneo`);
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:py-12">
      <Link href="/organizador" className="inline-flex items-center gap-2 text-sm text-chalk-dim hover:text-chalk"><ArrowLeft className="size-4" aria-hidden /> Mis torneos</Link>
      <h1 className="mt-4 text-[28px] font-semibold tracking-tight">Nuevo torneo</h1>
      <p className="mt-1 text-chalk-dim">Queda en borrador: nadie lo ve hasta que lo publiques. Los datos y las canchas se cambian cuando quieras; la zona, los puntos, el ranking y el sistema, no.</p>
      {!allowed ? (
        <p role="alert" className="mt-8">Tu cuenta todavía no está habilitada para organizar torneos. Escribinos a @tornear.app en Instagram.</p>
      ) : (
        <form
          className="mt-8 space-y-10"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <section className="space-y-5">
            <h2 className="chalk-rule">El torneo</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nombre">
                <input required minLength={3} maxLength={60} pattern=".*\S.*\S.*\S.*" title="Al menos 3 letras" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Copa del Oeste" className={FIELD} />
              </Field>
              <Field label="Zona">
                <select required value={zone} onChange={(e) => { setZone(e.target.value); setVenues([]); }} className={FIELD}>
                  <option value="">Elegí la zona</option>
                  {(zones ?? []).map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </Field>
            </div>
            {zones === null ? <p role="alert" className="text-sm text-card-red">No se pudieron cargar las zonas. Actualizá la página.</p> : null}
            <ShieldPicker value={shield} name={name} onChange={setShield} onBusy={setUploading} />
            <Field label="Instagram"><input maxLength={60} placeholder="@tutorneo" className={FIELD} {...text("instagram")} /></Field>
            <Field label="Descripción"><textarea maxLength={400} placeholder="Ej: Fútbol 7 los sábados en Ituzaingó." className={TEXTAREA} {...text("description")} /></Field>
          </section>

          <section>
            <h2 className="chalk-rule mb-4">Canchas</h2>
            <VenuePicker key={zone} zone={zone} zones={zones ?? []} value={venues} onChange={setVenues} />
          </section>

          <section className="space-y-5">
            <h2 className="chalk-rule">Primera división</h2>
            <DivisionFields division={division} template={template} onChange={set} onTemplate={setTemplate} />
            <p className="text-sm text-chalk-dim">Si hay más divisiones (por ejemplo, femenino), se suman después.</p>
          </section>

          <section className="space-y-5">
            <h2 className="chalk-rule">Reglas</h2>
            <div className="grid gap-5 sm:grid-cols-4">
              {POINTS.map((p) => (
                <Field key={p.key} label={`Puntos por ${p.label.toLowerCase()}`}>
                  <input type="number" required min={0} max={10} value={division[p.key]} onChange={(e) => set({ [p.key]: Math.min(10, Math.max(0, Math.trunc(Number(e.target.value) || 0))) })} className={FIELD} />
                </Field>
              ))}
              <Field label="Plantel mínimo"><OptionalNumber value={division.min_roster ?? null} max={30} placeholder="Sin mínimo" onChange={(v) => set({ min_roster: v })} /></Field>
            </div>
            <Check label="Suma al ranking de TorneAR" hint="Los partidos mueven el puntaje de los equipos. Cada partido con horario necesita una cancha." checked={division.counts_for_ranking ?? true} onChange={(v) => set({ counts_for_ranking: v })} />
            <Field label="Reglamento"><textarea maxLength={2000} placeholder="Ej: 2 tiempos de 25'. 5 amarillas = 1 fecha." className={TEXTAREA} {...text("rules_text")} /></Field>
            <Field label="Premios"><textarea maxLength={500} placeholder="Ej: Campeón: camisetas + $200.000" className={TEXTAREA} {...text("prizes")} /></Field>
            <p className="text-sm text-chalk-dim">Desempate: diferencia de gol, goles a favor, entre ellos, fair play y sorteo.</p>
          </section>

          <Button type="submit" size="lg" disabled={saving || uploading}>
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : null} Crear en borrador
          </Button>
        </form>
      )}
    </main>
  );
}

/** Categoría, formato y sistema de una división nueva. */
export function DivisionFields({ division, template, onChange, onTemplate }: { division: DivisionInput; template: DivisionTemplate; onChange: (p: Partial<DivisionInput>) => void; onTemplate: (t: DivisionTemplate) => void }) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Categoría">
          <select value={division.category} onChange={(e) => onChange({ category: e.target.value as DivisionInput["category"] })} className={FIELD}>
            {CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Formato de juego">
          <select value={division.format} onChange={(e) => onChange({ format: e.target.value as DivisionInput["format"] })} className={FIELD}>
            {FORMAT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Nombre de la división">
          <input maxLength={40} value={division.name} placeholder={categoryLabel(division.category)} onChange={(e) => onChange({ name: e.target.value })} className={FIELD} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm text-chalk-dim">Cómo se juega</legend>
        <Choice name="sistema" options={TEMPLATE_OPTIONS} value={template} onChange={(v) => onTemplate(v as DivisionTemplate)} />
      </fieldset>
    </>
  );
}
