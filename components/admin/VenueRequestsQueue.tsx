"use client";

import { useState, useTransition } from "react";
import { CheckCheck, ExternalLink, MapPin } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ActionResult } from "@/lib/admin-queues-actions";
import {
  approveVenueRequestAction,
  linkVenueRequestAction,
  rejectVenueRequestAction,
  resolveCityRequestAction,
  resolveVenueRequestLinkAction,
  setVenueRequestLocationAction,
} from "@/lib/venue-requests-actions";
import type { TeamFormat, VenueRequestRow, ZoneOption } from "@/lib/venue-requests-data";

const FORMATS: readonly TeamFormat[] = ["FUTBOL_5", "FUTBOL_6", "FUTBOL_7", "FUTBOL_8", "FUTBOL_9", "FUTBOL_11"];
const QUICK_REASONS = ["No es una cancha de fútbol", "No encontramos la ubicación", "Pedido duplicado"];

const inputClass =
  "w-full rounded-md border border-chalk-line bg-pitch-deep px-3 py-2 text-[15px] text-chalk outline-none [color-scheme:dark] placeholder:text-chalk-faint focus:border-chalk";

const STATUS_LABELS: Record<VenueRequestRow["status"], string> = {
  PENDIENTE: "Pendiente",
  APROBADO: "Aprobado",
  YA_EXISTIA: "Ya existía",
  RECHAZADO: "Rechazado",
};

function shortFormat(format: string): string {
  return format.replace("FUTBOL_", "F");
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

function coordsHref(r: VenueRequestRow): string | null {
  if (r.lat === null || r.lng === null) return null;
  return `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`;
}

/** De dónde salieron las coordenadas: el admin decide si confía antes de aprobar. */
const SOURCE_LABELS: Record<NonNullable<VenueRequestRow["locationSource"]>, string> = {
  GPS: "GPS del teléfono de quien pidió: puede haberlo hecho desde otro lado",
  MAPS_LINK: "sacadas del link que pegó",
  ADMIN: "cargadas a mano por un admin",
};

function useAction() {
  const [isPending, startTransition] = useTransition();
  function run(action: () => Promise<ActionResult>, onOk?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(result.message);
        onOk?.();
      } else {
        toast.error("No se pudo completar", { description: result.error });
      }
    });
  }
  return { isPending, run };
}

function ZoneInput({
  zones,
  value,
  onChange,
  listId,
}: {
  zones: ZoneOption[];
  value: string;
  onChange: (name: string) => void;
  listId: string;
}) {
  return (
    <>
      <input
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Escribí y elegí la zona"
        className={inputClass}
      />
      <datalist id={listId}>
        {zones.map((z) => (
          <option key={z.id} value={z.name} />
        ))}
      </datalist>
    </>
  );
}

