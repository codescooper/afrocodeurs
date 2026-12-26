"use server";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ChallengeStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { guard, invalidMessage } from "@/lib/guard";
import { hasRank } from "@/lib/permissions";
import { challengeAnswerSchema, challengeUpdateSchema } from "@/lib/validators";
import { award } from "@/features/reputation/award";
import { recordAudit } from "@/features/audit/log";
import { CHALLENGE_BASE_POINTS, HINT_PENALTIES, challengeScore } from "./constants";
import { CHALLENGE_DURATION_MS, isAuthorEditable, mayEditChallenge, parseScheduleDate } from "./policy";

export type ChallengeState = { error?: string; success?: string } | undefined;

function normalizeAnswer(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("fr").replace(/\s+/g, " ");
}

function hashAnswer(answer: string, salt: string) {
  return createHash("sha256").update(`${salt}:${normalizeAnswer(answer)}`).digest("hex");
}

function hintRows(data: { hint1?: string; hint2?: string; hint3?: string }) {
  return [data.hint1, data.hint2, data.hint3].flatMap((value, index) => {
    const content = value?.trim();
    return content ? [{ content, position: index + 1, penalty: HINT_PENALTIES[index] }] : [];
  });
}

/** Modifie une énigme : l'auteur avant validation, la modération jusqu'à la clôture. */
export async function updateChallengeAction(_: ChallengeState, formData: FormData): Promise<ChallengeState> {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return { error: g.error };
  const id = formData.get("id");
  if (typeof id !== "string") return { error: "Défi introuvable." };
  const current = await db.challenge.findUnique({
    where: { id },
    select: { slug: true, title: true, status: true, authorId: true, difficulty: true },
  });
  if (!current || !mayEditChallenge(current.status, { isAuthor: current.authorId === g.user.id, isStaff: hasRank(g.user.role, "MODERATOR") })) {
    return { error: "Cette énigme ne peut pas être modifiée." };
  }
  const parsed = challengeUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: invalidMessage(parsed.error) };
  const data = parsed.data;
  if (current.status === "PUBLISHED" && data.difficulty !== current.difficulty) {
    return { error: "La difficulté ne change plus une fois l’énigme publiée." };
  }

  const answer = data.answer?.trim() ? data.answer : undefined;
  const salt = randomBytes(16).toString("hex");
  const status = isAuthorEditable(current.status)
    ? formData.get("intent") === "submit" ? "SUBMITTED" as const : "DRAFT" as const
    : current.status;
  const hints = hintRows(data);

  const saved = await db.$transaction(async (tx) => {
    // Conditionné au statut lu : une décision de modération simultanée n'est pas écrasée.
    const { count } = await tx.challenge.updateMany({
      where: { id, status: current.status },
      data: {
        title: data.title,
        story: data.story?.trim() || null,
        instructions: data.instructions,
        difficulty: data.difficulty,
        theme: data.theme || null,
        basePoints: CHALLENGE_BASE_POINTS[data.difficulty],
        ...(answer ? { answerHash: hashAnswer(answer, salt), answerSalt: salt } : {}),
        solutionExplanation: data.solutionExplanation,
        status,
      },
    });
    if (count === 0) return false;
    // Upsert par position : un indice corrigé reste débloqué pour ceux qui l'ont déjà payé.
    await tx.challengeHint.deleteMany({ where: { challengeId: id, position: { notIn: hints.map((hint) => hint.position) } } });
    for (const hint of hints) {
      await tx.challengeHint.upsert({
        where: { challengeId_position: { challengeId: id, position: hint.position } },
        create: { ...hint, challengeId: id },
        update: { content: hint.content },
      });
    }
    // La réponse n'est jamais écrite dans l'historique, seulement le fait qu'elle a changé.
    await recordAudit({ actorId: g.user.id, action: "UPDATE", entityType: "CHALLENGE", entityId: id, before: { title: current.title, status: current.status }, after: { title: data.title, status, answerChanged: Boolean(answer) } }, tx);
    return true;
  });
  if (!saved) return { error: "L’énigme vient de changer de statut. Rechargez la page." };
  revalidatePath("/admin");
  revalidatePath("/challenges");
  revalidatePath("/dashboard/contributions");
  revalidatePath(`/challenges/${current.slug}`);
  redirect(`/challenges/${current.slug}`);
}

