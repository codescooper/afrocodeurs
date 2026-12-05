"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { LogIn, Menu, UserPlus, X } from "lucide-react";

import {
  ADMIN_NAV_ITEM,
  DASHBOARD_NAV,
  MAIN_NAV,
  MOBILE_NAV,
  isActivePath,
  type NavItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

type Section = { label: string; items: NavItem[] };

export type MobileNavProps = {
  /** Membre connecté (null pour un visiteur). */
  user?: { username: string } | null;
  /** Modérateur ou administrateur : ajoute le lien vers l'administration. */
  isStaff?: boolean;
  /** Notifications non lues, affichées dans le menu. */
  unreadCount?: number;
};

/** Sections du menu complet : rubriques du site, puis l'espace membre (en premier quand on y est). */
export function mobileMenuSections(pathname: string, { user, isStaff }: MobileNavProps): Section[] {
  const site: Section = { label: "Rubriques", items: MAIN_NAV };
  if (!user) return [site];
  // Messagerie et Nouveautés figurent déjà dans les rubriques : pas de doublon.
  const siteHrefs = new Set(MAIN_NAV.map((item) => item.href));
  const account: Section[] = DASHBOARD_NAV.map((section) => ({
    label: section.label === "Général" ? "Mon espace" : section.label,
    items: section.items.filter((item) => !siteHrefs.has(item.href)),
  }));
  if (isStaff) account.push({ label: "Modération", items: [ADMIN_NAV_ITEM] });
  const inAccount = pathname.startsWith("/dashboard") || pathname.startsWith("/admin");
  return inAccount ? [...account, site] : [site, ...account];
}

async function fetchUnreadCount(): Promise<number | null> {
  try {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (!res.ok) return null;
    const data: { unreadCount?: number } = await res.json();
    return typeof data.unreadCount === "number" ? data.unreadCount : null;
  } catch {
    return null; // Hors ligne : on garde la dernière valeur connue.
  }
}

/**
 * Navigation mobile : barre basse (4 raccourcis + « Menu ») et menu complet en
 * panneau. Le panneau (Radix Dialog) verrouille le défilement de la page,
 * garde le focus, se ferme avec Échap, le bouton Fermer, un tap à côté ou en
 * suivant un lien, et rend le focus au bouton « Menu ».
 */
export function MobileNav({ user = null, isStaff = false, unreadCount: initialUnread = 0 }: MobileNavProps) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnread);
  const signedIn = Boolean(user);

  // Nombre de notifications non lues : au chargement puis à chaque ouverture du menu.
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void fetchUnreadCount().then((count) => {
      if (alive && count !== null) setUnreadCount(count);
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  // Le menu est masqué à partir de md : on le ferme pour libérer le défilement (rotation d'écran).
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const close = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next && signedIn) {
      void fetchUnreadCount().then((count) => {
        if (count !== null) setUnreadCount(count);
      });
    }
  }
  const sections = mobileMenuSections(pathname, { user, isStaff });
  const barHasActive = MOBILE_NAV.some((item) => isActivePath(pathname, item.href));

  return (
    <nav
      aria-label="Navigation mobile"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {MOBILE_NAV.map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className="max-w-full truncate">{item.label}</span>
          </Link>
        );
      })}

      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Trigger
          className={cn(
            "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            barHasActive ? "text-muted-foreground" : "text-primary",
          )}
        >
          <Menu className="size-5 shrink-0" aria-hidden />
          <span>Menu</span>
          {unreadCount > 0 && (
            <span className="absolute top-2 right-[calc(50%-1.1rem)] size-2 rounded-full bg-primary" aria-hidden />
          )}
          <span className="sr-only"> : toutes les rubriques</span>
        </DialogPrimitive.Trigger>

        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 md:hidden" />
          <DialogPrimitive.Content
            data-mobile-menu
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-border bg-background shadow-lg outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom md:hidden"
          >
            <div className="flex items-center gap-2 border-b border-border py-1 pr-1 pl-4">
              <DialogPrimitive.Title className="flex-1 text-base font-semibold">Menu</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Toutes les rubriques d&apos;AfroCodeurs{user ? " et votre espace membre" : ""}.
              </DialogPrimitive.Description>
              <DialogPrimitive.Close className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <X className="size-5" aria-hidden />
                <span className="sr-only">Fermer le menu</span>
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              {!user && (
                <div className="grid grid-cols-2 gap-2 px-2 pb-3">
                  <DialogPrimitive.Close asChild>
                    <Link
                      href="/login"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <LogIn className="size-4" aria-hidden /> Connexion
                    </Link>
                  </DialogPrimitive.Close>
                  <DialogPrimitive.Close asChild>
                    <Link
                      href="/register"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <UserPlus className="size-4" aria-hidden /> Rejoindre
                    </Link>
                  </DialogPrimitive.Close>
                </div>
              )}

              {sections.map((section, index) => (
                <section key={section.label} aria-labelledby={`mobile-menu-section-${index}`} className="pb-3">
                  <h2
                    id={`mobile-menu-section-${index}`}
                    className="px-3 pt-1 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    {section.label}
                  </h2>
                  <ul>
                    {section.items.map((item) => {
                      const active = isActivePath(pathname, item.href);
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <DialogPrimitive.Close asChild>
                            <Link
                              href={item.href}
                              aria-current={active ? "page" : undefined}
                              className={cn(
                                "flex min-h-12 items-center gap-3 rounded-lg px-3 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
                              )}
                            >
                              <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                              <span className="flex-1">{item.label}</span>
                              {item.href === "/dashboard/notifications" && unreadCount > 0 && (
                                <span className="rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">
                                  {unreadCount}
                                </span>
                              )}
                            </Link>
                          </DialogPrimitive.Close>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </nav>
  );
}