function RejectForm({ id, onDone }: { id: string; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const { isPending, run } = useAction();
  return (
    <div className="flex flex-col gap-2 rounded-md border border-chalk-line p-3">
      <div className="flex flex-wrap gap-2">
        {QUICK_REASONS.map((q) => (
          <Button key={q} type="button" size="xs" variant="outline" onClick={() => setReason(q)}>
            {q}
          </Button>
        ))}
      </div>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        placeholder="Motivo que le llega a la persona"
        className={inputClass}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending || !reason.trim()}
          onClick={() => run(() => rejectVenueRequestAction({ id, reason }), onDone)}
        >
          Rechazar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function ApproveForm({ request, zones, onDone }: { request: VenueRequestRow; zones: ZoneOption[]; onDone: () => void }) {
  const [name, setName] = useState(request.name);
  const [address, setAddress] = useState("");
  const [zoneName, setZoneName] = useState(request.zoneName ?? "");
  const [formats, setFormats] = useState<TeamFormat[]>(request.formats);
  const { isPending, run } = useAction();
  const zoneId = zones.find((z) => z.name === zoneName)?.id ?? null;

  return (
    <div className="flex flex-col gap-3 rounded-md border border-chalk-line p-3">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nombre" className={inputClass} />
      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Dirección (opcional)"
        className={inputClass}
      />
      <ZoneInput zones={zones} value={zoneName} onChange={setZoneName} listId={`zones-${request.id}`} />
      <div className="flex flex-wrap gap-3">
        {FORMATS.map((f) => (
          <label key={f} className="flex items-center gap-1.5 text-sm text-chalk">
            <input
              type="checkbox"
              checked={formats.includes(f)}
              onChange={(e) =>
                setFormats((prev) => (e.target.checked ? [...prev, f] : prev.filter((x) => x !== f)))
              }
            />
            {shortFormat(f)}
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={isPending || !zoneId || formats.length === 0 || name.trim().length < 2}
          onClick={() =>
            zoneId &&
            run(() => approveVenueRequestAction({ id: request.id, name, address, zoneId, formats }), onDone)
          }
        >
          Crear cancha
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
      {!zoneId && zoneName ? <p className="text-sm text-card-red">Esa zona no está en la lista.</p> : null}
    </div>
  );
}

function LocationForm({ id, lat: initialLat, lng: initialLng }: { id: string; lat: number | null; lng: number | null }) {
  const [lat, setLat] = useState(initialLat === null ? "" : String(initialLat));
  const [lng, setLng] = useState(initialLng === null ? "" : String(initialLng));
  const { isPending, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitud (-34.60)" className={`${inputClass.replace("w-full", "")} w-44`} />
      <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitud (-58.38)" className={`${inputClass.replace("w-full", "")} w-44`} />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isPending || !lat || !lng}
        onClick={() => run(() => setVenueRequestLocationAction({ id, lat: Number(lat), lng: Number(lng) }))}
      >
        {initialLat === null ? "Guardar coordenadas" : "Corregir coordenadas"}
      </Button>
    </div>
  );
}

function CourtCard({ request, zones }: { request: VenueRequestRow; zones: ZoneOption[] }) {
  const [panel, setPanel] = useState<"approve" | "reject" | null>(null);
  const { isPending, run } = useAction();
  const href = coordsHref(request);
  const pending = request.status === "PENDIENTE";

  return (
    <article className="flex flex-col gap-3 border-b border-chalk-line py-5 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold text-chalk">{request.name}</h2>
        <span className="text-sm text-chalk-dim">
          {pending ? formatDateTime(request.createdAt) : `${STATUS_LABELS[request.status]} · ${formatDateTime(request.resolvedAt ?? request.createdAt)}`}
        </span>
      </div>
      <p className="text-[15px] text-chalk-dim">
        {request.formats.map(shortFormat).join(", ")} · {request.zoneName ?? "sin zona"} · pidió @{request.requester.username}
      </p>
      {request.notes ? <p className="text-[15px] text-chalk">«{request.notes}»</p> : null}
      {!pending && (request.venueName || request.rejectReason) ? (
        <p className="text-sm text-chalk-dim">{request.venueName ?? request.rejectReason}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-chalk underline underline-offset-4">
            <ExternalLink className="size-3.5" aria-hidden="true" /> Ver las coordenadas en el mapa
          </a>
        ) : null}
        {request.mapsUrl ? (
          <a
            href={request.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-chalk underline underline-offset-4"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" /> Link que pegó
          </a>
        ) : null}
        <span className="text-chalk-faint">
          {request.lat !== null
            ? `${request.lat}, ${request.lng} · ${request.locationSource ? SOURCE_LABELS[request.locationSource] : "origen desconocido"}`
            : "Sin coordenadas"}
        </span>
      </div>

      {pending ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <LocationForm key={`${request.lat},${request.lng}`} id={request.id} lat={request.lat} lng={request.lng} />
            {request.mapsUrl && !(request.locationSource === "MAPS_LINK" && request.lat !== null) ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() =>
                  run(() => resolveVenueRequestLinkAction({ id: request.id, mapsUrl: request.mapsUrl as string }))
                }
              >
                Sacar coordenadas del link
              </Button>
            ) : null}
          </div>

          {request.nearby.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[13px] text-chalk-faint">Canchas a menos de 300 m</p>
              {request.nearby.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
                  <span className="flex items-center gap-1.5 text-chalk">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {v.name}
                    <span className="text-chalk-faint">
                      · {v.distanceM} m{v.address ? ` · ${v.address}` : ""}
                    </span>
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => run(() => linkVenueRequestAction({ id: request.id, venueId: v.id }))}
                  >
                    Es esta
                  </Button>
                </div>
              ))}
            </div>
          ) : request.lat !== null ? (
            <p className="text-[13px] text-chalk-faint">No hay canchas cargadas a menos de 300 m.</p>
          ) : null}

          {panel === "approve" ? (
            <ApproveForm request={request} zones={zones} onDone={() => setPanel(null)} />
          ) : panel === "reject" ? (
            <RejectForm id={request.id} onDone={() => setPanel(null)} />
          ) : (
            <div className="flex gap-2">
              <Button type="button" size="sm" disabled={request.lat === null} onClick={() => setPanel("approve")}>
                Aprobar
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setPanel("reject")}>
                Rechazar
              </Button>
            </div>
          )}
        </>
      ) : null}
    </article>
  );
}

