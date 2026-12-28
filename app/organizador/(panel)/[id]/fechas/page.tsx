import { RoundsView } from "@/components/organizer/RoundsView";

export default async function RoundsPage({
  searchParams,
}: {
  searchParams: Promise<{ partido?: string }>;
}) {
  const { partido } = await searchParams;
  return <RoundsView key={partido ?? ""} openMatchId={partido ?? null} />;
}
