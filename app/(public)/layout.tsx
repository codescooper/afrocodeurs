import { SiteHeader } from "@/components/layout/site-header";
import { SiteSidebar } from "@/components/layout/site-sidebar";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { auth } from "@/lib/auth";
import { hasRank } from "@/lib/permissions";

// Pages publiques alimentées par la base : rendu dynamique (pas de prerender au
// build, où la base managée n'est pas joignable). Cascade sur toutes les pages.
export const dynamic = "force-dynamic";

/** Layout public : sidebar verticale (desktop) + en-tête compact mobile + navigation basse mobile. */
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Base indisponible : la navigation s'affiche comme pour un visiteur plutôt que d'échouer.
  const session = await auth().catch(() => null);
  const user = session?.user ?? null;

  return (
    <div className="flex min-h-dvh">
      <SiteSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader />
        {/* marge basse = barre mobile + zone de sécurité iPhone ; laisse la place à la barre mobile basse */}
        <main className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
        <SiteFooter />
      </div>
      <MobileNav
        user={user ? { username: user.username } : null}
        isStaff={user ? hasRank(user.role, "MODERATOR") : false}
      />
    </div>
  );
}
