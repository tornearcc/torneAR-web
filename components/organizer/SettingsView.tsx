"use client";

import { useEffect, useState } from "react";
import { Copy, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { ColorSection } from "@/components/organizer/ColorSection";
import { DivisionFields } from "@/components/organizer/CreateTournament";
import { FIELD } from "@/components/organizer/field";
import { Field, TEXTAREA } from "@/components/organizer/form";
import { RulesSection } from "@/components/organizer/RulesSection";
import { ShieldPicker } from "@/components/organizer/ShieldPicker";
import { StaffSection } from "@/components/organizer/StaffSection";
import { VenuePicker } from "@/components/organizer/VenuePicker";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { copyText } from "@/lib/torneos/copy";
import { categoryLabel, STATUS_LABEL } from "@/lib/torneos/labels";
import { buildTournamentShareMessage } from "@/lib/torneos/tournament-link";
import { closeCheckWarning } from "@/lib/torneos/tournament-helpers";
import { getTournamentCloseCheck, setTournamentStatus, updateTournament, upsertTournamentDivision, type DivisionInput, type DivisionTemplate, type TournamentPatch } from "@/lib/torneos/tournaments-api";
import { fetchZones, type VenueOption } from "@/lib/torneos/venues";
import { cn } from "@/lib/utils";

export function SettingsView() {
  const { detail, division, canManage } = usePanel();
  if (!canManage) return <p className="text-chalk-dim">Los datos del torneo los manejan el organizador y los administradores.</p>;
  const { status } = detail.tournament;
  const isOwner = detail.my_role === "ORGANIZADOR";
  return (
    <div className="max-w-3xl space-y-12">
      <h1 className="text-[28px] font-semibold tracking-tight">Torneo</h1>
      <StatusSection isOwner={isOwner} />
      {division ? <RulesSection key={division.id} division={division} editable={isOwner && status !== "FINALIZADO" && status !== "CANCELADO"} /> : null}
      {isOwner && (status === "BORRADOR" || status === "INSCRIPCION") ? <NewDivision /> : null}
      <InfoSection isOwner={isOwner} />
      {isOwner ? <ColorSection /> : null}
      <StaffSection isOwner={isOwner} />
      {isOwner && status !== "CANCELADO" && status !== "FINALIZADO" ? <CancelSection /> : null}
    </div>
  );
}

type NextStatus = "INSCRIPCION" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
interface Change {
  to: NextStatus;
  title: string;
  message: string;
  action: string;
}

const PUBLISH: Change = { to: "INSCRIPCION", title: "Publicar torneo", action: "Publicar", message: "El torneo aparece en Mercado › Torneos y los equipos pueden pedir entrar con el código." };
const START_NOW: Change = { to: "EN_CURSO", title: "Publicar y empezar", action: "Publicar y empezar", message: "El torneo queda publicado y en curso: ya podés cargar resultados." };
const START: Change = { to: "EN_CURSO", title: "Empezar el torneo", action: "Empezar", message: "Se cierra la inscripción y el torneo pasa a «En curso»." };
const FINISH: Change = { to: "FINALIZADO", title: "Terminar el torneo", action: "Terminar", message: "El torneo queda terminado y se definen el campeón y el goleador. Si te equivocaste, después lo podés reabrir." };
const REOPEN: Change = { to: "EN_CURSO", title: "Reabrir el torneo", action: "Reabrir", message: "Vuelve a «En curso» para cargar o corregir lo que falte. No se pierde ningún resultado." };
const CANCEL: Change = { to: "CANCELADO", title: "Cancelar el torneo", action: "Cancelar el torneo", message: "Se cancelan también los partidos que faltan jugar. Los resultados cargados quedan. No se puede deshacer." };

function StatusDialog({ change, onClose }: { change: Change; onClose: () => void }) {
  const { detail, reload } = usePanel();
  const [busy, setBusy] = useState(false);
  const { id, name } = detail.tournament;
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={change.title}
      message={change.message}
      confirmLabel={change.action}
      tone={change.to === "CANCELADO" ? "danger" : "primary"}
      requireTypedConfirmation={change.to === "CANCELADO" ? name.trim() : null}
      loading={busy}
      onConfirm={async () => {
        setBusy(true);
        const r = await setTournamentStatus(id, change.to);
        if (r.error !== null) toast.error(r.error);
        else {
          await reload();
          toast.success("Listo. El estado del torneo cambió.");
        }
        setBusy(false);
        onClose();
      }}
    />
  );
}

