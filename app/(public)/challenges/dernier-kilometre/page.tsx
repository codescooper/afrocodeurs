import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { NetworkGame } from "@/features/network-game/network-game";
import { DAYS, RANKED_GAMES_PER_WEEK, REWARD_PERCENT } from "@/features/network-game/rules";
import { seasonAt } from "@/features/network-game/season";
import { getMyGames, getStandings } from "@/features/network-game/service";
import { Standings } from "@/features/network-game/standings";
import { auth } from "@/lib/auth";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("/challenges/dernier-kilometre", "Dernier Kilomètre, le jeu de stratégie d’AfroCodeurs", "Reliez des villages africains à Internet en sept jours malgré les orages, les terrains surprises et un budget serré. Une nouvelle saison chaque semaine.");

export default async function NetworkGamePage() {
  const session = await auth();
  const season = seasonAt(new Date());
  const [mine, standings] = await Promise.all([
    session?.user ? getMyGames(session.user.id, season) : null,
    getStandings(season.key),
  ]);

  return <div className="mx-auto w-full max-w-6xl px-4 py-10">
    <Link href="/challenges" className="text-sm text-muted-foreground hover:underline">← Défis</Link>
    <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Dernier Kilomètre</h1>
    <p className="mt-2 max-w-2xl text-muted-foreground">Reliez les villages à Internet avant la fin de la semaine. Chaque carte est unique et se découvre en jouant.</p>
    <div className="mt-8">
      {mine ? <NetworkGame seasonMode={season.mode} {...mine} />
        : <div className="rounded-xl border border-border bg-card p-6"><p>Connectez-vous pour jouer et entrer au classement.</p><div className="mt-4 flex gap-3"><Link href="/login" className={buttonVariants()}>Se connecter</Link><Link href="/register" className={buttonVariants({ variant: "outline" })}>Créer un compte</Link></div></div>}
    </div>
    <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_360px]">
      <section><h2 className="text-xl font-semibold">Règles</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li><strong>Câble.</strong> Prolongez le réseau case par case. Le prix exact est caché tant que la case n’est pas explorée.</li>
          <li><strong>Drone.</strong> Il révèle les prix autour d’une case.</li>
          <li><strong>Orage.</strong> Chaque nuit, il frappe une partie de la bande sombre et coupe les câbles non blindés.</li>
          <li><strong>Argent.</strong> Chaque village relié au matin rapporte des crédits. Relier tôt paie toute la semaine.</li>
        </ul>
        <p className="mt-4">Le score additionne les habitants reliés pendant {DAYS} nuits. Votre adversaire, le Griot, a joué la même carte avec les mêmes informations que vous.</p>
        <p className="mt-2">Vous avez {RANKED_GAMES_PER_WEEK} parties classées par semaine et la meilleure compte. Atteindre {REWARD_PERCENT} % du score du Griot rapporte de la réputation, une fois par semaine.</p>
        <p className="mt-2">L’aide d’une IA est permise : il n’y a pas de réponse à trouver, seulement des décisions à prendre.</p>
      </section>
      <Standings rows={standings} userId={session?.user?.id} />
    </div>
  </div>;
}
