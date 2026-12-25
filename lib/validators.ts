import { z } from "zod";

import { themeField } from "@/lib/themes";

/** Schémas Zod partagés (validation côté serveur — cf. SDD §15). */

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Au moins 3 caractères")
  .max(30, "30 caractères maximum")
  .regex(/^[a-z0-9_]+$/, "Lettres minuscules, chiffres et _ uniquement");

export const signUpSchema = z.object({
  email: z.string().email("Email invalide"),
  username: usernameSchema,
  password: z.string().min(8, "Au moins 8 caractères"),
  name: z.string().min(1).max(80).optional(),
});

export const signInSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(8, "Au moins 8 caractères"),
});

export const profileSchema = z.object({
  bio: z.string().max(500).optional(),
  country: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  languages: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  githubUrl: z.string().url().optional().or(z.literal("")),
  linkedinUrl: z.string().url().optional().or(z.literal("")),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  portfolioUrl: z.string().url().optional().or(z.literal("")),
});

export const communitySchema = z.object({
  name: z
    .string()
    .min(3, "Au moins 3 caractères")
    .max(80, "80 caractères maximum"),
  description: z.string().max(500).optional(),
  type: z.enum(["SKILL", "GEO", "UNIVERSITY", "SECTOR", "PROJECT"]),
  country: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
});

export const problemSchema = z.object({
  title: z
    .string()
    .min(5, "Au moins 5 caractères")
    .max(140, "140 caractères maximum"),
  summary: z.string().max(280).optional(),
  description: z
    .string()
    .min(20, "Décrivez le problème (20 caractères minimum)"),
  sector: z.string().min(2, "Indiquez un secteur").max(80),
  theme: themeField,
  countries: z.array(z.string()).default([]),
  impactLevel: z.coerce.number().int().min(1).max(5).default(1),
  difficultyLevel: z.coerce.number().int().min(1).max(5).default(1),
});

export const knowledgeSchema = z.object({
  title: z
    .string()
    .min(5, "Au moins 5 caractères")
    .max(160, "160 caractères maximum"),
  summary: z.string().max(300).optional(),
  content: z.string().min(20, "La présentation doit faire au moins 20 caractères"),
  type: z.enum([
    "ARTICLE",
    "TUTORIAL",
    "GUIDE",
    "COURSE",
    "TIP",
    "VIDEO",
    "TOOL",
    "LINK",
    "CASE_STUDY",
    "DOCUMENTATION",
    "DOSSIER",
    "TRANSLATION",
  ]),
  language: z.string().min(2).max(10).default("fr"),
  level: z.string().max(40).optional(),
  theme: themeField,
  externalUrl: z
    .union([
      z.literal(""),
      z
        .string()
        .url("Lien invalide")
        .refine((value) => /^https?:\/\//i.test(value), "Le lien doit commencer par http:// ou https://"),
    ])
    .optional(),
  coverImageUrl: z.union([z.literal(""), z.string().url("Image invalide").max(500)]).optional(),
  provider: z.string().max(120).optional(),
  durationMinutes: z.coerce.number().int().min(1).max(100_000).optional(),
  isFree: z.boolean().default(true),
});

export const challengeSchema = z.object({
  title: z.string().min(5, "Au moins 5 caractères").max(140),
  story: z.string().max(1000).optional(),
  instructions: z.string().min(20, "Expliquez l’énigme en 20 caractères minimum"),
  difficulty: z.enum(["INITIATE", "EXPLORER", "HACKER", "MASTER", "LEGENDARY"]),
  theme: themeField,
  answer: z.string().min(1, "Indiquez la réponse attendue").max(200),
  solutionExplanation: z.string().min(20, "Expliquez la solution en 20 caractères minimum"),
  hint1: z.string().max(500).optional(),
  hint2: z.string().max(500).optional(),
  hint3: z.string().max(500).optional(),
});

/** En modification, une réponse vide conserve la réponse enregistrée. */
export const challengeUpdateSchema = challengeSchema.extend({ answer: z.string().max(200).optional() });

export const challengeAnswerSchema = z.object({
  answer: z.string().min(1, "Entrez une réponse").max(200),
});

export const solutionSchema = z.object({
  name: z
    .string()
    .min(2, "Au moins 2 caractères")
    .max(120, "120 caractères maximum"),
  description: z
    .string()
    .min(20, "Décrivez la solution (20 caractères minimum)"),
  type: z.enum(["SOFTWARE", "API", "STARTUP", "ORGANIZATION", "SERVICE"]),
  country: z.string().max(80).optional(),
  websiteUrl: z.string().url("URL invalide").optional().or(z.literal("")),
  documentationUrl: z.string().url("URL invalide").optional().or(z.literal("")),
  license: z.string().max(80).optional(),
});

export const projectSchema = z.object({
  name: z
    .string()
    .min(5, "Au moins 5 caractères")
    .max(120, "120 caractères maximum"),
  description: z
    .string()
    .min(20, "Décrivez le projet (20 caractères minimum)"),
  githubRepo: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/, "Format attendu : org/depot"),
  websiteUrl: z.string().url("URL invalide").optional().or(z.literal("")),
  status: z
    .enum([
      "IDEA",
      "VALIDATING",
      "BUILDING",
      "PROTOTYPE",
      "DEPLOYED",
      "MAINTAINED",
      "ARCHIVED",
    ])
    .default("IDEA"),
  problemId: z.string().optional().or(z.literal("")),
  solutionId: z.string().optional().or(z.literal("")),
  communityId: z.string().optional().or(z.literal("")),
});

export const dependencySchema = z
  .object({
    taskId: z.string().min(1),
    dependsOnId: z.string().min(1),
  })
  .refine((d) => d.taskId !== d.dependsOnId, {
    message: "Une tâche ne peut pas dépendre d'elle-même.",
    path: ["dependsOnId"],
  });

export const questionSchema = z.object({
  title: z
    .string()
    .min(8, "Au moins 8 caractères")
    .max(160, "160 caractères maximum"),
  body: z.string().min(20, "Détaillez votre question (20 caractères minimum)"),
});

export const answerSchema = z.object({
  body: z
    .string()
    .min(10, "Votre réponse est trop courte (10 caractères minimum)"),
});

export const commentSchema = z.object({
  body: z
    .string()
    .min(2, "Commentaire trop court")
    .max(1000, "1000 caractères maximum"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type CommunityInput = z.infer<typeof communitySchema>;
export type ProblemInput = z.infer<typeof problemSchema>;
export type KnowledgeInput = z.infer<typeof knowledgeSchema>;
export type SolutionInput = z.infer<typeof solutionSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type DependencyInput = z.infer<typeof dependencySchema>;
export const reportSchema = z.object({
  reason: z.enum([
    "SPAM",
    "HARASSMENT",
    "PLAGIARISM",
    "MISINFORMATION",
    "OFF_TOPIC",
    "INAPPROPRIATE",
    "OTHER",
  ]),
  details: z.string().max(500).optional(),
});

export const accountSchema = z.object({
  name: z.string().min(1, "Le nom ne peut pas être vide").max(80),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "Au moins 8 caractères"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Email invalide"),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "Au moins 8 caractères"),
});

export type QuestionInput = z.infer<typeof questionSchema>;
export type AnswerInput = z.infer<typeof answerSchema>;
export type CommentInput = z.infer<typeof commentSchema>;
export type ReportInput = z.infer<typeof reportSchema>;
export type AccountInput = z.infer<typeof accountSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
