import type { ProblemStatus } from "@prisma/client";

/** Libellés FR des statuts de problème (cf. schéma Prisma `ProblemStatus`). */
export const PROBLEM_STATUS_LABELS: Record<ProblemStatus, string> = {
  PROPOSED: "Proposé",
  VALIDATED: "Validé",
  ACTIVE: "Actif",
  ARCHIVED: "Archivé",
};

/** Secteurs proposés à la saisie, pour éviter les libellés en double. */
export const PROBLEM_SECTORS = [
  "Éducation",
  "Santé",
  "Agriculture",
  "Finance",
  "Commerce",
  "Environnement",
  "Culture & médias",
  "Services & technologie",
  "Autre",
];
