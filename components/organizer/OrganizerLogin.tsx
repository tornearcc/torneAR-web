"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signInOrganizer } from "@/lib/organizer-auth-actions";
import { supabase } from "@/lib/torneos/client";

const FIELD =
  "h-11 rounded-md border border-chalk-line bg-pitch-deep px-3 text-chalk outline-none focus:border-chalk";

export function OrganizerLogin({ googleFailed }: { googleFailed: boolean }) {
  const [formError, action, pending] = useActionState(signInOrganizer, null);
  const [googleError, setGoogleError] = useState(googleFailed);
  const [redirecting, setRedirecting] = useState(false);

  const google = async () => {
    setRedirecting(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?para=organizador`,
        // Sin esto entra solo con la última cuenta, que puede no ser la del torneo.
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) {
      setGoogleError(true);
      setRedirecting(false);
    }
  };

  const message = formError ?? (googleError ? "No se pudo entrar con Google. Probá de nuevo." : null);

  return (
    <main className="w-full max-w-sm">
      <Image src="/logo-tornear.png" alt="TorneAR" width={56} height={56} className="mb-6" />
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Panel del organizador</h1>
      <p className="mt-2 text-[15px] text-chalk-dim">Entrá con la misma cuenta que usás en la app.</p>

      {message ? (
        <p role="alert" className="mt-5 rounded-md border border-card-red/40 bg-card-red/10 px-3 py-2 text-[15px]">
          {message}
        </p>
      ) : null}

      <Button
        type="button"
        onClick={() => void google()}
        disabled={redirecting}
        className="mt-6 h-11 w-full bg-chalk text-[15px] text-on-card hover:bg-chalk/90"
      >
        {redirecting ? <Loader2 className="animate-spin" aria-hidden /> : null}
        Continuar con Google
      </Button>

      <p className="chalk-rule my-6 text-sm">o con tu correo</p>

      <form action={action} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[15px] text-chalk-dim">
          Correo
          <input name="email" type="email" required autoComplete="email" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1.5 text-[15px] text-chalk-dim">
          Contraseña
          <input name="password" type="password" required autoComplete="current-password" className={FIELD} />
        </label>
        <Button type="submit" disabled={pending} className="mt-1 h-11 text-[15px]">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Ingresar
        </Button>
      </form>
    </main>
  );
}
