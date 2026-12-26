import Link from "next/link";

import { isTheme, THEMES } from "@/lib/themes";

const SECTIONS = [
  { key: "problems", href: "/explorer", label: "Problèmes" },
  { key: "knowledge", href: "/knowledge", label: "Ressources" },
  { key: "mentorship", href: "/mentorship", label: "Mentors" },
  { key: "challenges", href: "/challenges", label: "Défis" },
] as const;

/** Relie une fiche aux autres sections du même thème. Rien si la fiche n'est pas classée. */
export function ThemeLinks({ theme, current }: { theme: string | null; current: (typeof SECTIONS)[number]["key"] }) {
  if (!isTheme(theme)) return null;
  return (
    <nav aria-label="Sur le même thème" className="mt-8 rounded-xl border border-border bg-muted/30 p-4">
      <p className="text-sm font-semibold">Sur le même thème : {THEMES[theme]}</p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {SECTIONS.filter((section) => section.key !== current).map((section) => (
          <Link key={section.key} href={`${section.href}?theme=${theme}`} className="font-medium underline">{section.label}</Link>
        ))}
      </div>
    </nav>
  );
}
