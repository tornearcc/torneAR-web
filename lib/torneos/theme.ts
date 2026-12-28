/**
 * Paleta del panel del organizador a partir de un solo color. Cambia el tono y
 * conserva la luminancia de la paleta de cancha (globals.css), así los textos se
 * leen igual de bien con cualquier color.
 */

type Rgb = [number, number, number];

export const DEFAULT_ACCENT = "#53e076";

/** Los mismos valores que `--pitch`, `--chalk`, etc. en globals.css. */
const BASE = {
  "--pitch": "#0f2419",
  "--pitch-deep": "#0b1c13",
  "--slate": "#1a3326",
  "--slate-high": "#22402f",
  "--chalk": "#eef2ea",
  "--chalk-dim": "#b4c4b6",
  "--chalk-faint": "#849a89",
  "--chalk-line": "#2e4d3c",
  "--on-card": "#0f2419",
  "--surface-low": "#132b1e",
  "--surface-variant": "#2a4a38",
  "--surface-bright": "#325541",
} as const;

export type Theme = Record<keyof typeof BASE | "--go" | "--brand-primary", string>;

export const isAccent = (v: string | null | undefined): v is string => /^#[0-9a-f]{6}$/.test(v ?? "");

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl([r, g, b]: Rgb): { h: number; s: number } {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const l = (max + min) / 2;
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)) };
}

function fromHsl(h: number, s: number, l: number): number[] {
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  });
}

/** El color de ese tono y saturación con la luminancia pedida. */
function atLuminance(h: number, s: number, target: number): string {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (luminance(fromHsl(h, s, mid)) < target) lo = mid;
    else hi = mid;
  }
  return toHex(fromHsl(h, s, hi));
}

/** Los colores del panel, o null para dejar el verde de TorneAR. */
export function themeFor(accent: string | null | undefined): Theme | null {
  if (!isAccent(accent) || accent === DEFAULT_ACCENT) return null;
  const { h, s } = toHsl(toRgb(accent));
  // Un gris, un blanco o un negro dan un panel neutro, no uno rojizo.
  const strength = Math.min(1, s / 0.4);
  const base = Object.fromEntries(
    Object.entries(BASE).map(([name, hex]) => {
      const rgb = toRgb(hex);
      return [name, atLuminance(h, toHsl(rgb).s * strength, luminance(rgb))];
    }),
  ) as Record<keyof typeof BASE, string>;
  // Botones y textos destacados: el color elegido, aclarado lo justo para leerse sobre la fila marcada.
  const needed = 4.6 * (luminance(toRgb(base["--slate-high"])) + 0.05) - 0.05;
  const own = luminance(toRgb(accent));
  const go = own >= needed ? accent : atLuminance(h, s, needed);
  return { ...base, "--go": go, "--brand-primary": go };
}

/** Los colores principales de una imagen (RGBA), del más al menos presente. Sin blancos, negros ni grises. */
export function mainColors(data: ArrayLike<number>, max = 4): string[] {
  const buckets = new Map<number, { weight: number; sum: Rgb }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const rgb: Rgb = [data[i], data[i + 1], data[i + 2]];
    const spread = (Math.max(...rgb) - Math.min(...rgb)) / 255;
    if (spread < 0.2) continue;
    const key = Math.round(toHsl(rgb).h / 30) % 12;
    const b = buckets.get(key) ?? { weight: 0, sum: [0, 0, 0] as Rgb };
    b.weight += spread;
    rgb.forEach((c, j) => (b.sum[j] += c * spread));
    buckets.set(key, b);
  }
  const total = [...buckets.values()].reduce((n, b) => n + b.weight, 0);
  return [...buckets.values()]
    .filter((b) => b.weight > total * 0.04)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, max)
    .map((b) => toHex(b.sum.map((c) => c / b.weight)));
}
