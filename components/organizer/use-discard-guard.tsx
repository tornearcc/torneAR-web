"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/**
 * Pregunta antes de cerrar una ventana con cambios sin guardar: la cruz, Escape,
 * un toque afuera o «Cancelar». Cerrar la pestaña lo pregunta el navegador.
 */
export function useDiscardGuard(dirty: boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return {
    requestClose: () => (dirty ? setAsking(true) : onClose()),
    discardDialog: (
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿Cerrar sin guardar?"
        message="Se pierde lo que cargaste en esta ventana."
        confirmLabel="Cerrar sin guardar"
        cancelLabel="Seguir acá"
        tone="danger"
        onConfirm={() => {
          setAsking(false);
          onClose();
        }}
      />
    ),
  };
}
