import { z } from "zod";

/** Thèmes communs aux problèmes, ressources, défis et offres de mentorat. Seule liste à modifier. */
export const THEMES = {
  LEARNING: "Débuter & apprendre à coder",
  WEB_MOBILE: "Développement web & mobile",
  AI: "Intelligence artificielle",
  DATA: "Données",
  DEVOPS: "Déploiement & DevOps",
  SECURITY: "Cybersécurité",
  DESIGN: "Design & UX",
  CAREER: "Carrière & entrepreneuriat",
  COMMUNITY: "Communauté & plateforme",
} as const;

export type Theme = keyof typeof THEMES;
export const THEME_KEYS = Object.keys(THEMES) as [Theme, ...Theme[]];

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && Object.hasOwn(THEMES, value);
}

export function themeLabel(value: string | null | undefined): string | null {
  return isTheme(value) ? THEMES[value] : null;
}

/** Vide = non classé ; toute autre valeur doit appartenir à la liste. */
export const themeField = z
  .union([z.literal(""), z.enum(THEME_KEYS)], { error: "Choisissez un thème de la liste" })
  .optional();
