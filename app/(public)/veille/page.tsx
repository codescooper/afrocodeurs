import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Newspaper } from "lucide-react";

import { db } from "@/lib/db";
import { excerptFallback, watchEnabled } from "@/features/watch/service";

export const metadata: Metadata = {
  title: "Veille IA & dev",
  description: "Les actualités IA et dev qui comptent pour les développeurs africains, choisies et commentées par l'équipe AfroCodeurs.",
};

/** Nombre d'actualités affichées sur la page publique. */
const PUBLIC_LIMIT = 60;

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** Archive publique de la veille : uniquement les actualités approuvées par l'équipe. */
export default async function WatchPage() {
  if (!watchEnabled()) notFound();

  const items = await db.watchItem.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ reviewedAt: "desc" }, { id: "asc" }],
    take: PUBLIC_LIMIT,
    select: {
      id: true,
      title: true,
      url: true,
      impact: true,
      excerpt: true,
      publishedAt: true,
      source: { select: { name: true } },
    },
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <header>
        <div className="flex items-center gap-2 text-primary">
          <Newspaper className="size-5" aria-hidden />
          <span className="text-xs font-semibold uppercase tracking-[.2em]">Choisie par l’équipe</span>
        </div>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">Veille IA & dev</h1>
        <p className="mt-3 text-muted-foreground">
          Les actualités qui comptent pour les développeurs africains, lues et sélectionnées par l’équipe
          AfroCodeurs. Chaque lien mène à l’article d’origine. Les plus récentes partent aussi dans le digest
          hebdomadaire.
        </p>
      </header>

      {items.length === 0 ? (
        <p className="mt-10 text-muted-foreground">Aucune actualité pour l’instant. Revenez lundi.</p>
      ) : (
        <ul className="mt-10 flex flex-col gap-6">
          {items.map((item) => {
            const note = item.impact || excerptFallback(item.excerpt);
            return (
              <li key={item.id} className="border-b border-border pb-6 last:border-0">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-lg font-semibold underline-offset-4 hover:underline"
                >
                  {item.title}
                </a>
                <div className="mt-1 text-sm text-muted-foreground">
                  {item.source.name}
                  {item.publishedAt ? ` · ${dateFormat.format(item.publishedAt)}` : ""}
                </div>
                {note && <p className="mt-2">{note}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
