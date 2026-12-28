import { PanelProvider } from "@/components/organizer/panel-context";
import { PanelShell } from "@/components/organizer/PanelShell";

export default async function TournamentPanelLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PanelProvider key={id} tournamentId={id}>
      <PanelShell>{children}</PanelShell>
    </PanelProvider>
  );
}
