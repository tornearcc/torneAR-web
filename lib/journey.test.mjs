import assert from "node:assert/strict";
import test from "node:test";
import { funnel } from "./journey.ts";

const steps = (...v) => v.map((value, i) => ({ label: `p${i}`, value }));

test("marca el paso donde se pierde la mayor proporción", () => {
  const r = funnel(steps(64, 37, 4, 1));
  assert.deepEqual(r.map((x) => x.rate), [null, 58, 11, 25]);
  assert.deepEqual(r.map((x) => x.worst), [false, false, true, false]);
});
test("si pasan casi todos no marca nada", () => {
  assert.ok(funnel(steps(200, 190, 180)).every((x) => !x.worst));
});
test("con pocos casos no marca nada", () => {
  assert.ok(funnel(steps(8, 1, 0)).every((x) => !x.worst));
});
test("sin datos no divide por cero", () => {
  assert.deepEqual(funnel(steps(0, 0)).map((x) => [x.width, x.rate]), [[0, null], [0, null]]);
});
