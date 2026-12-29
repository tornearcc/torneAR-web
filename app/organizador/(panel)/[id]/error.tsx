"use client";

import { ErrorScreen } from "@/components/errors/ErrorScreen";

export default function TournamentError({ error }: { error: unknown }) {
  return <ErrorScreen error={error} homeHref="/organizador" homeLabel="Ver mis torneos" />;
}
