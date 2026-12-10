/**
 * Texto del encabezado de «Pedidos de canchas».
 *
 * La lista trae como mucho 100 pedidos (los más viejos primero), así que el
 * total sale de `admin_count_pending_venue_requests`. Si el conteo falla, se
 * usa lo que se ve.
 *
 * Solo sintaxis TS que Node puede borrar: el test corre con `node --test`.
 */
export function pendingSummary(total: number | null, shown: number): string {
  const count = total ?? shown;
  const base = `${count} pedido${count === 1 ? "" : "s"} pendiente${count === 1 ? "" : "s"}.`;
  return count > shown ? `${base} Se muestran los ${shown} más viejos.` : base;
}
