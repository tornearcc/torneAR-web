import { sanitizeInviteName } from "../../[username]/invite-name";
import { sanitizeTeamCode } from "../../[username]/team-invite";

/**
 * Link de un torneo: `/i/torneo/<id>?n=<nombre>[&c=<código>]`, o el de reclamar
 * un equipo cargado sin cuenta: `/i/torneo/<id>?t=<equipo>&r=<código>`.
 *
 * Lo arma la app en `tornear/lib/tournament-link.ts`. Cuelga de `/i/` porque es
 * el único path que el SO ya abre en la app. El nombre viaja en la URL porque
 * la zona pública no consulta la base (ver `invite-name.ts`).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TournamentInvite {
  name: string | null;
  /** Con código, el link es para que un capitán anote su equipo. */
  code: string | null;
  /** Con código de reclamo, el link es para que el capitán reclame su equipo. Gana sobre `code`. */
  claimCode: string | null;
  teamName: string | null;
  /** Para abrir la app a mano si el SO no interceptó el link. `null` si el id está roto. */
  appDeepLink: string | null;
}

export function resolveTournamentInvite(
  id: string,
  params: { [key: string]: string | string[] | undefined },
): TournamentInvite {
  const claimCode = sanitizeTeamCode(params.r);
  const code = claimCode ? null : sanitizeTeamCode(params.c);
  return {
    name: sanitizeInviteName(params.n),
    code,
    claimCode,
    teamName: sanitizeInviteName(params.t),
    appDeepLink: !UUID.test(id)
      ? null
      : claimCode
        ? `tornear://tournament-claim?code=${claimCode}`
        : code
          ? `tornear://tournament-join?code=${code}`
          : `tornear://tournament/${id}`,
  };
}
