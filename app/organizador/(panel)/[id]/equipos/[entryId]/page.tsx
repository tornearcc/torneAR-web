import { TeamView } from "@/components/organizer/TeamView";

export default async function Page({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = await params;
  return <TeamView key={entryId} entryId={entryId} />;
}