function StatusSection({ isOwner }: { isOwner: boolean }) {
  const { detail, entries, fixture } = usePanel();
  const [change, setChange] = useState<Change | null>(null);
  const [checking, setChecking] = useState(false);
  const t = detail.tournament;
  const accepted = entries.filter((e) => e.status === "ACEPTADO").length;
  const checks = [
    { ok: !!t.description || !!t.rules_text, label: "Descripción o reglamento" },
    { ok: detail.divisions.length > 0, label: detail.divisions.length === 1 ? "1 división" : `${detail.divisions.length} divisiones` },
    { ok: accepted >= 2, label: accepted === 1 ? "1 equipo aceptado" : `${accepted} equipos aceptados` },
    { ok: fixture.length > 0, label: fixture.length > 0 ? `Fixture armado (${fixture.length} partidos)` : "Fixture sin armar" },
  ];
  /** Antes de terminar, dice qué quedaría sin definir. */
  const pick = async (c: Change) => {
    if (c !== FINISH) return setChange(c);
    setChecking(true);
    const r = await getTournamentCloseCheck(t.id);
    setChecking(false);
    if (r.error !== null) return void toast.error(r.error);
    const warning = closeCheckWarning(r.data);
    setChange(warning ? { ...c, title: "Todavía falta algo", action: "Terminar igual", message: `${warning} ${c.message}` } : c);
  };
  const main: Partial<Record<typeof t.status, Change[]>> = { BORRADOR: [PUBLISH, START_NOW], INSCRIPCION: [START], EN_CURSO: [FINISH], FINALIZADO: [REOPEN] };

  return (
    <section>
      <h2 className="chalk-rule">Estado</h2>
      <p className="mt-4 text-lg font-semibold">{STATUS_LABEL[t.status]}</p>
      {t.status === "BORRADOR" ? (
        <>
          <p className="mt-1 text-chalk-dim">Todavía no lo ve nadie. Esto es lo que conviene tener antes de publicarlo:</p>
          <ul className="mt-3 space-y-1">
            {checks.map((c) => (
              <li key={c.label} className={cn("text-[15px]", !c.ok && "text-card-yellow")}>
                <span aria-hidden className="mr-2 inline-block w-4">{c.ok ? "✓" : "–"}</span>
                {c.label}
                <span className="sr-only">{c.ok ? ": listo" : ": falta"}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {isOwner
          ? (main[t.status] ?? []).map((c, i) => (
              <Button key={c.title} variant={i === 0 && (t.status === "BORRADOR" || t.status === "INSCRIPCION") ? "default" : "outline"} disabled={checking} onClick={() => void pick(c)}>
                {c === PUBLISH ? "Publicar y abrir la inscripción" : c.title}
              </Button>
            ))
          : null}
        {t.status !== "BORRADOR" && t.status !== "CANCELADO" ? (
          <Button variant="outline" onClick={() => void copyText(buildTournamentShareMessage(t), "Mensaje copiado: pegalo en WhatsApp.")}><Copy aria-hidden /> Copiar link para compartir</Button>
        ) : null}
      </div>
      {change ? <StatusDialog change={change} onClose={() => setChange(null)} /> : null}
    </section>
  );
}

function CancelSection() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h2 className="chalk-rule">Cancelar</h2>
      <p className="mt-4 max-w-prose text-[15px] text-chalk-dim">Se cancelan los partidos que faltan jugar y no se puede deshacer.</p>
      <Button variant="outline" className="mt-3 text-card-red" onClick={() => setOpen(true)}>Cancelar el torneo</Button>
      {open ? <StatusDialog change={CANCEL} onClose={() => setOpen(false)} /> : null}
    </section>
  );
}

type TextKey = "description" | "rules_text" | "prizes" | "instagram" | "contact";

function InfoSection({ isOwner }: { isOwner: boolean }) {
  const { detail, reload } = usePanel();
  const t = detail.tournament;
  // Solo lo que se tocó: guardar no pisa lo que otro haya cambiado desde la app.
  const [patch, setPatch] = useState<TournamentPatch>({});
  const [venues, setVenues] = useState<VenueOption[] | null>(null);
  const [zones, setZones] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    void fetchZones().then((z) => setZones(z ?? []));
  }, []);

  const name = patch.name ?? t.name;
  const dirty = Object.keys(patch).length > 0 || venues !== null;
  const text = (key: TextKey) => ({
    value: (key in patch ? patch[key] : t[key]) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setPatch((p) => ({ ...p, [key]: e.target.value })),
  });

  const save = async () => {
    setBusy(true);
    const r = await updateTournament(t.id, {
      ...patch,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(venues ? { venue_ids: venues.map((v) => v.id) } : {}),
    });
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      setPatch({});
      setVenues(null);
      toast.success("Datos guardados.");
    }
    setBusy(false);
  };

  return (
    <section>
      <h2 className="chalk-rule">Datos del torneo</h2>
      {!isOwner ? <p className="mt-4 text-chalk-dim">Los cambia solo el organizador.</p> : null}
      <fieldset disabled={!isOwner || busy} className="mt-4 space-y-5">
        <Field label="Nombre"><input maxLength={60} value={name} onChange={(e) => setPatch((p) => ({ ...p, name: e.target.value }))} className={FIELD} /></Field>
        <ShieldPicker value={patch.shield_url ?? t.shield_url} name={name} disabled={!isOwner || busy} onChange={(shield_url) => setPatch((p) => ({ ...p, shield_url }))} onBusy={setUploading} />
        <Field label="Descripción"><textarea maxLength={400} className={TEXTAREA} {...text("description")} /></Field>
        <Field label="Reglamento"><textarea maxLength={2000} className={cn(TEXTAREA, "min-h-40")} {...text("rules_text")} /></Field>
        <Field label="Premios"><textarea maxLength={500} className={TEXTAREA} {...text("prizes")} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Instagram"><input maxLength={60} placeholder="@tutorneo" className={FIELD} {...text("instagram")} /></Field>
          <Field label="Otro contacto"><input maxLength={120} className={FIELD} {...text("contact")} /></Field>
        </div>
        <div>
          <p className="mb-2 text-sm text-chalk-dim">Canchas</p>
          <VenuePicker zone={t.zone} zones={zones} value={venues ?? t.venues} disabled={!isOwner || busy} onChange={setVenues} />
        </div>
      </fieldset>
      {isOwner ? (
        <Button size="lg" className="mt-5" disabled={!dirty || busy || uploading || name.trim().length < 3} onClick={() => void save()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar los datos
        </Button>
      ) : null}
    </section>
  );
}

const EMPTY_DIVISION: DivisionInput = { name: "", category: "MUJERES", format: "FUTBOL_5" };

function NewDivision() {
  const { detail, reload, selectDivision } = usePanel();
  const [draft, setDraft] = useState<DivisionInput | null>(null);
  const [template, setTemplate] = useState<DivisionTemplate>("LIGA");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!draft) return;
    setBusy(true);
    const r = await upsertTournamentDivision(detail.tournament.id, { ...draft, name: draft.name.trim() || categoryLabel(draft.category) }, template);
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      selectDivision(r.data);
      setDraft(null);
      toast.success("División sumada. Ahora estás viendo la nueva.");
    }
    setBusy(false);
  };

  return (
    <section>
      <h2 className="chalk-rule">Divisiones</h2>
      {detail.divisions.length > 0 ? <p className="mt-4 text-[15px]">{detail.divisions.map((d) => d.name).join(", ")}</p> : null}
      {draft ? (
        <div className="mt-4 space-y-5">
          <DivisionFields division={draft} template={template} onChange={(p) => setDraft({ ...draft, ...p })} onTemplate={setTemplate} />
          <p className="text-sm text-chalk-dim">Gana 3 puntos, empata 1 y suma al ranking de TorneAR.</p>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => void add()}>{busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Sumar división</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="mt-3" onClick={() => setDraft(EMPTY_DIVISION)}><Plus aria-hidden /> Sumar otra división</Button>
      )}
    </section>
  );
}
