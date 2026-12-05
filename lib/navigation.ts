import {
  Home,
  Compass,
  GraduationCap,
  Users,
  Map,
  Briefcase,
  MessageSquare,
  MessagesSquare,
  Megaphone,
  Rocket,
  Orbit,
  BrainCircuit,
  CalendarDays,
  BarChart3,
  LayoutDashboard,
  FileText,
  Bell,
  Bookmark,
  User,
  Settings,
  Shield,
  History,
  Bot,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

/** Navigation principale (cf. PRD UX/UI §3). 5 éléments max sur mobile. */
export const MAIN_NAV: NavItem[] = [
  { label: "Nouveautés des membres", href: "/members-feed", icon: Users },
  { label: "Mentorat", href: "/mentorship", icon: GraduationCap },
  { label: "Explorer", href: "/explorer", icon: Compass },
  { label: "Ressources", href: "/knowledge", icon: GraduationCap },
  { label: "Communauté", href: "/communities", icon: Users },
  { label: "Projets open source", href: "/projects", icon: Rocket },
  { label: "Constellation", href: "/constellation", icon: Orbit },
  { label: "Forum", href: "/forum", icon: MessageSquare },
  { label: "Messages", href: "/messages", icon: MessagesSquare },
  { label: "Nouveautés & roadmap", href: "/updates", icon: Megaphone },
  { label: "Défis", href: "/challenges", icon: BrainCircuit },
  { label: "Événements", href: "/events", icon: CalendarDays },
  { label: "Observatoire", href: "/compensation", icon: BarChart3 },
  { label: "Atlas", href: "/atlas", icon: Map },
  { label: "Opportunités", href: "/opportunities", icon: Briefcase },
];

/** Barre mobile basse : 5 éléments maximum (cf. PRD UX/UI §3, §20). */
export const MOBILE_NAV: NavItem[] = [
  { label: "Accueil", href: "/", icon: Home },
  { label: "Explorer", href: "/explorer", icon: Compass },
  { label: "Ressources", href: "/knowledge", icon: GraduationCap },
  { label: "Communauté", href: "/communities", icon: Users },
];

/** Navigation de l'espace connecté (sidebar desktop et menu mobile). */
export const DASHBOARD_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Général",
    items: [
      { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
      { label: "Mes contributions", href: "/dashboard/contributions", icon: FileText },
      { label: "Mes réalisations", href: "/dashboard/constellation", icon: Users },
      { label: "Mes solutions Atlas", href: "/dashboard/atlas", icon: FileText },
      { label: "Historique", href: "/dashboard/activity", icon: History },
      { label: "Mes communautés", href: "/dashboard/communities", icon: Users },
      { label: "Mon mentorat", href: "/dashboard/mentorship", icon: Users },
      { label: "Messagerie", href: "/messages", icon: MessagesSquare },
      { label: "Nouveautés", href: "/updates", icon: Megaphone },
      { label: "Mes favoris", href: "/dashboard/saved", icon: Bookmark },
      { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
    ],
  },
  {
    label: "Compte",
    items: [
      { label: "Profil", href: "/dashboard/profile", icon: User },
      { label: "Mon assistant IA", href: "/dashboard/assistant-ia", icon: Bot },
      { label: "Paramètres", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

export const ADMIN_NAV_ITEM: NavItem = { label: "Administration", href: "/admin", icon: Shield };

/** Un lien est actif sur sa page et ses sous-pages ("/" et "/dashboard" seulement sur eux-mêmes). */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/" || href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