export async function submitChallengeAnswer(_: ChallengeState, formData: FormData): Promise<ChallengeState> {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return { error: g.error };
  const id = formData.get("id");
  if (typeof id !== "string") return { error: "Défi introuvable." };
  const parsed = challengeAnswerSchema.safeParse({ answer: formData.get("answer") });
  if (!parsed.success) return { error: invalidMessage(parsed.error) };

  const challenge = await db.challenge.findUnique({ where: { id }, include: { hintUnlocks: { where: { userId: g.user.id }, select: { hint: { select: { penalty: true } } } } } });
  if (!challenge || challenge.status !== "PUBLISHED") return { error: "Ce défi n’est pas ouvert." };
  if (challenge.closeAt && challenge.closeAt <= new Date()) return { error: "La période de résolution est terminée." };
  if (await db.challengeSolve.findUnique({ where: { challengeId_userId: { challengeId: id, userId: g.user.id } } })) return { success: "Déjà résolue !" };
  const attempts = await db.challengeAttempt.count({ where: { challengeId: id, userId: g.user.id } });
  if (attempts >= challenge.maxAttempts) return { error: "Nombre maximal de tentatives atteint." };
  const recent = await db.challengeAttempt.count({ where: { challengeId: id, userId: g.user.id, createdAt: { gte: new Date(Date.now() - 60_000) } } });
  if (recent >= 5) return { error: "Trop de tentatives. Patientez une minute." };

  const candidate = Buffer.from(hashAnswer(parsed.data.answer, challenge.answerSalt), "hex");
  const expected = Buffer.from(challenge.answerHash, "hex");
  const correct = candidate.length === expected.length && timingSafeEqual(candidate, expected);
  await db.challengeAttempt.create({ data: { challengeId: id, userId: g.user.id, correct } });
  if (!correct) {
    revalidatePath(`/challenges/${challenge.slug}`);
    return { error: `Ce n’est pas encore ça. Il vous reste ${challenge.maxAttempts - attempts - 1} tentative(s).` };
  }

  const penalties = challenge.hintUnlocks.reduce((sum, unlock) => sum + unlock.hint.penalty, 0);
  const score = challengeScore(challenge.basePoints, attempts + 1, penalties);
  await db.challengeSolve.create({ data: { challengeId: id, userId: g.user.id, score, attemptsUsed: attempts + 1, hintsUsed: challenge.hintUnlocks.length } });
  await award(g.user.id, "CHALLENGE_SOLVED", { type: "CHALLENGE", id });
  revalidatePath(`/challenges/${challenge.slug}`);
  revalidatePath("/challenges");
  return { success: `Bravo ! Énigme résolue : +${score} points.` };
}

export async function unlockHintAction(formData: FormData) {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return;
  const hintId = formData.get("hintId");
  const slug = formData.get("slug");
  if (typeof hintId !== "string" || typeof slug !== "string") return;
  const hint = await db.challengeHint.findUnique({ where: { id: hintId }, select: { challengeId: true, challenge: { select: { status: true } } } });
  if (!hint || hint.challenge.status !== "PUBLISHED") return;
  await db.challengeHintUnlock.upsert({ where: { hintId_userId: { hintId, userId: g.user.id } }, create: { hintId, challengeId: hint.challengeId, userId: g.user.id }, update: {} });
  revalidatePath(`/challenges/${slug}`);
}

/** Soumet un brouillon appartenant au membre courant à la modération. */
export async function submitDraftChallengeAction(formData: FormData) {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return;
  const id = formData.get("id");
  if (typeof id !== "string") return;
  const challenge = await db.challenge.findFirst({
    where: { id, authorId: g.user.id, status: { in: ["DRAFT", "REJECTED"] } },
    select: { slug: true },
  });
  if (!challenge) return;
  await db.challenge.update({ where: { id }, data: { status: "SUBMITTED" } });
  revalidatePath("/dashboard/contributions");
  revalidatePath(`/challenges/${challenge.slug}`);
}

export async function moderateChallengeAction(formData: FormData) {
  const g = await guard({ permission: "challenge:moderate" });
  if (!g.ok) return;
  const id = formData.get("id");
  const decision = formData.get("decision");
  if (typeof id !== "string") return;
  const challenge = await db.challenge.findUnique({ where: { id }, select: { slug: true, authorId: true } });
  if (!challenge) return;
  const now = new Date();
  // Une décision ne porte que sur une énigme encore en modération ou programmée.
  const open = { id, status: { in: ["SUBMITTED", "TESTING", "SCHEDULED"] as ChallengeStatus[] } };
  if (decision === "publish") {
    const { count } = await db.challenge.updateMany({
      where: open,
      data: { status: "PUBLISHED", publishAt: now, publishedAt: now, closeAt: new Date(now.getTime() + CHALLENGE_DURATION_MS) },
    });
    if (count === 1) await award(challenge.authorId, "CHALLENGE_CREATED", { type: "CHALLENGE", id });
  } else if (decision === "schedule") {
    const publishAt = parseScheduleDate(formData.get("publishAt"), now);
    if (!publishAt) redirect("/admin?defi=date-invalide");
    await db.challenge.updateMany({
      where: open,
      data: { status: "SCHEDULED", publishAt, closeAt: new Date(publishAt.getTime() + CHALLENGE_DURATION_MS) },
    });
  } else if (decision === "testing" || decision === "reject") {
    await db.challenge.updateMany({ where: open, data: { status: decision === "testing" ? "TESTING" : "REJECTED", publishAt: null, closeAt: null } });
  }
  revalidatePath("/admin");
  revalidatePath("/challenges");
  revalidatePath(`/challenges/${challenge.slug}`);
}
