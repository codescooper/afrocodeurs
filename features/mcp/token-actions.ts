"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { guard } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import {
  generateApiToken,
  MAX_ACTIVE_TOKENS,
  sanitizeScopes,
  TOKEN_LIFETIMES_DAYS,
} from "@/lib/api-token";

export type CreateTokenState = { error?: string; token?: string; name?: string } | undefined;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Crée un jeton d'accès personnel. Le jeton brut n'est renvoyé qu'une fois. */
export async function createApiTokenAction(
  _prev: CreateTokenState,
  formData: FormData,
): Promise<CreateTokenState> {
  const g = await guard();
  if (!g.ok) return { error: g.error };

  const limit = rateLimit(`api-token-create:${g.user.id}`, 10, 60 * 60 * 1000);
  if (!limit.ok) return { error: "Trop de jetons créés récemment. Réessaie plus tard." };

  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (name.length < 2) return { error: "Donne un nom au jeton (ex. « Claude sur mon portable »)." };

  const days = Number(formData.get("days"));
  if (!(TOKEN_LIFETIMES_DAYS as readonly number[]).includes(days)) return { error: "Durée de validité invalide." };

  const scopes = sanitizeScopes(formData.getAll("scopes").map(String), g.user.role);
  const now = new Date();

  const token = generateApiToken();
  // Verrou par membre : deux créations simultanées ne peuvent pas dépasser le plafond.
  const created = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${g.user.id} FOR UPDATE`;
    const active = await tx.apiToken.count({
      where: { userId: g.user.id, revokedAt: null, expiresAt: { gt: now } },
    });
    if (active >= MAX_ACTIVE_TOKENS) return false;
    await tx.apiToken.create({
      data: {
        userId: g.user.id,
        name,
        tokenHash: token.hash,
        prefix: token.prefix,
        scopes,
        expiresAt: new Date(now.getTime() + days * DAY_MS),
      },
    });
    return true;
  });
  if (!created) {
    return { error: `Tu as déjà ${MAX_ACTIVE_TOKENS} jetons actifs : révoque-en un avant d'en créer un autre.` };
  }

  revalidatePath("/dashboard/assistant-ia");
  return { token: token.raw, name };
}

/** Révoque un de ses jetons (effet immédiat). */
export async function revokeApiTokenAction(formData: FormData): Promise<void> {
  const g = await guard();
  if (!g.ok) return;
  const id = formData.get("id");
  if (typeof id !== "string") return;
  await db.apiToken.updateMany({
    where: { id, userId: g.user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  revalidatePath("/dashboard/assistant-ia");
}
