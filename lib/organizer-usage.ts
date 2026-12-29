import { supabase } from "@/lib/torneos/client";

/** Qué usan los organizadores del panel web. Se lee en /dashboard/journey. */
export type OrganizerEvent = "ingreso" | "resultado" | "planilla" | "placa";

/** Nunca frena ni avisa: si falla, solo se pierde ese conteo. */
export function trackOrganizer(event: OrganizerEvent, tournamentId: string) {
  void (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) return;
      if (event === "ingreso") {
        // Uno por día, torneo y navegador: recargar no cuenta como otra visita.
        const key = `organizador.ingreso.${userId}.${tournamentId}`;
        const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
        if (localStorage.getItem(key) === today) return;
        localStorage.setItem(key, today);
      }
      await supabase.from("app_logs").insert({
        level: "info",
        message: "organizador.web",
        user_id: userId,
        details: { event, tournament_id: tournamentId, platform: "web" },
      });
    } catch {
      // Sin conteo, el panel sigue igual.
    }
  })();
}
