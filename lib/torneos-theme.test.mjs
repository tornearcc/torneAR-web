import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { contrast, isAccent, mainColors, themeFor } from "./torneos/theme.ts";

const COLORS = ["#1d4ed8", "#7f1d1d", "#ffd400", "#000000", "#ffffff", "#808080", "#ff00aa", "#0b3d2e", "#5b21b6", "#ff6600"];

test("con cualquier color los textos se leen", () => {
  for (const c of COLORS) {
    const t = themeFor(c);
    for (const bg of ["--pitch", "--pitch-deep", "--slate", "--slate-high"]) {
      assert.ok(contrast(t["--chalk"], t[bg]) >= 7, `${c}: texto sobre ${bg}`);
      assert.ok(contrast(t["--chalk-dim"], t[bg]) >= 4.5, `${c}: texto suave sobre ${bg}`);
      assert.ok(contrast(t["--go"], t[bg]) >= 4.5, `${c}: destacado sobre ${bg}`);
    }
    assert.ok(contrast(t["--on-card"], t["--go"]) >= 4.5, `${c}: texto del botón`);
  }
});

test("sin color, con el verde o con algo inválido queda la paleta de siempre", () => {
  for (const c of [null, undefined, "", "#53e076", "red", "#FFF", "#1d4ed8;}"]) assert.equal(themeFor(c), null);
  assert.equal(isAccent("#1d4ed8"), true);
});

test("un gris da un panel neutro", () => {
  const p = themeFor("#808080")["--pitch"];
  assert.equal(p.slice(1, 3), p.slice(3, 5));
  assert.equal(p.slice(3, 5), p.slice(5, 7));
});

test("la paleta de base es la de globals.css", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const src = readFileSync(new URL("./torneos/theme.ts", import.meta.url), "utf8");
  const base = [...src.matchAll(/^ {2}"(--[a-z-]+)": "(#[0-9a-f]{6})"/gm)];
  assert.equal(base.length, 12);
  for (const [, name, hex] of base) assert.ok(css.includes(`${name}: ${hex};`), name);
});

test("mainColors ordena por presencia e ignora blancos y transparentes", () => {
  const px = (rgba, n) => Array.from({ length: n }, () => rgba).flat();
  const data = [...px([255, 255, 255, 255], 50), ...px([20, 40, 200, 255], 30), ...px([240, 200, 20, 255], 10), ...px([255, 0, 0, 0], 40)];
  assert.deepEqual(mainColors(data), ["#1428c8", "#f0c814"]);
  assert.deepEqual(mainColors(px([10, 10, 10, 255], 5)), []);
});
