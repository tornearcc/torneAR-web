import { requireAdminAuth } from "@/lib/admin-guard";
import {
  fetchPendingVenueRequestCount,
  fetchVenueRequests,
  fetchZoneOptions,
  type VenueRequestView,
} from "@/lib/venue-requests-data";
import { pendingSummary } from "@/lib/venue-requests-summary";
import { VenueRequestsQueue } from "@/components/admin/VenueRequestsQueue";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { SegmentedFilter } from "@/components/ui/SegmentedFilter";

/**
 * «Pedidos de canchas» (10/12): lo que la gente pide desde «¿No está tu
 * cancha / tu ciudad?» en la app. Aprobar crea la cancha; «Es esta» la vincula
 * a una ya cargada; rechazar pide motivo. Cada salida le avisa a quien pidió.
 */
export default async function VenueRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Guarda propia además de la del layout: en el App Router corren en
  // paralelo y sin esto la página consulta igual sin sesión (P2-12).
  await requireAdminAuth();

  const params = await searchParams;
  const view: VenueRequestView = params.ver === "resueltos" ? "RESUELTOS" : "PENDIENTE";

  const [{ requests, error }, zones, pendingTotal] = await Promise.all([
    fetchVenueRequests(view),
    fetchZoneOptions(),
    fetchPendingVenueRequestCount(),
  ]);
  const pendingCount = pendingTotal ?? (view === "PENDIENTE" ? requests.length : undefined);

  return (
    <PageTransition>
      <PageHeader
        title="Pedidos de canchas"
        description={
          error
            ? "Canchas y ciudades que pide la gente desde la app."
            : view === "PENDIENTE"
              ? pendingSummary(pendingTotal, requests.length)
              : "Últimos 100 pedidos resueltos."
        }
      />

      <div className="mb-6">
        <SegmentedFilter
          param="ver"
          defaultValue="pendientes"
          active={view === "PENDIENTE" ? "pendientes" : "resueltos"}
          options={[
            { value: "pendientes", label: "Pendientes", count: pendingCount },
            { value: "resueltos", label: "Resueltos" },
          ]}
        />
      </div>

      {error ? (
        <p className="rounded-md border border-card-red/40 bg-card-red/10 p-4 text-[15px] text-chalk">
          No se pudieron cargar los pedidos: {error}
        </p>
      ) : (
        <VenueRequestsQueue requests={requests} zones={zones} />
      )}
    </PageTransition>
  );
}
