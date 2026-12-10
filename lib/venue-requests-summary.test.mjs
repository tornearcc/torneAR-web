// Corre con `node --test` (Node ≥ 22.18 quita los tipos del .ts importado).
import { test } from "node:test";
import assert from "node:assert/strict";

import { pendingSummary } from "./venue-requests-summary.ts";

test("uno solo, en singular", () => {
  assert.equal(pendingSummary(1, 1), "1 pedido pendiente.");
});

test("todos entran en la lista", () => {
  assert.equal(pendingSummary(3, 3), "3 pedidos pendientes.");
});

test("más de los que se muestran: aclara que son los más viejos", () => {
  assert.equal(pendingSummary(130, 100), "130 pedidos pendientes. Se muestran los 100 más viejos.");
});

test("sin el total (falló el conteo), usa los que se ven", () => {
  assert.equal(pendingSummary(null, 2), "2 pedidos pendientes.");
});
