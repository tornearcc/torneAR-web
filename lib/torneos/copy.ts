import { toast } from "sonner";

export async function copyText(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Este navegador no dejó copiar. Seleccioná el texto y copialo a mano.");
  }
}
