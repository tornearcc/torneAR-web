import type { Metadata } from "next";
import { OrganizerLogin } from "@/components/organizer/OrganizerLogin";

export const metadata: Metadata = {
  title: "Ingresar — Panel del organizador · TorneAR",
  robots: { index: false },
};

// Fuera de (panel): ese layout exige sesión y manda acá.
export default async function OrganizerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div data-admin-shell className="flex min-h-dvh flex-col items-center justify-center bg-pitch px-4 py-10">
      <OrganizerLogin googleFailed={Boolean(error)} />
    </div>
  );
}
