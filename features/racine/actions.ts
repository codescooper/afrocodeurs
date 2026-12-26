"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { recordAudit } from "@/features/audit/log";
import { notify } from "@/features/notifications/notify";
import { award } from "@/features/reputation/award";
import { db } from "@/lib/db";
import { guard } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { uniqueSlug } from "@/lib/utils";
import { clean, create, hint, MAX, prove, run } from "./engine";
import { NIVEAUX_OFFERTS } from "./levels";
import { asJson, fingerprint, getPlayable, levelProblems, mayPlay, secureInt, toDto, type GameDto, type Problem, type State } from "./service";

type Line = { k: string; text: string };
export type Proof = { ok: boolean; wins: number; tries: number; record: number };
export type RootResponse = { game?: GameDto; resumed?: boolean; out?: Line[]; events?: { t: string }[]; proof?: Proof; error?: string };
export type SaveResponse = { id?: string; slug?: string; problems?: Problem[]; proven?: boolean; record?: number | null; error?: string };

const MAX_UNPUBLISHED = 20;
const RESERVED = new Set([...NIVEAUX_OFFERTS.map((item) => item.id), "atelier"]);
const id = z.string().min(1).max(50);
const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
const SLOW = "Doucement ! Patientez quelques secondes.";
const MOVED = "La partie a avancé ailleurs : voici son état actuel.";

/** Ouvre la partie en cours, ou en commence une nouvelle si `fresh` ou si le défi a changé. */
export async function startRootGameAction(input: unknown): Promise<RootResponse> {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = z.object({ slug: z.string().min(1).max(120), fresh: z.boolean() }).safeParse(input);
  if (!parsed.success) return { error: "Demande invalide." };
  const userId = g.user.id;
  if (!rateLimit(`racine-start:${userId}`, 20, 60_000).ok) return { error: SLOW };
  const target = await getPlayable(parsed.data.slug, g.user);
  if (!target) return { error: "Ce défi n’est pas disponible." };
  const print = fingerprint(target.level);
  const where = { userId_levelKey_test: { userId, levelKey: target.key, test: false } };
  const row = await db.rootGame.findUnique({ where });
  if (row && !parsed.data.fresh && !row.finishedAt && row.print === print) return { game: toDto(row), resumed: true };
  // Le défi a changé : l'ancien record ne se compare plus.
  if (row && row.print !== print) await db.rootGame.updateMany({ where: { id: row.id }, data: { best: null } });
  return open(where, { userId, levelKey: target.key, test: false, challengeId: target.challengeId }, print, create(target.level, secureInt));
}

async function open(where: Prisma.RootGameWhereUniqueInput, key: { userId: string; levelKey: string; test: boolean; challengeId: string | null }, print: string, state: State): Promise<RootResponse> {
  const fresh = { print, state: asJson(state), finishedAt: null };
  try {
    // La version continue d'augmenter : une commande destinée à l'ancienne partie reste refusée.
    return { game: toDto(await db.rootGame.upsert({ where, create: { ...key, ...fresh }, update: { ...fresh, version: { increment: 1 } } })) };
  } catch (error) {
    if (isDuplicate(error)) return { error: "Cette partie vient d’être ouverte ailleurs. Réessayez." };
    throw error;
  }
}

const moveSchema = z.object({
  id, version: z.number().int().min(0),
  move: z.discriminatedUnion("type", [
    z.object({ type: z.literal("line"), line: z.string().max(MAX.cmd) }),
    z.object({ type: z.literal("hint") }),
  ]),
});

