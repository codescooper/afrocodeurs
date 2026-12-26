import Link from "next/link";

import { EmptyState } from "@/components/atoms/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { CHALLENGE_STATUS_LABELS } from "@/features/challenges/constants";
import { clean, stars } from "@/features/racine/engine";
import { NIVEAUX_OFFERTS } from "@/features/racine/levels";
import { getMyBests, getPublished, previewOf, type View } from "@/features/racine/service";
import { RootThumb } from "@/features/racine/thumb";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("/challenges/racine", "Racine, les défis en ligne de commande d’AfroCodeurs", "Explorez un baobab avec de vraies commandes Linux, chassez les termites, réparez les services, et créez vos propres défis pour la communauté.");

export default async function RootPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const [published, bests, mine] = await Promise.all([
    getPublished(),
    userId ? getMyBests(userId) : new Map<string, number>(),
    userId ? db.rootChallenge.findMany({ where: { authorId: userId }, orderBy: { updatedAt: "desc" }, take: 50, select: { id: true, slug: true, title: true, status: true, reviewNote: true } }) : [],
  ]);

  return <div className="mx-auto w-full max-w-6xl px-4 py-10">
    <Link href="/challenges" className="text-sm text-muted-foreground hover:underline">← Défis</Link>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Racine</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Un serveur est un arbre : ses dossiers sont des branches, sa base s’appelle la racine. Vous êtes Ananse, l’araignée des contes. Explorez, réparez et chassez les termites avec de vraies commandes Linux.</p></div>
      <Link href="/challenges/racine/atelier" className={buttonVariants({ variant: "outline" })}>Créer un défi</Link>
    </div>

    <section className="mt-10"><h2 className="text-xl font-semibold">Pour commencer</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{NIVEAUX_OFFERTS.map((item) => { const level = clean(item.level); return <Card key={item.id} slug={item.id} title={level.title} detail={level.level} story={level.story} record={item.record} best={bests.get(item.id)} view={previewOf(level)} />; })}</div>
    </section>

    <section className="mt-12"><h2 className="text-xl font-semibold">Créés par les membres</h2>
      {published.length === 0 ? <div className="mt-4"><EmptyState>Aucun défi publié pour l’instant. Le premier peut être le vôtre.</EmptyState></div>
        : <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{published.map((row) => { const level = clean(row.data); return <Card key={row.id} slug={row.slug} title={row.title} detail={`${row.level} · par ${row.author.name ?? `@${row.author.username}`} · ${row._count.games} réussite${row._count.games > 1 ? "s" : ""}`} story={level.story} record={row.record ?? 1} best={bests.get(row.id)} view={previewOf(level)} />; })}</div>}
    </section>

    {mine.length > 0 && <section className="mt-12"><h2 className="text-xl font-semibold">Mes défis</h2>
      <ul className="mt-4 flex flex-col gap-2">{mine.map((row) => <li key={row.id}><Link href={row.status === "PUBLISHED" ? `/challenges/racine/${row.slug}` : `/challenges/racine/atelier/${row.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-4 py-3 transition-colors hover:bg-muted/40"><span className="flex flex-col"><span className="font-medium">{row.title}</span>{row.status === "REJECTED" && <span className="text-sm text-muted-foreground">{row.reviewNote ?? "La modération vous le renvoie pour correction."}</span>}</span><span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{CHALLENGE_STATUS_LABELS[row.status]}</span></Link></li>)}</ul>
    </section>}
  </div>;
}

function Card({ slug, title, detail, story, record, best, view }: { slug: string; title: string; detail: string; story: string; record: number; best?: number; view: View }) {
  const rating = best === undefined ? 0 : stars(best, record);
  return <Link href={`/challenges/racine/${slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition hover:border-primary/60">
    <RootThumb view={view} />
    <span className="flex flex-1 flex-col p-5">
      <span className="text-lg font-semibold group-hover:underline">{title}</span>
      <span className="mt-1 text-sm text-muted-foreground">{detail}</span>
      <span className="mt-3 line-clamp-3">{story}</span>
      <span className="mt-auto pt-4 text-sm">{best === undefined ? `Référence : ${record} commandes` : <><strong aria-label={`${rating} étoiles sur 3`}>{"★".repeat(rating)}{"☆".repeat(3 - rating)}</strong> {best} commandes (référence : {record})</>}</span>
    </span>
  </Link>;
}
