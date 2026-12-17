"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Search, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  searchOrganizerCandidatesAction,
  setOrganizerAction,
  type OrganizerCandidate,
} from "@/lib/organizers-actions";
import type { Organizer, OrganizerTournament } from "@/lib/organizers-data";

const STATUS_LABEL: Record<OrganizerTournament["status"], string> = {
  BORRADOR: "Borrador",
  INSCRIPCION: "Inscripción abierta",
  EN_CURSO: "En curso",
  FINALIZADO: "Terminado",
  CANCELADO: "Cancelado",
};

const SEARCH_DEBOUNCE_MS = 350;

// Con zona fija: el servidor corre en UTC y el navegador no.
const day = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});

type Person = Pick<Organizer, "profile_id" | "username" | "full_name">;
type Pending = { person: Person; enabled: boolean };

export function OrganizersBoard({ organizers }: { organizers: Organizer[] }) {
  const [dialog, setDialog] = useState<Pending | null>(null);
  const [isPending, startTransition] = useTransition();

  const enabled = organizers.filter((o) => o.revoked_at === null);
  const revoked = organizers.filter((o) => o.revoked_at !== null);

  function handleConfirm() {
    if (!dialog) return;
    const { person, enabled: enable } = dialog;
    startTransition(async () => {
      const result = await setOrganizerAction({ profileId: person.profile_id, enabled: enable });
      if (result.ok) {
        setDialog(null);
        toast.success(enable ? `@${person.username} habilitado` : `Permiso quitado a @${person.username}`, {
          description: result.message,
        });
      } else {
        toast.error("No se pudo guardar", { description: result.error });
      }
    });
  }

  return (
    <>
      <section>
        <h2 className="chalk-rule mb-4">Habilitar a alguien</h2>
        <CandidateSearch
          enabledIds={new Set(enabled.map((o) => o.profile_id))}
          onPick={(person) => setDialog({ person, enabled: true })}
        />
      </section>

      <section>
        <h2 className="chalk-rule mb-4">Habilitados ({enabled.length})</h2>
        {enabled.length === 0 ? (
          <EmptyState
            icon={Trophy}
            tone="neutral"
            title="Todavía no hay organizadores"
            description="Buscá a la persona arriba para habilitarla."
          />
        ) : (
          <ul>
            {enabled.map((o) => (
              <OrganizerRow key={o.profile_id} organizer={o} note={`Habilitado el ${day.format(new Date(o.enabled_at))}`}>
                <Button
                  size="xs"
                  disabled={isPending}
                  onClick={() => setDialog({ person: o, enabled: false })}
                  className="border border-card-red/40 bg-transparent text-card-red hover:bg-card-red/10 hover:text-card-red"
                >
                  Quitar permiso
                </Button>
              </OrganizerRow>
            ))}
          </ul>
        )}
      </section>

      {revoked.length > 0 ? (
        <section>
          <h2 className="chalk-rule mb-4">Ya no tienen permiso ({revoked.length})</h2>
          <ul>
            {revoked.map((o) => (
              <OrganizerRow
                key={o.profile_id}
                organizer={o}
                note={`Sin permiso desde el ${day.format(new Date(o.revoked_at ?? o.enabled_at))}`}
              >
                <Button
                  size="xs"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setDialog({ person: o, enabled: true })}
                >
                  Volver a habilitar
                </Button>
              </OrganizerRow>
            ))}
          </ul>
        </section>
      ) : null}

      <ConfirmDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.enabled ? "¿Habilitar como organizador?" : "¿Quitar el permiso?"}
        message={
          dialog ? (
            <strong className="text-neutral-on-surface">
              {dialog.person.full_name} (@{dialog.person.username})
            </strong>
          ) : (
            ""
          )
        }
        impact={
          dialog?.enabled
            ? "Va a poder crear torneos. Le llega el aviso «Ya podés crear tu torneo en TorneAR»."
            : "No va a poder crear torneos nuevos, pero sigue manejando los que ya tiene. No le llega ningún aviso."
        }
        confirmLabel={dialog?.enabled ? "Habilitar" : "Quitar permiso"}
        tone={dialog?.enabled ? "primary" : "danger"}
        loading={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}

function OrganizerRow({
  organizer,
  note,
  children,
}: {
  organizer: Organizer;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 border-b border-chalk-line py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-[15px] text-chalk">
          <span className="font-medium">{organizer.full_name}</span>{" "}
          <span className="text-chalk-dim">@{organizer.username}</span>
        </p>
        <p className="text-[13px] text-chalk-faint">{note}</p>
        {organizer.tournaments.length === 0 ? (
          <p className="mt-2 text-sm text-chalk-dim">Todavía no creó ningún torneo.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {organizer.tournaments.map((t) => (
              <li key={t.id} className="text-chalk">
                {t.name}
                <span className="text-chalk-dim">
                  {" "}
                  · {STATUS_LABEL[t.status] ?? t.status} · {t.teams} {t.teams === 1 ? "equipo" : "equipos"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}

type SearchState = { term: string; rows: OrganizerCandidate[]; error: string | null };

function CandidateSearch({
  enabledIds,
  onPick,
}: {
  enabledIds: Set<string>;
  onPick: (person: Person) => void;
}) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<SearchState | null>(null);

  const term = draft.trim();
  const canSearch = term.replace(/^@/, "").length >= 2;

  useEffect(() => {
    if (!canSearch) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let next: SearchState;
      try {
        const r = await searchOrganizerCandidatesAction(term);
        next = { term, rows: r.ok ? r.rows : [], error: r.ok ? null : r.error };
      } catch {
        next = { term, rows: [], error: "Se cortó la conexión. Probá de nuevo." };
      }
      // Una respuesta vieja no pisa a la de lo último que se escribió.
      if (!cancelled) setResult(next);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, canSearch]);

  const current = canSearch && result?.term === term ? result : null;

  return (
    <div className="flex max-w-xl flex-col gap-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-neutral-outline"
          aria-hidden="true"
        />
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Buscar por nombre o usuario…"
          aria-label="Buscar a quién habilitar"
          className="w-full rounded-md border border-chalk-line bg-pitch-deep py-2 pl-8 pr-8 text-[15px] text-neutral-on-surface outline-none placeholder:text-neutral-outline focus:border-chalk"
        />
        {canSearch && !current ? (
          <Loader2
            className="absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-chalk-dim"
            aria-hidden="true"
          />
        ) : null}
      </div>

      <div aria-live="polite">
        {current?.error ? (
          <p className="text-sm text-danger-error">No se pudo buscar: {current.error}</p>
        ) : current && current.rows.length === 0 ? (
          <p className="text-sm text-chalk-dim">No hay ninguna cuenta activa con ese nombre o usuario.</p>
        ) : current ? (
          <ul className="rounded-md border border-chalk-line">
            {current.rows.map((row) => (
              <li
                key={row.profile_id}
                className="flex items-center justify-between gap-3 border-b border-chalk-line px-3 py-2 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-[15px] text-chalk">
                    {row.full_name} <span className="text-chalk-dim">@{row.username}</span>
                  </p>
                  {row.zone ? <p className="truncate text-[13px] text-chalk-faint">{row.zone}</p> : null}
                </div>
                {enabledIds.has(row.profile_id) ? (
                  <span className="shrink-0 text-[13px] text-go">Ya habilitado</span>
                ) : (
                  <Button size="xs" variant="outline" onClick={() => onPick(row)}>
                    Habilitar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
