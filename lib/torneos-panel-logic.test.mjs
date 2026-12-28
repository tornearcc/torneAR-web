import assert from "node:assert/strict";
import test from "node:test";
import { fromLocalInputs, parseDraft, resultSignature, toLocalInputs } from "./torneos/panel-logic.ts";

test("parseDraft pide los dos goles y rechaza lo que no es un número", () => {
  assert.deepEqual(parseDraft({ a: "3", b: "0" }), { a: 3, b: 0 });
  for (const d of [undefined, { a: "3", b: "" }, { a: "-1", b: "0" }, { a: "1.5", b: "0" }, { a: "100", b: "0" }]) {
    assert.equal(parseDraft(d), null);
  }
});

test("el horario va y vuelve sin correrse", () => {
  const iso = new Date(2027, 0, 3, 9, 5).toISOString();
  assert.deepEqual(toLocalInputs(iso), { date: "2027-01-03", time: "09:05" });
  assert.equal(fromLocalInputs("2027-01-03", "09:05"), iso);
  assert.equal(fromLocalInputs("", ""), null);
  assert.equal(fromLocalInputs("2027-01-03", ""), undefined);
});

test("resultSignature cambia con el marcador y los eventos, no con su orden", () => {
  const match = { status: "FINALIZADO", goals_a: 2, goals_b: 1 };
  const gol = { player_id: "1", kind: "GOL", quantity: 1 };
  const roja = { player_id: "2", kind: "ROJA", quantity: 1 };
  const base = resultSignature({ match, events: [gol, roja] });
  assert.equal(resultSignature({ match, events: [roja, gol] }), base);
  assert.notEqual(resultSignature({ match, events: [gol] }), base);
  assert.notEqual(resultSignature({ match: { ...match, goals_a: 3 }, events: [gol, roja] }), base);
});
