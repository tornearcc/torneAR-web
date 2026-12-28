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

export const CATEGORY_OPTIONS = [
  { value: "HOMBRES", label: "Masculino" },
  { value: "MUJERES", label: "Femenino" },
  { value: "MIXTO", label: "Mixto" },
] as const;

export const FORMAT_OPTIONS = [
  { value: "FUTBOL_5", label: "Fútbol 5" },
  { value: "FUTBOL_6", label: "Fútbol 6" },
  { value: "FUTBOL_7", label: "Fútbol 7" },
  { value: "FUTBOL_8", label: "Fútbol 8" },
  { value: "FUTBOL_9", label: "Fútbol 9" },
  { value: "FUTBOL_11", label: "Fútbol 11" },
] as const;

/** Las mismas plantillas que `upsert_tournament_division`. */
export const TEMPLATE_OPTIONS = [
  { value: "LIGA", label: "Liga", hint: "Todos contra todos." },
  { value: "LIGA_PLAYOFFS", label: "Liga con playoffs", hint: "Los primeros pasan a una llave." },
  { value: "ZONAS_LLAVE", label: "Zonas con llave", hint: "Grupos y después eliminación." },
  { value: "ORO_PLATA", label: "Copa de Oro y Plata", hint: "Zonas y llave: los que pierden siguen en la Plata." },
  { value: "ELIMINACION", label: "Eliminación directa", hint: "Llave desde el primer partido." },
] as const;

export const categoryLabel = (value: string) => CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? value;
export const formatLabel = (value: string) => FORMAT_OPTIONS.find((o) => o.value === value)?.label ?? value;
