// Copia la lógica de torneos de la app (../tornear) a lib/torneos/.
//
//   node scripts/sync-torneos.mjs          copia
//   node scripts/sync-torneos.mjs --check  avisa si las copias se separaron
//
// El panel del organizador existe en la app y en la web, en dos repos. Estos
// archivos no dependen del celular, así que se copian tal cual en vez de
// reescribirse. No editarlos acá: se cambian en la app y se vuelve a copiar.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
export const APP = join(WEB, "..", "tornear");

export const FILES = [
  ["lib/tournament-helpers.ts", "lib/torneos/tournament-helpers.ts"],
  ["lib/tournaments-api.ts", "lib/torneos/tournaments-api.ts"],
  ["lib/schemas/tournament.ts", "lib/torneos/schemas.ts"],
  ["lib/match-sheet.ts", "lib/torneos/match-sheet.ts"],
  ["lib/auth-error-messages.ts", "lib/torneos/auth-error-messages.ts"],
  ["lib/tournament-link.ts", "lib/torneos/tournament-link.ts"],
  ["lib/shield-presets.ts", "lib/torneos/shield-presets.ts"],
  ["types/supabase.ts", "types/tornear-app.ts"],
];

const IMPORTS = [
  ["@/lib/schemas/tournament", "@/lib/torneos/schemas"],
  ["@/lib/schemas/authSchema", "@/lib/torneos/shims"],
  ["@/lib/tournament-helpers", "@/lib/torneos/tournament-helpers"],
  ["@/lib/auth-error-messages", "@/lib/torneos/auth-error-messages"],
  ["@/lib/tournaments-api", "@/lib/torneos/tournaments-api"],
  ["@/lib/supabase", "@/lib/torneos/client"],
  ["@/lib/logger", "@/lib/torneos/shims"],
  ["@/types/supabase", "@/types/tornear-app"],
];

export function transform(source, from) {
  let out = source.replace(/\r\n/g, "\n");
  for (const [a, b] of IMPORTS) out = out.replaceAll(`'${a}'`, `'${b}'`);
  return `// COPIA de tornear/${from}. No editar acá: ver scripts/sync-torneos.mjs.\n${out}`;
}

/** Las copias que no coinciden con la app, o null si la app no está al lado (CI, Vercel). */
export function staleCopies() {
  if (!existsSync(APP)) return null;
  return FILES.filter(([from, to]) => {
    const target = join(WEB, to);
    const expected = transform(readFileSync(join(APP, from), "utf8"), from);
    return !existsSync(target) || readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== expected;
  }).map(([, to]) => to);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    const stale = staleCopies();
    if (stale === null) console.log("No está ../tornear: no se compara.");
    else if (stale.length === 0) console.log("Copias al día.");
    else {
      console.error(`Desactualizadas:\n${stale.join("\n")}\nCorré: node scripts/sync-torneos.mjs`);
      process.exitCode = 1;
    }
  } else {
    for (const [from, to] of FILES) writeFileSync(join(WEB, to), transform(readFileSync(join(APP, from), "utf8"), from));
    console.log(`${FILES.length} archivos copiados.`);
  }
}
