/** Forma y cuentas del tablero «Recorrido». Sin dependencias: lo prueba lib/journey.test.mjs. */

export interface Journey {
  /** null cuando se filtra por zona: sin perfil no se sabe de dónde es la cuenta. */
  accounts: number | null;
  profiles: number;
  in_team: number;
  teams: number;
  teams_2plus: number;
  teams_ready: number;
  challenges: { sent: number; accepted: number; unanswered: number; rejected: number; cancelled: number; waiting: number };
  matches: { agreed: number; proposed: number; confirmed: number; played: number };
  tournament_played: number;
  organizer_web: { people: number; visits: number; results: number; sheets: number; cards: number };
}

export interface Step {
  label: string;
  value: number;
}

export interface FunnelRow extends Step {
  /** Ancho de la barra, 0 a 100, contra el primer paso. */
  width: number;
  /** Cuántos pasaron desde el paso anterior, en %. null en el primero o si el anterior es 0. */
  rate: number | null;
  /** El paso donde se pierde la mayor proporción. */
  worst: boolean;
}

/** Si pasan casi todos, no hay freno que marcar. */
const MAX_RATE = 80;
/** Con menos casos que esto, un porcentaje bajo es casualidad: no se marca. */
const MIN_BASE = 10;

export function funnel(steps: Step[]): FunnelRow[] {
  const first = steps[0]?.value ?? 0;
  const rows = steps.map((s, i) => {
    const prev = i > 0 ? steps[i - 1].value : null;
    return {
      ...s,
      width: first > 0 ? Math.min(100, (s.value / first) * 100) : 0,
      rate: prev ? Math.round((s.value / prev) * 100) : null,
      base: prev ?? 0,
    };
  });
  const candidates = rows.filter((r) => r.rate !== null && r.rate <= MAX_RATE && r.base >= MIN_BASE);
  const lowest = candidates.length > 0 ? Math.min(...candidates.map((r) => r.rate as number)) : null;
  const worst = rows.findIndex((r) => lowest !== null && r.rate === lowest && r.base >= MIN_BASE);
  return rows.map(({ label, value, width, rate }, i) => ({ label, value, width, rate, worst: i === worst }));
}
