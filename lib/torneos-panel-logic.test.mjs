import assert from "node:assert/strict";
import test from "node:test";
import { fixtureDates, fromLocalInputs, keepBracketOrder, lastKickoff, nextSaturday, parseDraft, resultSignature, roundIdForZone, sortPlayers, toLocalInputs } from "./torneos/panel-logic.ts";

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

test("keepBracketOrder respeta los cruces a mano solo si están los mismos equipos", () => {
  const s = (id) => ({ team_id: id });
  const mine = [s("b"), s("a"), null, s("c")];
  assert.equal(keepBracketOrder(mine, [s("a"), s("b"), s("c"), null]), mine);
  const other = [s("a"), s("b"), s("d"), null];
  assert.equal(keepBracketOrder(mine, other), other);
  assert.deepEqual(keepBracketOrder([], other), other);
});

test("sortPlayers ordena por número y deja al final a los que no tienen", () => {
  const p = (display_name, shirt_number) => ({ display_name, shirt_number });
  assert.deepEqual(sortPlayers([p("Zoe", null), p("Beto", 9), p("Ana", null), p("Caro", 0)]).map((x) => x.display_name), ["Caro", "Beto", "Ana", "Zoe"]);
});

test("fixtureDates salta los días que no se juega y las fechas libres", () => {
  assert.deepEqual(fixtureDates("2027-01-04", [6, 0], ["2027-01-10"], 3), ["2027-01-09", "2027-01-16", "2027-01-17"]);
  assert.deepEqual(fixtureDates("2027-01-04", [], [], 3), []);
  assert.deepEqual(fixtureDates("", [6], [], 3), []);
});

test("lastKickoff reparte por cancha y avisa si pasa la medianoche", () => {
  assert.equal(lastKickoff("14:00", 60, 8, 2), "17:00");
  assert.equal(lastKickoff("14:00", 50, 3, 0), "15:40");
  assert.equal(lastKickoff("22:00", 60, 2, 1), "23:00");
  assert.equal(lastKickoff("22:00", 60, 3, 1), null);
});

test("nextSaturday nunca es hoy", () => {
  assert.equal(nextSaturday(new Date(2027, 0, 9)), "2027-01-16");
  assert.equal(nextSaturday(new Date(2027, 0, 10)), "2027-01-16");
});

test("roundIdForZone elige la ronda de la zona", () => {
  const round = { roundId: "1", matches: [{ round_id: "1", group_label: "A" }, { round_id: "2", group_label: "B" }] };
  assert.equal(roundIdForZone(round, "B"), "2");
  assert.equal(roundIdForZone(round, "C"), "1");
});
