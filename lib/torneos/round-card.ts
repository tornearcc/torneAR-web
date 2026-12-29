import type { DivisionStandingRow } from "@/lib/torneos/tournaments-api";
import { bracketLabel, CUP_COLOR, cupForPosition, formatMatchDay, formatMatchTime, formatScore, type FixtureRound } from "@/lib/torneos/tournament-helpers";
import { shieldSrc } from "@/lib/torneos/shield";
import { themeFor } from "@/lib/torneos/theme";

/**
 * Placas para Instagram, dibujadas en un <canvas> del navegador. Mismo contenido
 * que las de la app (`tornear/lib/tournament-share.ts`), con escudos y en dos
 * medidas: publicación 4:5 e historia 9:16.
 */

export type CardFormat = "post" | "historia";
export const CARD_SIZE: Record<CardFormat, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  historia: { w: 1080, h: 1920 },
};

export interface CardMatch {
  a: { name: string; shield: string | null };
  b: { name: string; shield: string | null };
  center: string;
  /** Debajo del horario, cuando los partidos no son todos el mismo día. */
  note: string | null;
}

export type CardContent =
  | { kind: "fecha"; title: string; subtitle: string; matches: CardMatch[] }
  | { kind: "tabla"; title: string; subtitle: string; qualify: number | null; plata: number | null; rows: DivisionStandingRow[] };

const isPlayed = (status: string) => status === "FINALIZADO" || status === "WO_A" || status === "WO_B";

export function roundCard(round: FixtureRound): CardContent {
  const matches = round.matches.filter((m) => m.status !== "CANCELADO");
  const days = new Set(matches.map((m) => (m.scheduled_at ? formatMatchDay(m.scheduled_at) : null)));
  const venues = new Set(matches.map((m) => m.venue_name));
  const day = days.size === 1 ? [...days][0] : null;
  const venue = venues.size === 1 ? [...venues][0] : null;
  const anyPlayed = matches.some((m) => isPlayed(m.status));
  return {
    kind: "fecha",
    title: round.name,
    subtitle: [anyPlayed ? "Resultados" : null, day, venue].filter(Boolean).join(" · "),
    matches: matches.map((m) => {
      const played = isPlayed(m.status);
      const winner = m.status === "WO_A" ? m.team_a_name : m.status === "WO_B" ? m.team_b_name : null;
      return {
        a: { name: m.team_a_name, shield: m.team_a_shield },
        b: { name: m.team_b_name, shield: m.team_b_shield },
        center: played ? formatScore(m) : m.scheduled_at ? formatMatchTime(m.scheduled_at) : "vs.",
        note: winner ? `Ganó ${winner}` : !played && m.scheduled_at && days.size > 1 ? formatMatchDay(m.scheduled_at) : null,
      };
    }),
  };
}

export function standingsCard(rows: DivisionStandingRow[], zone: string | null, qualify: number | null, plata: number | null): CardContent {
  return { kind: "tabla", title: zone ? `Zona ${zone}` : "Tabla", subtitle: "Tabla de posiciones", qualify, plata, rows };
}

const GREEN = {
  "--pitch-deep": "#0b1c13",
  "--chalk-line": "#2e4d3c",
  "--chalk": "#eef2ea",
  "--chalk-dim": "#b4c4b6",
  "--chalk-faint": "#849a89",
  "--slate": "#1a3326",
  "--go": "#53e076",
};

function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // sin el escudo van las iniciales
    img.src = src;
  });
}

function fontFamily(variable: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || fallback;
}

