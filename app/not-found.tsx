import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "No encontramos esa página — torneAR" };

export default function NotFound() {
  return (
    <div
      data-admin-shell
      className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 bg-pitch px-4 text-center"
    >
      <h1 className="text-[28px] font-semibold tracking-tight text-chalk">No encontramos esa página</h1>
      <p className="max-w-sm text-[15px] text-chalk-dim">
        Puede que el link esté mal escrito o que la página ya no exista.
      </p>
      <Link
        href="/"
        className="mt-2 inline-flex min-h-11 items-center rounded-md bg-go px-5 text-sm font-medium text-on-card transition-colors hover:bg-go/90"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
