import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { requireOrganizerSession } from "@/lib/organizer-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel del organizador · TorneAR",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#0F2419" };

export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  await requireOrganizerSession();
  return (
    // `data-admin-shell`: la paleta de cancha de globals.css.
    <div data-admin-shell className="min-h-dvh bg-pitch text-chalk">
      {children}
      {/* Arriba: abajo a la derecha tapa el botón de guardar de los diálogos. */}
      <Toaster position="top-center" />
    </div>
  );
}