export async function playRootAction(input: unknown): Promise<RootResponse> {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { error: `Commande refusée : ${MAX.cmd} caractères au plus.` };
  const { version, move } = parsed.data, userId = g.user.id, mine = { id: parsed.data.id, userId };
  if (!rateLimit(`racine:${userId}`, 90, 60_000).ok) return { error: SLOW };

  const row = await db.rootGame.findFirst({ where: mine, include: { challenge: { select: { slug: true, status: true, authorId: true, data: true } } } });
  if (!row) return { error: "Partie introuvable." };
  if (row.challenge && !mayPlay(row.challenge, g.user)) return { error: "Ce défi n’est plus disponible." };
  if (row.version !== version) return { game: toDto(row), error: MOVED };

  const before = row.state as unknown as State;
  const result = move.type === "hint" ? hint(before) : run(before, move.line);
  const state = result.state as State;
  // Faute de frappe ou commande inconnue : rien n'a changé, rien à enregistrer.
  if (state === before) return { game: toDto(row), out: result.out, events: result.events };

  const won = state.status === "won", over = state.status !== "play", now = new Date();
  const firstWin = won && !row.solvedAt && !row.test;
  const best = won && !row.test ? Math.min(row.best ?? state.used, state.used) : row.best;
  const { count } = await db.rootGame.updateMany({
    where: { ...mine, version },
    data: { state: asJson(state), version: { increment: 1 }, best, finishedAt: over ? now : null, ...(firstWin ? { solvedAt: now } : {}) },
  });
  if (count === 0) {
    const latest = await db.rootGame.findFirst({ where: mine });
    return { game: latest ? toDto(latest) : undefined, error: MOVED };
  }
  const response: RootResponse = { game: toDto({ id: row.id, version: version + 1, best, state: state as unknown as Prisma.JsonValue }), out: result.out, events: result.events };

  if (won && row.test && row.challenge) {
    const level = clean(row.challenge.data);
    const proof = prove(level, state.sol, secureInt) as Proof;
    response.proof = { ...proof, record: state.used };
    // Rattaché à la version jouée : modifier le défi entre-temps annule la preuve.
    if (proof.ok && fingerprint(level) === row.print) await db.rootChallenge.updateMany({ where: { id: row.levelKey, authorId: userId }, data: { proof: row.print, record: state.used } });
  }
  if (won && !row.test) {
    if (firstWin && row.challenge?.status === "PUBLISHED" && row.challenge.authorId !== userId) await award(userId, "CHALLENGE_SOLVED", { id: `racine:${row.levelKey}` });
    revalidatePath("/challenges/racine");
    if (row.challenge) revalidatePath(`/challenges/racine/${row.challenge.slug}`);
  }
  return response;
}

// ───────── Atelier ─────────
const EDITABLE = { status: { in: ["DRAFT", "REJECTED"] as ("DRAFT" | "REJECTED")[] } };

export async function saveRootChallengeAction(input: unknown): Promise<SaveResponse> {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = z.object({ id: id.optional(), level: z.unknown() }).safeParse(input);
  if (!parsed.success) return { error: "Défi invalide." };
  const authorId = g.user.id;
  if (!rateLimit(`racine-save:${authorId}`, 40, 60_000).ok) return { error: SLOW };
  const level = clean(parsed.data.level);
  if (JSON.stringify(level).length > MAX.source) return { error: "Le défi est trop long : raccourcissez vos fichiers." };
  const title = level.title || "Défi sans titre", issues = levelProblems(level), print = fingerprint(level);
  const data = { title, level: level.level, data: asJson(level) };

  if (parsed.data.id) {
    const current = await db.rootChallenge.findFirst({ where: { id: parsed.data.id, authorId, ...EDITABLE }, select: { slug: true, proof: true, record: true } });
    if (!current) return { error: "Ce défi ne peut plus être modifié. Rechargez la page." };
    const { count } = await db.rootChallenge.updateMany({ where: { id: parsed.data.id, authorId, ...EDITABLE }, data });
    if (count === 0) return { error: "Ce défi vient de changer de statut. Rechargez la page." };
    revalidatePath("/challenges/racine");
    return { id: parsed.data.id, slug: current.slug, problems: issues, proven: current.proof === print, record: current.record };
  }
  if (await db.rootChallenge.count({ where: { authorId, status: { not: "PUBLISHED" } } }) >= MAX_UNPUBLISHED) return { error: `Vous avez déjà ${MAX_UNPUBLISHED} défis non publiés. Supprimez-en un avant d’en créer un autre.` };
  const slug = await uniqueSlug(title.slice(0, 60), "defi", async (value) => RESERVED.has(value) || (await db.rootChallenge.count({ where: { slug: value } })) > 0);
  try {
    const row = await db.rootChallenge.create({ data: { ...data, slug, authorId } });
    revalidatePath("/challenges/racine");
    return { id: row.id, slug, problems: issues, proven: false, record: null };
  } catch (error) {
    if (isDuplicate(error)) return { error: "Un défi du même nom vient d’être créé. Réessayez." };
    throw error;
  }
}

/** L'auteur joue sa version enregistrée ; gagner ouvre la proposition à la modération. */
export async function testRootChallengeAction(input: unknown): Promise<RootResponse> {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Demande invalide." };
  const userId = g.user.id;
  if (!rateLimit(`racine-start:${userId}`, 20, 60_000).ok) return { error: SLOW };
  const row = await db.rootChallenge.findFirst({ where: { id: parsed.data.id, authorId: userId, ...EDITABLE } });
  if (!row) return { error: "Défi introuvable." };
  const level = clean(row.data), issues = levelProblems(level);
  if (issues.length > 0) return { error: issues[0].msg };
  const key = { userId, levelKey: row.id, test: true };
  return open({ userId_levelKey_test: key }, { ...key, challengeId: row.id }, fingerprint(level), create(level, secureInt));
}

