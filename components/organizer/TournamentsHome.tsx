"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, LogOut, Plus } from "lucide-react";
import { Shield } from "@/components/organizer/Shield";
import { Button } from "@/components/ui/button";
import { signOutOrganizer } from "@/lib/organizer-auth-actions";
import { getMyTournaments, isTournamentOrganizer, type MyTournamentRow } from "@/lib/torneos/tournaments-api";
import { ROLE_LABEL, STATUS_LABEL } from "@/lib/torneos/labels";

interface HomeData {
  rows: MyTournamentRow[];
  organizer: boolean;
  error: string | null;
}

async function fetchHome(): Promise<HomeData> {
  const [mine, organizer] = await Promise.all([getMyTournaments(), isTournamentOrganizer()]);
  return { rows: mine.data ?? [], organizer: organizer.data ?? false, error: mine.error };
}

export function TournamentsHome({ email }: { email: string | null }) {
  const [data, setData] = useState<HomeData | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchHome().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 md:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Mis torneos</h1>
          {email ? <p className="mt-1 text-[15px] text-chalk-dim">{email}</p> : null}
        </div>
        <form action={signOutOrganizer}>
          <Button type="submit" variant="ghost" className="text-chalk-dim">
            <LogOut aria-hidden /> Cerrar sesión
          </Button>
        </form>
      </div>

      {data?.organizer ? (
        <Button asChild size="lg" className="mt-6"><Link href="/organizador/nuevo"><Plus aria-hidden /> Crear torneo</Link></Button>
      ) : null}

      <div className="mt-8" aria-busy={data === null}>
        {data === null ? (
          <p className="text-chalk-dim">Cargando tus torneos…</p>
        ) : data.error ? (
          <div className="flex flex-col items-start gap-3">
            <p role="alert">{data.error}</p>
            <Button
              variant="outline"
              onClick={() => {
                setData(null);
                void fetchHome().then(setData);
              }}
            >
              Reintentar
            </Button>
          </div>
        ) : data.rows.length === 0 ? (
          <div className="max-w-prose border-t border-chalk-line pt-6">
            <p className="text-lg font-medium">
              {data.organizer ? "Todavía no tenés torneos." : "Esta cuenta no organiza ningún torneo."}
            </p>
            <p className="mt-2 text-chalk-dim">
              {data.organizer
                ? "Creá el primero: queda en borrador hasta que lo publiques."
                : "Si organizás uno, fijate de haber entrado con la misma cuenta que usás en la app. Si todavía no organizás en TorneAR, escribinos a @tornear.app en Instagram."}
            </p>
          </div>
        ) : (
          <ul className="border-t border-chalk-line">
            {data.rows.map((t) => (
              <li key={t.id} className="border-b border-chalk-line">
                <Link href={`/organizador/${t.id}`} className="flex items-center gap-4 rounded-md px-2 py-4 hover:bg-slate">
                  <Shield url={t.shield_url} name={t.name} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold">{t.name}</span>
                    <span className="text-sm text-chalk-dim">
                      {STATUS_LABEL[t.status]} · {ROLE_LABEL[t.my_role]}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-chalk-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
