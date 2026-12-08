import Link from "next/link";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { toggleWatchSourceAction } from "@/features/watch/actions";
import { digestSubject, watchSection } from "@/features/digest/build";
import { WatchApprovedForm, WatchReviewForm, WatchSourceForm, WatchSyncForm } from "@/features/watch/forms";
import {
  WATCH_DIGEST_LIMIT,
  WATCH_MAX_ACTIVE_SOURCES,
  WATCH_MAX_AGE_DAYS,
  nextDigestWatchItems,
  watchEnabled,
} from "@/features/watch/service";

export const metadata = { title: "Veille IA & dev" };

const PAGE_SIZE = 50;

/** Plus ancienne date de publication encore diffusable. */
function freshnessStart() {
  return new Date(Date.now() - WATCH_MAX_AGE_DAYS * 24 * 60 * 60 * 1000);
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** Veille : sources choisies par l'équipe et file d'articles à valider avant le digest. */
export default async function WatchAdminPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await auth();
  const isAdmin = can(session?.user?.role, "content:manage");
  const requested = Number.parseInt((await searchParams).page ?? "1", 10);
  const page = Number.isFinite(requested) && requested > 0 ? requested : 1;
  // Les articles trop anciens ne peuvent plus être approuvés : la file ne montre que les récents.
  const pendingWhere = { status: "PENDING" as const, publishedAt: { gte: freshnessStart() } };

  const [sources, pendingCount, pending, approved, next] = await Promise.all([
    db.watchSource.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { items: { where: { status: "PENDING" } } } } },
    }),
    db.watchItem.count({ where: pendingWhere }),
    db.watchItem.findMany({
      where: pendingWhere,
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { source: { select: { name: true } } },
    }),
    db.watchItem.findMany({
      where: { status: "APPROVED", digestedAt: null, publishedAt: { gte: freshnessStart() } },
      orderBy: [{ reviewedAt: "desc" }, { id: "asc" }],
      include: { source: { select: { name: true } } },
    }),
    nextDigestWatchItems(),
  ]);
  const preview = watchSection(next);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Veille IA & dev pour l’Afrique</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Les articles des sources ci-dessous arrivent ici chaque jour, sans rien publier. Approuvez au plus{" "}
          {WATCH_DIGEST_LIMIT} actualités par semaine, de préférence avec une phrase écrite par l’équipe (sinon
          l’extrait du média est repris) : elles ouvrent le digest du lundi, avec le lien vers l’article
          d’origine, et apparaissent sur la page publique <code>/veille</code>. Les articles de plus de{" "}
          {WATCH_MAX_AGE_DAYS} jours sont ignorés.
        </p>
        {!watchEnabled() && (
          <p role="status" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            Veille désactivée : ni collecte planifiée, ni rubrique dans le digest. Elle s’active avec la variable
            d’environnement <code>WATCH_ENABLED=true</code>, sur décision du propriétaire.
          </p>
        )}
      </div>

      {preview.html && (
        <section aria-labelledby="watch-preview" className="flex flex-col gap-3">
          <h2 id="watch-preview" className="text-lg font-semibold">
            Aperçu dans l’e-mail
          </h2>
          <p className="text-sm text-muted-foreground">
            Objet : <span className="font-medium text-foreground">{digestSubject(next)}</span>
          </p>
          {/* HTML produit par watchSection : chaque valeur y est échappée. */}
          <div
            className="rounded-lg border border-border bg-white p-4 text-sm text-neutral-900 [&_a]:text-blue-700 [&_a]:underline [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: preview.html }}
          />
        </section>
      )}

      <section aria-labelledby="watch-approved" className="flex flex-col gap-3">
        <h2 id="watch-approved" className="text-lg font-semibold">
          Prévu pour le prochain digest ({approved.length}
          {approved.length > WATCH_DIGEST_LIMIT
            ? `, les ${WATCH_DIGEST_LIMIT} plus récemment approuvées partiront, les autres au digest suivant`
            : ""}
          )
        </h2>
        {approved.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune actualité approuvée en attente d’envoi.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {approved.map((item) => (
              <li key={item.id} className="rounded-lg border border-border p-3 text-sm">
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                  {item.title}
                </a>{" "}
                <span className="text-muted-foreground">· {item.source.name}</span>
                {!item.impact && <p className="mt-1 text-muted-foreground">Sans phrase : l’extrait du média sera repris.</p>}
                <WatchApprovedForm id={item.id} title={item.title} impact={item.impact} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="watch-pending" className="flex flex-col gap-3">
        <h2 id="watch-pending" className="text-lg font-semibold">
          À valider ({pendingCount})
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">Rien en attente.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {pending.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 rounded-lg border border-border p-4">
                <div className="text-sm">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                    {item.title}
                  </a>
                  <div className="text-muted-foreground">
                    {item.source.name}
                    {item.publishedAt ? ` · ${dateFormat.format(item.publishedAt)}` : ""}
                  </div>
                  {item.excerpt && <p className="mt-1 line-clamp-3 text-muted-foreground">{item.excerpt}</p>}
                </div>
                <WatchReviewForm id={item.id} title={item.title} />
              </li>
            ))}
          </ul>
        )}
        {pendingCount > PAGE_SIZE && (
          <nav aria-label="Pages de la file" className="flex items-center gap-4 text-sm">
            {page > 1 && <Link href={page === 2 ? "/admin/veille" : `/admin/veille?page=${page - 1}`} className="underline">Page précédente</Link>}
            <span>
              Page {page} sur {Math.ceil(pendingCount / PAGE_SIZE)}
            </span>
            {page * PAGE_SIZE < pendingCount && <Link href={`/admin/veille?page=${page + 1}`} className="underline">Page suivante</Link>}
          </nav>
        )}
      </section>

      <section aria-labelledby="watch-sources" className="flex flex-col gap-3">
        <h2 id="watch-sources" className="text-lg font-semibold">
          Sources ({sources.filter((source) => source.active).length} actives sur {WATCH_MAX_ACTIVE_SOURCES} au maximum)
        </h2>
        {isAdmin && <WatchSyncForm />}
        {sources.length > 0 && (
          <ul className="flex flex-col gap-2">
            {sources.map((source) => (
              <li key={source.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {source.name}
                    {!source.active && <span className="ml-2 text-muted-foreground">(en pause)</span>}
                  </div>
                  <div className="truncate text-muted-foreground">{source.feedUrl}</div>
                  <div className="text-muted-foreground">
                    {source.lastCheckedAt ? `Lue le ${dateFormat.format(source.lastCheckedAt)}` : "Jamais lue"}
                    {` · ${source._count.items} en attente`}
                  </div>
                  {source.lastError && <div className="text-destructive">{source.lastError}</div>}
                </div>
                {isAdmin && (
                  <form action={toggleWatchSourceAction}>
                    <input type="hidden" name="id" value={source.id} />
                    <input type="hidden" name="active" value={source.active ? "false" : "true"} />
                    <Button type="submit" size="sm" variant="outline">
                      {source.active ? "Mettre en pause" : "Réactiver"}
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {isAdmin ? (
          <WatchSourceForm />
        ) : (
          <p className="text-sm text-muted-foreground">Seuls les administrateurs ajoutent ou retirent des sources.</p>
        )}
      </section>
    </div>
  );
}