export async function submitRootChallengeAction(input: unknown): Promise<{ error?: string }> {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Demande invalide." };
  const mine = { id: parsed.data.id, authorId: g.user.id, ...EDITABLE };
  const row = await db.rootChallenge.findFirst({ where: mine });
  if (!row) return { error: "Défi introuvable." };
  const level = clean(row.data);
  if (levelProblems(level).length > 0) return { error: "Il reste des points à corriger." };
  if (!row.proof || row.proof !== fingerprint(level)) return { error: "Gagnez d’abord la dernière version de votre défi." };
  // `updatedAt` : un enregistrement simultané annulerait la preuve que l'on vient de vérifier.
  const { count } = await db.rootChallenge.updateMany({ where: { ...mine, updatedAt: row.updatedAt }, data: { status: "SUBMITTED", reviewNote: null } });
  if (count === 0) return { error: "Le défi vient de changer. Réessayez." };
  revalidatePath("/admin");
  revalidatePath("/challenges/racine");
  return {};
}

/** Reprend un défi proposé pour le modifier. */
export async function withdrawRootChallengeAction(formData: FormData) {
  const g = await guard({ permission: "challenge:create", verified: true });
  const target = formData.get("id");
  if (!g.ok || typeof target !== "string") return;
  await db.rootChallenge.updateMany({ where: { id: target, authorId: g.user.id, status: "SUBMITTED" }, data: { status: "DRAFT" } });
  revalidatePath("/admin");
  revalidatePath("/challenges/racine");
  revalidatePath(`/challenges/racine/atelier/${target}`);
}

export async function deleteRootChallengeAction(input: unknown): Promise<{ error?: string }> {
  const g = await guard({ permission: "challenge:create", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Demande invalide." };
  const { count } = await db.rootChallenge.deleteMany({ where: { id: parsed.data.id, authorId: g.user.id, ...EDITABLE } });
  if (count === 0) return { error: "Seul un brouillon peut être supprimé." };
  revalidatePath("/challenges/racine");
  return {};
}

export async function moderateRootChallengeAction(formData: FormData) {
  const g = await guard({ permission: "challenge:moderate" });
  if (!g.ok) return;
  const target = formData.get("id"), decision = formData.get("decision"), rawNote = formData.get("note");
  if (typeof target !== "string") return;
  const row = await db.rootChallenge.findUnique({ where: { id: target }, select: { slug: true, title: true, authorId: true, status: true, publishedAt: true, proof: true } });
  if (!row) return;
  const note = typeof rawNote === "string" ? rawNote.trim().slice(0, 500) : "";
  const next = decision === "publish" && row.status === "SUBMITTED" ? "PUBLISHED" as const
    : decision === "reject" && row.status === "SUBMITTED" ? "REJECTED" as const
    : decision === "unpublish" && row.status === "PUBLISHED" ? "REJECTED" as const : null;
  if (!next) return;
  const { count } = await db.rootChallenge.updateMany({
    where: { id: target, status: row.status },
    data: { status: next, reviewNote: next === "REJECTED" ? note || null : null, ...(next === "PUBLISHED" ? { publishedAt: row.publishedAt ?? new Date() } : {}) },
  });
  if (count === 0) return;
  // Records obtenus sur une version précédente : ils ne comptent plus.
  if (next === "PUBLISHED" && row.proof) await db.rootGame.updateMany({ where: { challengeId: target, print: { not: row.proof } }, data: { best: null } });
  await recordAudit({ actorId: g.user.id, action: "UPDATE", entityType: "CHALLENGE", entityId: target, before: { status: row.status }, after: { status: next }, metadata: { game: "racine", title: row.title } });
  // Première publication seulement : retirer puis republier ne rapporte rien de plus.
  if (next === "PUBLISHED" && !row.publishedAt) await award(row.authorId, "CHALLENGE_CREATED", { id: `racine:${target}` });
  await notify({
    userId: row.authorId, actorId: g.user.id, type: "CHALLENGE_REVIEWED",
    title: next === "PUBLISHED" ? "Votre défi est publié" : "Votre défi est à revoir",
    body: next === "PUBLISHED" ? `« ${row.title} » est ouvert à tous les membres.` : `« ${row.title} » : ${note || "la modération vous le renvoie pour correction."}`,
    link: next === "PUBLISHED" ? `/challenges/racine/${row.slug}` : `/challenges/racine/atelier/${target}`,
  });
  revalidatePath("/admin");
  revalidatePath("/challenges/racine");
  revalidatePath(`/challenges/racine/${row.slug}`);
}
