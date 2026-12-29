"use client";

import { useEffect } from "react";

/**
 * Pantalla de error compartida. «Reintentar» recarga la página entera en vez
 * de usar el `retry` de Next: así también se recupera quien tenía la web
 * abierta durante un deploy y pide un archivo que ya no existe.
 */
export function ErrorScreen({ error, homeHref = "/", homeLabel = "Volver al inicio" }: {
  error: unknown;
  homeHref?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div
      data-admin-shell
      role="alert"
      className="flex min-h-[70dvh] flex-1 flex-col items-center justify-center gap-4 bg-pitch px-4 text-center"
    >
      <h1 className="text-[28px] font-semibold tracking-tight text-chalk">Algo falló</h1>
      <p className="max-w-sm text-[15px] text-chalk-dim">
        No pudimos mostrar esta página. Probá de nuevo; si sigue igual, escribinos a tornearcc@gmail.com.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-md bg-go px-5 text-sm font-medium text-on-card transition-colors hover:bg-go/90"
        >
          Reintentar
        </button>
        {/* `<a>` y no `Link`: si falló la app, una carga completa es lo seguro. */}
        <a
          href={homeHref}
          className="inline-flex min-h-11 items-center rounded-md border border-chalk-line px-5 text-sm font-medium text-chalk transition-colors hover:bg-slate"
        >
          {homeLabel}
        </a>
      </div>
      {digest && <p className="text-xs text-chalk-dim">Código: {digest}</p>}
    </div>
  );
}