export async function drawCard(
  canvas: HTMLCanvasElement,
  input: { tournament: string; tournamentShield: string | null; accent: string | null; format: CardFormat; content: CardContent },
): Promise<void> {
  const { content, format } = input;
  const {
    "--pitch-deep": BG,
    "--chalk-line": LINE,
    "--chalk": TEXT,
    "--chalk-dim": DIM,
    "--chalk-faint": FAINT,
    "--slate": SLATE,
    "--go": ACCENT,
  } = themeFor(input.accent) ?? GREEN;
  const { w, h } = CARD_SIZE[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador no puede dibujar la placa.");

  const display = fontFamily("--font-barlow-condensed", "sans-serif");
  const ui = fontFamily("--font-inter", "sans-serif");
  const paths =
    content.kind === "fecha" ? content.matches.flatMap((m) => [m.a.shield, m.b.shield]) : content.rows.map((r) => r.shield_url);
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const [logo, cover, , , ...shields] = await Promise.all([
    loadImage("/logo-header.png"),
    loadImage(shieldSrc(input.tournamentShield)),
    document.fonts.load(`800 60px ${display}`),
    document.fonts.load(`700 30px ${ui}`),
    ...unique.map((p) => loadImage(shieldSrc(p))),
  ]);
  const images = new Map(unique.map((p, i) => [p, shields[i]]));

  const pad = 72;
  // La historia deja libres arriba y abajo: ahí Instagram pone su interfaz.
  const topY = format === "historia" ? 250 : 72;
  const bottomY = h - (format === "historia" ? 250 : 64);

  const font = (weight: number, size: number, family: string) => (ctx.font = `${weight} ${size}px ${family}`);
  const fitText = (text: string, max: number, weight: number, size: number, family: string, min: number) => {
    let s = size;
    font(weight, s, family);
    while (s > min && ctx.measureText(text).width > max) font(weight, (s -= 1), family);
    let t = text;
    while (t.length > 1 && ctx.measureText(t).width > max) t = `${t.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
    return t;
  };
  const shield = (img: HTMLImageElement | null | undefined, name: string, cx: number, cy: number, size: number) => {
    ctx.fillStyle = SLATE;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const box = size * 0.74;
      const k = Math.min(box / img.width, box / img.height);
      ctx.drawImage(img, cx - (img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
      return;
    }
    ctx.fillStyle = DIM;
    ctx.textAlign = "center";
    font(700, size * 0.36, ui);
    ctx.fillText(name.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join(""), cx, cy);
  };

  ctx.textBaseline = "middle";
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);
  // Media luna de cancha al pie, apenas visible.
  ctx.strokeStyle = LINE;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, h, 330, Math.PI, 0);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Encabezado: torneo.
  shield(cover, input.tournament, pad + 56, topY + 56, 112);
  ctx.textAlign = "left";
  ctx.fillStyle = TEXT;
  ctx.fillText(fitText(input.tournament.toUpperCase(), w - pad * 2 - 140, 800, 54, display, 34), pad + 140, topY + 58);

  // Título de la placa.
  ctx.fillStyle = ACCENT;
  ctx.fillText(fitText(content.title.toUpperCase(), w - pad * 2, 800, 128, display, 64), pad, topY + 205);
  ctx.fillStyle = DIM;
  ctx.fillText(fitText(content.subtitle, w - pad * 2, 700, 32, ui, 22), pad, topY + 292);

  // Pie.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, bottomY - 76);
  ctx.lineTo(w - pad, bottomY - 76);
  ctx.stroke();
  ctx.fillStyle = DIM;
  font(700, 28, ui);
  ctx.fillText("Seguí el torneo en TorneAR", pad, bottomY - 26);
  if (logo) {
    const lh = 52;
    const lw = (logo.width / logo.height) * lh;
    ctx.drawImage(logo, w - pad - lw, bottomY - 26 - lh / 2, lw, lh);
  }

  const top = topY + 340;
  const area = bottomY - 76 - 24 - top;

  if (content.kind === "fecha") {
    const n = Math.max(1, content.matches.length);
    const rowH = Math.min(170, area / n);
    const start = top + (area - rowH * n) / 2;
    const size = Math.min(76, rowH * 0.74);
    const centerW = content.matches.some((m) => m.center.length > 7) ? 250 : 190;
    const nameW = w / 2 - centerW / 2 - pad - size - 18;
    content.matches.forEach((m, i) => {
      const cy = start + rowH * (i + 0.5);
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(pad, cy - rowH / 2);
        ctx.lineTo(w - pad, cy - rowH / 2);
        ctx.stroke();
      }
      shield(m.a.shield ? images.get(m.a.shield) : null, m.a.name, pad + size / 2, cy, size);
      shield(m.b.shield ? images.get(m.b.shield) : null, m.b.name, w - pad - size / 2, cy, size);
      ctx.fillStyle = TEXT;
      ctx.textAlign = "left";
      ctx.fillText(fitText(m.a.name, nameW, 700, 32, ui, 21), pad + size + 18, cy);
      ctx.textAlign = "right";
      ctx.fillText(fitText(m.b.name, nameW, 700, 32, ui, 21), w - pad - size - 18, cy);
      ctx.textAlign = "center";
      const noteSpace = m.note ? 16 : 0;
      ctx.fillText(fitText(m.center, centerW - 12, 800, Math.min(66, rowH * 0.62), display, 34), w / 2, cy - noteSpace);
      if (m.note) {
        ctx.fillStyle = FAINT;
        ctx.fillText(fitText(m.note, centerW, 700, 21, ui, 15), w / 2, cy + rowH * 0.29);
      }
    });
    return;
  }

  const headH = 52;
  const cups = content.qualify && content.plata ? { ORO: content.qualify, PLATA: content.plata } : null;
  const legendH = cups ? 56 : 0;
  const n = Math.max(1, content.rows.length);
  const rowH = Math.min(104, (area - headH - legendH) / n);
  const cols: [string, number, (r: DivisionStandingRow) => string][] = [
    ["PJ", w - pad - 250, (r) => String(r.played)],
    ["DG", w - pad - 145, (r) => (r.goal_diff > 0 ? `+${r.goal_diff}` : String(r.goal_diff))],
    ["PTS", w - pad - 40, (r) => String(r.points)],
  ];
  ctx.fillStyle = FAINT;
  font(700, 24, ui);
  ctx.textAlign = "center";
  cols.forEach(([label, x]) => ctx.fillText(label, x, top + headH / 2));
  content.rows.forEach((r, i) => {
    const y0 = top + headH + rowH * i;
    const cy = y0 + rowH / 2;
    const size = Math.min(64, rowH * 0.74);
    const q = content.qualify !== null && r.position <= content.qualify;
    ctx.beginPath();
    ctx.moveTo(pad, y0);
    ctx.lineTo(w - pad, y0);
    ctx.stroke();
    ctx.textAlign = "center";
    const cup = cupForPosition(r.position, content.qualify, content.plata);
    if (cup) {
      ctx.fillStyle = CUP_COLOR[cup];
      ctx.fillRect(pad - 14, y0 + 6, 8, rowH - 12);
    }
    ctx.fillStyle = cup ? CUP_COLOR[cup] : q ? ACCENT : FAINT;
    font(800, 44, display);
    ctx.fillText(String(r.position), pad + 24, cy);
    shield(r.shield_url ? images.get(r.shield_url) : null, r.team_name, pad + 62 + size / 2, cy, size);
    ctx.textAlign = "left";
    ctx.fillStyle = TEXT;
    const nameX = pad + 62 + size + 20;
    ctx.fillText(fitText(r.team_name, w - pad - 300 - nameX, 700, 32, ui, 22), nameX, cy);
    ctx.textAlign = "center";
    cols.forEach(([label, x, value]) => {
      ctx.fillStyle = label === "PTS" ? TEXT : DIM;
      font(800, label === "PTS" ? 52 : 40, display);
      ctx.fillText(value(r), x, cy);
    });
  });
  if (cups) {
    const y = top + headH + rowH * n + legendH / 2 + 8;
    ctx.textAlign = "left";
    font(700, 26, ui);
    let x = pad;
    for (const cup of ["ORO", "PLATA"] as const) {
      ctx.fillStyle = CUP_COLOR[cup];
      ctx.fillRect(x, y - 10, 20, 20);
      ctx.fillStyle = DIM;
      ctx.fillText(bracketLabel(cup), x + 32, y);
      x += 32 + ctx.measureText(bracketLabel(cup)).width + 44;
    }
  }
}
