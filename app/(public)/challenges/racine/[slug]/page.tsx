import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { buttonVariants } from "@/components/ui/button";
import { RootLauncher } from "@/features/racine/launcher";
import { RootReviewForm } from "@/features/racine/review-form";
import { getLevelStandings, getMyBests, getPlayable } from "@/features/racine/service";
import { auth } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { publicMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  const session = await auth();
  return { user: session?.user, target: await getPlayable(slug, session?.user) };
});

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const { target } = await load(slug);
  if (!target) return { title: "Défi introuvable" };
  return { ...publicMetadata(`/challenges/racine/${slug}`, `${target.level.title}, un défi Racine`, target.level.story.slice(0, 160)), ...(target.published ? {} : { robots: { index: false } }) };
}

export default async function RootLevelPage({ params }: Props) {
  const { slug } = await params;
  const { user, target } = await load(slug);
  if (!target) notFound();
  const { level, record, challengeId, authorId } = target;
  const [standings, bests] = await Promise.all([
    challengeId && authorId && target.published ? getLevelStandings(challengeId, authorId) : [],
    user ? getMyBests(user.id) : null,
  ]);

  return <div className="mx-auto w-full max-w-7xl px-4 py-8">
    <Link href="/challenges/racine" className="text-sm text-muted-foreground hover:underline">← Racine</Link>
    <h1 className="mt-3 text-3xl font-bold tracking-tight">{level.title}</h1>
    <p className="mt-1 text-muted-foreground">{level.level} · référence : {record} commandes{!target.published && " · non publié"}</p>
    <p className="mt-4 max-w-2xl whitespace-pre-line">{level.story}</p>
    <div className="mt-6">
      {user ? <RootLauncher slug={slug} record={record} best={bests?.get(target.key) ?? null} />
        : <div className="rounded-xl border border-border bg-card p-6"><p>Connectez-vous pour jouer. Votre partie est enregistrée à chaque commande.</p><div className="mt-4 flex gap-3"><Link href="/login" className={buttonVariants()}>Se connecter</Link><Link href="/register" className={buttonVariants({ variant: "outline" })}>Créer un compte</Link></div></div>}
    </div>
    {user && challengeId && target.published && can(user.role, "challenge:moderate") && <details className="mt-6 text-sm"><summary className="cursor-pointer text-muted-foreground">Modération</summary><div className="mt-3"><RootReviewForm id={challengeId} decision="unpublish" label="Retirer ce défi" /></div></details>}
    <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_360px]">
      <section><h2 className="text-xl font-semibold">Règles</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li><strong>Sève.</strong> Chaque commande en coûte 1. L’aide et les fautes de frappe sont gratuites.</li>
          <li><strong>Tuyaux.</strong> Une ligne avec des « | » compte pour une seule commande.</li>
          <li><strong>Termites.</strong> Ils rongent la sève à chaque commande, jusqu’à ce que vous les arrêtiez.</li>
          <li><strong>Secrets.</strong> Mots de passe et noms changent à chaque partie.</li>
        </ul>
        <p className="mt-4">{challengeId ? "Votre première réussite rapporte de la réputation, sauf sur vos propres défis." : "Ce défi d’initiation ne rapporte pas de réputation."} Vous pouvez rejouer autant que vous voulez pour améliorer votre record.</p>
      </section>
      {standings.length > 0 && <section className="rounded-xl border border-border p-5"><h2 className="font-semibold">Les plus économes</h2><ol className="mt-4 space-y-3">{standings.map((row, index) => <li key={row.userId} className="flex items-center justify-between gap-3 text-sm"><span className={row.userId === user?.id ? "font-bold" : undefined}><strong className="mr-2">{index + 1}.</strong>{row.name}</span><span className="font-semibold">{row.best} commandes</span></li>)}</ol></section>}
    </div>
  </div>;
}
