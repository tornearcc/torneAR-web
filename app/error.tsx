"use client";

import { ErrorScreen } from "@/components/errors/ErrorScreen";

export default function RootError({ error }: { error: unknown }) {
  return <ErrorScreen error={error} />;
}
