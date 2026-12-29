import { requireAdminAuth } from "@/lib/admin-guard";
import { fetchTeamsPage, resolvePage, resolveTeamSearch, TEAMS_PAGE_SIZE } from "@/lib/teams-data";
import { TeamsTable } from "@/components/admin/TeamsTable";
import { TeamsToolbar } from "@/components/admin/TeamsToolbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { Pagination } from "@/components/ui/Pagination";

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // El layout también exige admin, pero en el App Router layout y página se
  // renderizan en paralelo: sin esta guarda, la consulta corre igual sin sesión
  // (el 28/09 la respuesta sin login llevaba «No se pudieron cargar…»).
  await requireAdminAuth();

  const params = await searchParams;
  const search = resolveTeamSearch(params);
  const page = resolvePage(params);
  const result = await fetchTeamsPage(search, page);

  return (
    <PageTransition className="gap-6">
      <PageHeader
        title="Equipos"
        description={
          result.error
            ? "Zonas y excepciones al candado de zona."
            : `${result.total.toLocaleString("es-AR")} ${result.total === 1 ? "equipo" : "equipos"}. Un equipo cambia de zona una vez por temporada${result.seasonName ? ` (${result.seasonName})` : ""}; acá se hacen las excepciones.`
        }
      />

      <TeamsToolbar search={search} />

      {result.error ? (
        <p className="rounded-md border border-card-red/40 bg-card-red/10 p-4 text-[15px] text-chalk">
          No se pudieron cargar los equipos: {result.error}
        </p>
      ) : (
        <>
          <TeamsTable teams={result.rows} zones={result.zones} />
          <Pagination page={page} size={TEAMS_PAGE_SIZE} total={result.total} />
        </>
      )}
    </PageTransition>
  );
}
