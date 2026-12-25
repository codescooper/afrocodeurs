import { THEMES } from "@/lib/themes";

/** Liste déroulante du thème commun, identique dans tous les formulaires. */
export function ThemeSelect({ defaultValue, className, required = true }: { defaultValue?: string | null; className?: string; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      Thème
      <select name="theme" required={required} defaultValue={defaultValue ?? ""} className={className}>
        <option value="">Choisir un thème</option>
        {Object.entries(THEMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}
