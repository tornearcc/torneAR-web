import type { StaffRole, TournamentStatus } from "@/lib/torneos/schemas";

export const STATUS_LABEL: Record<TournamentStatus, string> = {
  BORRADOR: "Borrador",
  INSCRIPCION: "Inscripción abierta",
  EN_CURSO: "En curso",
  FINALIZADO: "Terminado",
  CANCELADO: "Cancelado",
};

export const ROLE_LABEL: Record<StaffRole, string> = {
  ORGANIZADOR: "Organizador",
  ADMINISTRADOR: "Administrador",
  ARBITRO: "Árbitro",
};
