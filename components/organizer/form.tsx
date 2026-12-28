import { FIELD } from "@/components/organizer/field";
import { cn } from "@/lib/utils";

export const TEXTAREA = cn(FIELD, "h-auto min-h-24 resize-y py-2 leading-relaxed");

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block text-sm text-chalk-dim", className)}>
      {label}
      <span className="mt-1.5 block">{children}</span>
      {hint ? <span className="mt-1.5 block text-chalk-faint">{hint}</span> : null}
    </label>
  );
}

export function Check({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 py-2">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0 accent-go" />
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint ? <span className="block text-sm text-chalk-dim">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Choice({ name, options, value, onChange }: { name: string; options: readonly { value: string; label: string; hint: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="divide-y divide-chalk-line border-y border-chalk-line">
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-3 px-1 py-2.5 hover:bg-slate">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 size-4 shrink-0 accent-go" />
          <span>
            <span className="block text-[15px] font-medium">{o.label}</span>
            <span className="block text-sm text-chalk-dim">{o.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/** Número opcional: vacío es «sin límite». */
export function OptionalNumber({ value, max, placeholder, onChange }: { value: number | null; max: number; placeholder: string; onChange: (v: number | null) => void }) {
  return (
    <input
      inputMode="numeric"
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => {
        const n = Number(e.target.value.replace(/\D/g, ""));
        onChange(n > 0 ? Math.min(n, max) : null);
      }}
      className={FIELD}
    />
  );
}
