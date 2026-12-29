"use client";

import { ErrorScreen } from "@/components/errors/ErrorScreen";

export default function DashboardError({ error }: { error: unknown }) {
  return <ErrorScreen error={error} homeHref="/dashboard" homeLabel="Ir al resumen" />;
}
