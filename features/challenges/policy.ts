import type { ChallengeStatus } from "@prisma/client";

type Viewer = { isAuthor: boolean; isStaff: boolean };

/** L'auteur retravaille ses brouillons et énigmes rejetées. */
export function isAuthorEditable(status: ChallengeStatus) {
  return status === "DRAFT" || status === "REJECTED";
}

/** La modération corrige une énigme soumise, programmée ou en cours, jamais une énigme terminée. */
export function mayEditChallenge(status: ChallengeStatus, viewer: Viewer) {
  if (isAuthorEditable(status)) return viewer.isAuthor;
  return viewer.isStaff && ["SUBMITTED", "TESTING", "SCHEDULED", "PUBLISHED"].includes(status);
}

export const CHALLENGE_DURATION_MS = 7 * 86_400_000;

/** Date saisie par la modération, en heure d'Abidjan (GMT) ; null si invalide ou passée. */
export function parseScheduleDate(value: unknown, now = new Date()): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00Z`);
  return Number.isNaN(date.getTime()) || date <= now ? null : date;
}
