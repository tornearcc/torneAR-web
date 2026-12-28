import assert from "node:assert/strict";
import test from "node:test";
import { staleCopies } from "../scripts/sync-torneos.mjs";

test("la lógica de torneos copiada de la app está al día", (t) => {
  const stale = staleCopies();
  if (stale === null) return t.skip("la app no está al lado de la web");
  assert.deepEqual(stale, [], "Corré: node scripts/sync-torneos.mjs");
});
