import { requireAdminAuth } from "@/lib/admin-guard";
import { formatRangeLabel, resolveDateRange } from "@/lib/date-range";
import { fetchJourney, fetchStuckMatches, fetchZoneNames } from "@/lib/journey-data";
import { JourneyBoard, StuckMatches, TournamentsUse } from "@/components/admin/JourneyBoard";
import { ZoneFilter } from "@/components/admin/ZoneFilter";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";

export default async function JourneyPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireAdminAuth();

  const params = await searchParams;
  const range = resolveDateRange(params);
  const zones = await fetchZoneNames();
  const asked = Array.isArray(params.zone) ? params.zone[0] : params.zone;
  const zone = asked && zones.includes(asked) ? asked : null;
  const [journey, stuck] = await Promise.all([fetchJourney(range, zone), fetchStuckMatches(zone)]);
  const now = new Date().getTime();

  return (
    <PageTransition>
      <PageHeader
        title="Recorrido"
        description={`De la cuenta nueva al primer partido. ${formatRangeLabel(range)}. El % es cuántos pasan desde el paso anterior; en amarillo, donde más se frena.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter range={range} />
            <ZoneFilter zones={zones} active={zone} />
          </div>
        }
      />
      {journey.data ? <JourneyBoard journey={journey.data} /> : <Failed what="el recorrido" message={journey.error} />}
      {stuck.error ? <Failed what="los partidos trabados" message={stuck.error} /> : <StuckMatches matches={stuck.data} now={now} />}
      {journey.data ? <TournamentsUse journey={journey.data} zone={zone} /> : null}
    </PageTransition>
  );
}

function Failed({ what, message }: { what: string; message: string | null }) {
  return (
    <p className="rounded-md border border-card-red/40 bg-card-red/10 p-4 text-[15px] text-chalk">
      No se pudo cargar {what}: {message}
    </p>
  );
}
