import type { Metadata } from "next";
import { PhoneFrame } from "@/components/landing/PhoneFrame";
import { PitchLines } from "@/components/landing/PitchLines";
import { StoreButtons } from "@/components/landing/StoreButtons";
import { CopyCodeButton } from "@/components/landing/CopyCodeButton";
import { OG_IMAGE } from "@/lib/site-metadata";
import { resolveTournamentInvite } from "./tournament-invite";

// Página a la que cae quien toca el link de un torneo sin la app instalada: con
// la app, el SO lo intercepta y abre la ficha. No consulta Supabase ni salta
// sola a `tornear://` (mismos motivos que en `/i/[username]`).

type TournamentInvitePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const VIEW_DESCRIPTION =
  "Mirá el fixture, la tabla y los goleadores en torneAR. Gratis para iPhone y Android.";
const CLAIM_DESCRIPTION =
  "Bajate torneAR y reclamá tu equipo con el código: queda a tu nombre y suma al ranking. Gratis para iPhone y Android.";
const JOIN_DESCRIPTION =
  "Bajate torneAR, creá tu equipo y anotalo con el código del torneo. Gratis para iPhone y Android.";

export async function generateMetadata({
  params,
  searchParams,
}: TournamentInvitePageProps): Promise<Metadata> {
  const { id } = await params;
  const { name, code, claimCode, teamName } = resolveTournamentInvite(
    id,
    await searchParams,
  );
  const title = claimCode
    ? `Reclamá ${teamName ?? "tu equipo"} en torneAR`
    : code
      ? `Anotá tu equipo en ${name ?? "el torneo"}`
      : `${name ?? "Torneo"} en torneAR`;
  const description = claimCode
    ? CLAIM_DESCRIPTION
    : code
      ? JOIN_DESCRIPTION
      : VIEW_DESCRIPTION;

  return {
    title,
    description,
    // Cada torneo se comparte de mano en mano: no hace falta que Google lo liste.
    robots: { index: false },
    openGraph: {
      title,
      description,
      siteName: "torneAR",
      locale: "es_AR",
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function TournamentInvitePage({
  params,
  searchParams,
}: TournamentInvitePageProps) {
  const { id } = await params;
  const { name, code, claimCode, teamName, appDeepLink } =
    resolveTournamentInvite(id, await searchParams);
  const shownCode = claimCode ?? code;
  const steps = claimCode
    ? [
        "Bajate torneAR y creá tu cuenta.",
        "Volvé a tocar este link: se abre «Reclamar mi equipo» con el código cargado.",
        "O en la app: Equipo › Unirme a un equipo, y pegá el código de abajo.",
      ]
    : code
      ? [
          "Bajate torneAR y creá tu cuenta.",
          "Creá tu equipo, o pedí entrar si ya existe.",
          "Volvé a tocar este link y anotá tu equipo con el código de abajo.",
        ]
      : [
          "Bajate torneAR y creá tu cuenta.",
          "Volvé a tocar este link: se abre el torneo en la app.",
        ];

  return (
    <section className="relative isolate overflow-hidden">
      <PitchLines />

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10 lg:pt-20 lg:pb-24">
        <div className="flex min-w-0 flex-col items-start gap-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 font-display text-sm font-bold tracking-widest text-brand-gold uppercase">
            Torneo
          </p>

          <h1 className="font-display w-full text-5xl leading-[0.92] font-extrabold tracking-tight text-neutral-on-surface uppercase [overflow-wrap:anywhere] sm:text-7xl">
            {claimCode ? (
              <>
                Reclamá tu equipo
                <br />
                <span className="text-brand-primary">
                  {teamName ?? "en torneAR"}
                </span>
              </>
            ) : (
              <>
                {code ? (
                  <>
                    Anotá tu equipo en
                    <br />
                  </>
                ) : null}
                <span className="text-brand-primary">
                  {name ?? "el torneo"}
                </span>
              </>
            )}
          </h1>

          <p className="max-w-md text-lg text-neutral-on-surface-variant">
            {claimCode
              ? "El organizador cargó tu equipo en el torneo. Reclamalo con el código: queda a tu nombre, invitás a tus compañeros y suma al ranking."
              : code
                ? "El torneo se sigue en torneAR: fixture, resultados, tabla y goleadores en el celular."
                : "El fixture, los resultados, la tabla y los goleadores están en torneAR."}
          </p>

          <ol className="flex w-full max-w-md flex-col gap-3 text-neutral-on-surface">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="font-display flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-primary/15 text-sm font-extrabold text-brand-primary">
                  {index + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>

          <StoreButtons />

          {shownCode ? (
            <div className="w-full max-w-md rounded-xl border border-neutral-outline-variant bg-surface-container p-4">
              <p className="text-xs font-bold tracking-widest text-neutral-outline uppercase">
                {claimCode
                  ? "Código para reclamar el equipo"
                  : "Código del torneo"}
              </p>
              <p className="font-display mt-1 text-3xl font-extrabold tracking-widest break-all text-brand-primary">
                {shownCode}
              </p>
              <div className="mt-3">
                <CopyCodeButton code={shownCode} />
              </div>
            </div>
          ) : null}

          {appDeepLink ? (
            <a
              href={appDeepLink}
              className="text-sm text-neutral-on-surface-variant underline underline-offset-4 hover:text-neutral-on-surface"
            >
              ¿Ya tenés la app? Abrila acá
            </a>
          ) : null}
        </div>

        <div className="relative mx-auto w-full max-w-[17rem] lg:max-w-[21rem]">
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-16 bottom-16 -z-10 rounded-full bg-brand-primary/20 blur-3xl"
          />
          <PhoneFrame
            src="/landing/ranking.jpg"
            alt="torneAR: tabla de mejores equipos y goleadores"
            sizes="(min-width: 1024px) 336px, 272px"
            className="w-full -rotate-3"
          />
        </div>
      </div>
    </section>
  );
}
