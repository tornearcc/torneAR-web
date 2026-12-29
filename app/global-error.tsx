"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/errors/ErrorScreen";

// Reemplaza al layout raíz cuando el que falla es ese layout: por eso trae su
// propio <html> y vuelve a importar los estilos.
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="es">
      <body className="flex min-h-dvh flex-col font-sans">
        <title>Algo falló — torneAR</title>
        <ErrorScreen error={error} />
      </body>
    </html>
  );
}