function CityCard({ request, zones }: { request: VenueRequestRow; zones: ZoneOption[] }) {
  const [panel, setPanel] = useState<"resolve" | "reject" | null>(null);
  const [zoneName, setZoneName] = useState("");
  const { isPending, run } = useAction();
  const zoneId = zones.find((z) => z.name === zoneName)?.id ?? null;
  const pending = request.status === "PENDIENTE";

  return (
    <article className="flex flex-col gap-3 border-b border-chalk-line py-5 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold text-chalk">
          {request.name} <span className="font-normal text-chalk-faint">· {request.province}</span>
        </h2>
        <span className="text-sm text-chalk-dim">
          {pending ? formatDateTime(request.createdAt) : STATUS_LABELS[request.status]}
        </span>
      </div>
      <p className="text-[15px] text-chalk-dim">pidió @{request.requester.username}</p>
      {request.notes ? <p className="text-[15px] text-chalk">«{request.notes}»</p> : null}
      {!pending && (request.zoneName || request.rejectReason) ? (
        <p className="text-sm text-chalk-dim">{request.zoneName ?? request.rejectReason}</p>
      ) : null}

      {pending ? (
        panel === "resolve" ? (
          <div className="flex flex-col gap-2 rounded-md border border-chalk-line p-3">
            <p className="text-[13px] text-chalk-faint">
              Primero cargá la zona (migración + scraper). Después elegila acá y avisamos.
            </p>
            <ZoneInput zones={zones} value={zoneName} onChange={setZoneName} listId={`city-${request.id}`} />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={isPending || !zoneId}
                onClick={() =>
                  zoneId && run(() => resolveCityRequestAction({ id: request.id, zoneId }), () => setPanel(null))
                }
              >
                Marcar cargada
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPanel(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : panel === "reject" ? (
          <RejectForm id={request.id} onDone={() => setPanel(null)} />
        ) : (
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => setPanel("resolve")}>
              Marcar cargada
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setPanel("reject")}>
              Rechazar
            </Button>
          </div>
        )
      ) : null}
    </article>
  );
}

export function VenueRequestsQueue({ requests, zones }: { requests: VenueRequestRow[]; zones: ZoneOption[] }) {
  if (requests.length === 0) {
    return <EmptyState icon={CheckCheck} title="Todo al día" description="No hay pedidos para mostrar." />;
  }

  const courts = requests.filter((r) => r.kind === "CANCHA");
  const cities = requests.filter((r) => r.kind === "CIUDAD");

  return (
    <div className="flex flex-col gap-10">
      {courts.length > 0 ? (
        <section aria-label="Canchas" className="flex flex-col">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-chalk-faint">
            Canchas ({courts.length})
          </h2>
          {courts.map((r) => (
            <CourtCard key={r.id} request={r} zones={zones} />
          ))}
        </section>
      ) : null}
      {cities.length > 0 ? (
        <section aria-label="Ciudades" className="flex flex-col">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-chalk-faint">
            Ciudades ({cities.length})
          </h2>
          {cities.map((r) => (
            <CityCard key={r.id} request={r} zones={zones} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
