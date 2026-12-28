// La app importa el archivo ya armado de pdf-lib (Metro resuelve mal la otra
// entrada) y `lib/torneos/match-sheet.ts` es una copia suya.
declare module "pdf-lib/dist/pdf-lib.min.js" {
  export * from "pdf-lib";
}
