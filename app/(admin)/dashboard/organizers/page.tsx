import { requireAdminAuth } from "@/lib/admin-guard";
import { fetchOrganizers } from "@/lib/organizers-data";
import { OrganizersBoard } from "@/components/admin/OrganizersBoard";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";

/**
 * Quién puede crear torneos en la app (D-92). La lista sale de
 * `dashboard_tournament_organizers` y los cambios van por
 * `admin_set_tournament_organizer`; las dos exigen is_admin en la base.
 */
export default async function OrganizersPage() {
  // Guarda propia además de la del layout (P2-12).
  await requireAdminAuth();
  const { data, error } = await fetchOrganizers();

  return (
    <PageTransition className="gap-8">
      <PageHeader title="Organizadores" description="Quién puede crear torneos en la app." />
      {error ? (
        <p className="rounded-md border border-card-red/40 bg-card-red/10 p-4 text-[15px] text-chalk">
          No se pudieron cargar los organizadores: {error}
        </p>
      ) : (
        <OrganizersBoard organizers={data} />
      )}
    </PageTransition>
  );
}
