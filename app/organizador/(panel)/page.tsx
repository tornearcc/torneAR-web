import { TournamentsHome } from "@/components/organizer/TournamentsHome";
import { requireOrganizerSession } from "@/lib/organizer-guard";

export default async function OrganizerHomePage() {
  const { email } = await requireOrganizerSession();
  return <TournamentsHome email={email} />;
}
