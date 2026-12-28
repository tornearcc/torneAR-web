import { Trophy } from "lucide-react";
import { Shield } from "@/components/organizer/Shield";
import type { BracketRound, BracketSlot, DivisionBracket } from "@/lib/torneos/schemas";
import { bracketLabel, formatMatchDay, formatMatchTime } from "@/lib/torneos/tournament-helpers";
import { cn } from "@/lib/utils";

/** El cuadro: una columna por ronda. Con Oro y Plata, uno debajo del otro. */
export function BracketBoard({ bracket, onOpenMatch }: { bracket: DivisionBracket; onOpenMatch: (matchId: string) => void }) {
  return bracket.brackets.map((b) => {
    const main = b.rounds.filter((r) => !r.is_third_place);
    const third = b.rounds.find((r) => r.is_third_place);
    return (
      <section key={b.bracket} className="mt-8" aria-label={bracketLabel(b.bracket)}>
        {bracket.brackets.length > 1 ? <h2 className="chalk-rule">{bracketLabel(b.bracket)}</h2> : null}
        {b.champion ? (
          <p className="mt-3 flex items-center gap-3 text-lg">
            <Trophy className="size-6 text-card-yellow" aria-hidden />
            <Shield url={b.champion.shield_url} name={b.champion.name} size={36} />
            <span>Campeón: <strong className="font-semibold">{b.champion.name}</strong></span>
          </p>
        ) : null}
        <div className="mt-4 flex gap-5 overflow-x-auto pb-3">
          {main.map((r) => <Round key={r.number} round={r} onOpenMatch={onOpenMatch} />)}
          {third ? <Round round={third} onOpenMatch={onOpenMatch} /> : null}
        </div>
      </section>
    );
  });
}

function Round({ round, onOpenMatch }: { round: BracketRound; onOpenMatch: (matchId: string) => void }) {
  return (
    <div className="flex min-w-44 max-w-64 flex-1 flex-col">
      <h3 className="text-sm font-medium text-chalk-dim">{round.name}</h3>
      <ul className="mt-2 flex flex-1 flex-col justify-around gap-3">
        {round.slots.map((s) => (
          <li key={s.slot}><Slot slot={s} onOpenMatch={onOpenMatch} /></li>
        ))}
      </ul>
    </div>
  );
}

function Slot({ slot: s, onOpenMatch }: { slot: BracketSlot; onOpenMatch: (matchId: string) => void }) {
  const matchId = s.match_id;
  const caption =
    s.winner !== null
      ? s.status === "WO_A" || s.status === "WO_B" ? "Final, WO" : s.penalties_a !== null ? "Final, por penales" : matchId ? "Final" : "Pasó directo"
      : s.scheduled_at ? `${formatMatchDay(s.scheduled_at)}, ${formatMatchTime(s.scheduled_at)}` : matchId ? "Sin horario" : "A definir";
  const line = (side: "A" | "B") => {
    const team = side === "A" ? s.team_a : s.team_b;
    const goals = side === "A" ? s.goals_a : s.goals_b;
    const penalties = side === "A" ? s.penalties_a : s.penalties_b;
    const lost = s.winner !== null && s.winner !== side;
    return (
      <span className="flex min-h-8 items-center gap-2">
        {team ? <Shield url={team.shield_url} name={team.name} size={22} /> : <span className="size-[22px] shrink-0 rounded-full border border-dashed border-chalk-faint" aria-hidden />}
        <span className={cn("min-w-0 flex-1 truncate text-[15px]", !team ? "text-chalk-faint" : lost ? "text-chalk-dim" : "font-medium")}>{team?.name ?? "A definir"}</span>
        {goals !== null ? (
          <span className={cn("tabular-nums", s.winner === side ? "font-semibold text-go" : "text-chalk-dim")}>
            {goals}{penalties !== null ? <span className="text-xs"> ({penalties})</span> : null}
          </span>
        ) : null}
      </span>
    );
  };
  const body = (
    <>
      <span className="mb-1 block text-xs text-chalk-dim">{caption}</span>
      {line("A")}
      {line("B")}
    </>
  );
  const box = "block w-full rounded-md border border-chalk-line px-3 py-2 text-left";
  if (!matchId) return <div className={box}>{body}</div>;
  return <button type="button" onClick={() => onOpenMatch(matchId)} className={cn(box, "bg-pitch-deep hover:border-chalk-faint")}>{body}</button>;
}
