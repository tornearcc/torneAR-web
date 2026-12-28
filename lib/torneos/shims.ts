/** Lo que la lógica copiada de la app espera encontrar y en la web es distinto. */
export const PASSWORD_MIN_LENGTH = 8;

export const Logger = {
  info: (message: string, details?: unknown) => console.info(message, details ?? ""),
  warn: (message: string, details?: unknown) => console.warn(message, details ?? ""),
  error: (message: string, details?: unknown) => console.error(message, details ?? ""),
};
