import { paginatedPath, publicMetadata } from "@/lib/seo";
import Link from "next/link";
import { BrainCircuit, CalendarDays, Trophy } from "lucide-react";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isTheme, themeLabel } from "@/lib/themes";
import { FilterPills } from "@/components/molecules/filter-pills";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/atoms/empty-state";
import { HubTemplate } from "@/components/templates/hub-template";
import { CHALLENGE_DIFFICULTY_LABELS } from "@/features/challenges/constants";
import { MODES } from "@/features/network-game/rules";
import { seasonAt } from "@/features/network-game/season";
import { getStandings } from "@/features/network-game/service";
import { Standings } from "@/features/network-game/standings";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  return publicMetadata(paginatedPath("/challenges", page), "Défis de la communauté AfroCodeurs", "Dernier Kilomètre : reliez des villages africains à Internet dans un jeu de stratégie, avec une nouvelle saison et un nouveau classement chaque semaine.");
}

export default async function ChallengesPage({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  const { theme: requestedTheme } = await searchParams;
  const theme = isTheme(requestedTheme) ? requestedTheme : undefined;
  const session = await auth();
  const now = new Date();
  const season = seasonAt(now);
  const [challenges, themeCounts, leaders, standings] = await Promise.all([
    db.challenge.findMany({
      where: { status: { in: ["PUBLISHED", "CLOSED", "ARCHIVED"] }, ...(theme ? { theme } : {}) },
      orderBy: [{ status: "asc" }, { publishedAt: "desc" }],
      include: { author: { select: { username: true, name: true } }, _count: { select: { solves: true } } },
    }),
    db.challenge.groupBy({ by: ["theme"], where: { status: { in: ["PUBLISHED", "CLOSED", "ARCHIVED"] }, theme: { not: null } }, _count: { theme: true }, orderBy: { theme: "asc" } }),
    db.challengeSolve.groupBy({ by: ["userId"], _sum: { score: true }, _count: { _all: true }, orderBy: { _sum: { score: "desc" } }, take: 10 }),
    getStandings(season.key),
  ]);
  const users = await db.user.findMany({ where: { id: { in: leaders.map((leader) => leader.userId) } }, select: { id: true, username: true, name: true } });
  const userMap = new Map(users.map((user) => [user.id, user]));
  const active = challenges.filter((challenge) => challenge.status === "PUBLISHED" && (!challenge.closeAt || challenge.closeAt > now));
  const archives = challenges.filter((challenge) => !active.some((item) => item.id === challenge.id));

  return <HubTemplate
    title="AfroCodeurs Défis"
    description="Un jeu de stratégie avec une saison par semaine, et des défis en ligne de commande créés par les membres."
    rail={<aside className="flex flex-col gap-6"><Standings rows={standings} userId={session?.user?.id} />{leaders.length > 0 && <section className="rounded-xl border border-border p-5"><h2 className="flex items-center gap-2 font-semibold"><Trophy className="size-5 text-primary" /> Classement des énigmes</h2><ol className="mt-4 space-y-3">{leaders.map((leader, index) => { const user = userMap.get(leader.userId); return <li key={leader.userId} className="flex items-center justify-between text-sm"><span><strong className="mr-2 text-primary">#{index + 1}</strong>{user?.name ?? `@${user?.username ?? "membre"}`}</span><span className="font-semibold">{leader._sum.score ?? 0} pts</span></li>; })}</ol></section>}</aside>}
  >
    <section className="rounded-xl border-2 border-primary bg-card p-6">
      <h2 className="text-2xl font-bold tracking-tight">Dernier Kilomètre</h2>
      <p className="mt-2 max-w-xl">Reliez les villages à Internet en sept jours, malgré les orages, les terrains surprises et un budget serré.</p>
      <p className="mt-2 text-sm text-muted-foreground">Cette semaine : {MODES[season.mode].name}. {MODES[season.mode].rule}</p>
      <Link href="/challenges/dernier-kilometre" className={buttonVariants({ className: "mt-5" })}>Jouer</Link>
    </section>
    <section className="mt-5 rounded-xl border-2 border-border bg-card p-6">
      <h2 className="text-2xl font-bold tracking-tight">Racine</h2>
      <p className="mt-2 max-w-xl">Explorez un baobab avec de vraies commandes Linux, chassez les termites et réparez les services. Puis créez votre propre défi pour les autres membres.</p>
      <div className="mt-5 flex flex-wrap gap-3"><Link href="/challenges/racine" className={buttonVariants()}>Jouer</Link><Link href="/challenges/racine/atelier" className={buttonVariants({ variant: "outline" })}>Créer un défi</Link></div>
    </section>
    <div className="mt-6 lg:hidden"><Standings rows={standings} userId={session?.user?.id} /></div>
    {(themeCounts.length > 0 || theme) && <div className="mt-10"><FilterPills baseHref="/challenges" paramName="theme" active={theme} options={themeCounts.flatMap((item) => isTheme(item.theme) ? [{ label: themeLabel(item.theme)!, value: item.theme, count: item._count.theme }] : [])} /></div>}
    {theme && challenges.length === 0 && <div className="mt-6"><EmptyState>Aucune énigme sur ce thème.</EmptyState></div>}
    {active.length > 0 && <section className="mt-10"><h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarDays className="size-5 text-primary" /> Énigmes en cours</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{active.map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} active />)}</div></section>}
    {archives.length > 0 && <section className="mt-10"><h2 className="text-xl font-semibold">Énigmes passées</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{archives.map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} />)}</div></section>}
  </HubTemplate>;
}

function ChallengeCard({ challenge, active = false }: { challenge: { slug: string; title: string; story: string | null; difficulty: keyof typeof CHALLENGE_DIFFICULTY_LABELS; basePoints: number; author: { username: string; name: string | null }; _count: { solves: number } }; active?: boolean }) {
  return <Link href={`/challenges/${challenge.slug}`} className="group flex flex-col rounded-xl border border-border bg-background p-5 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><BrainCircuit className="size-4" />{CHALLENGE_DIFFICULTY_LABELS[challenge.difficulty]}</span><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">{challenge.basePoints} pts</span></div><h3 className="mt-3 text-lg font-semibold group-hover:underline">{challenge.title}</h3>{challenge.story && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{challenge.story}</p>}<p className="mt-4 text-xs text-muted-foreground">{active ? "Ouverte" : "Terminée"} · {challenge._count.solves} résolution(s) · par {challenge.author.name ?? `@${challenge.author.username}`}</p></Link>;
}
