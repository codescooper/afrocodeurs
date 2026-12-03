import { createHash, randomBytes } from "node:crypto";

import type { UserRole } from "@prisma/client";

import { db } from "@/lib/db";
import { hasRank } from "@/lib/permissions";

/**
 * Jetons d'accès personnels (serveur MCP).
 *
 * Le jeton brut n'est montré qu'une fois au membre ; la base ne garde que son
 * empreinte SHA-256 (le jeton a 256 bits d'entropie, un hachage lent est
 * inutile). Chaque jeton porte des portées qui ne dépassent jamais le rôle du
 * membre : le rôle et la vérification de l'e-mail sont relus à chaque appel.
 */

export const API_TOKEN_PREFIX = "afc_";
export const API_TOKEN_SCOPES = ["read", "write", "moderate"] as const;
export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];
export const MAX_ACTIVE_TOKENS = 10;
export const TOKEN_LIFETIMES_DAYS = [30, 90, 365] as const;

const LAST_USED_REFRESH_MS = 5 * 60 * 1000;

export type ApiActor = {
  tokenId: string;
  userId: string;
  username: string;
  role: UserRole;
  isEmailVerified: boolean;
  scopes: ApiTokenScope[];
};

export function hashApiToken(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function generateApiToken(): { raw: string; hash: string; prefix: string } {
  const raw = API_TOKEN_PREFIX + randomBytes(32).toString("base64url");
  return { raw, hash: hashApiToken(raw), prefix: raw.slice(0, 10) };
}

/** Portées qu'un rôle a le droit de demander. */
export function allowedScopes(role: UserRole): ApiTokenScope[] {
  return hasRank(role, "MODERATOR") ? ["read", "write", "moderate"] : ["read", "write"];
}

/** Garde les portées connues, autorisées pour ce rôle ; « read » est toujours inclus. */
export function sanitizeScopes(requested: readonly string[], role: UserRole): ApiTokenScope[] {
  const allowed = allowedScopes(role);
  const set = new Set<ApiTokenScope>(["read"]);
  for (const scope of requested) {
    if ((allowed as readonly string[]).includes(scope)) set.add(scope as ApiTokenScope);
  }
  return API_TOKEN_SCOPES.filter((s) => set.has(s));
}

/** Extrait le jeton d'un en-tête `Authorization: Bearer …`. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  const token = match?.[1];
  if (!token || !token.startsWith(API_TOKEN_PREFIX) || token.length > 200) return null;
  return token;
}

/**
 * Résout le membre derrière un jeton. Renvoie `null` si le jeton est inconnu,
 * révoqué ou expiré. Les portées effectives sont recoupées avec le rôle actuel :
 * un modérateur rétrogradé perd immédiatement la portée « moderate ».
 */
export async function authenticateApiToken(raw: string, now = new Date()): Promise<ApiActor | null> {
  const token = await db.apiToken.findUnique({
    where: { tokenHash: hashApiToken(raw) },
    select: {
      id: true,
      scopes: true,
      expiresAt: true,
      revokedAt: true,
      lastUsedAt: true,
      user: { select: { id: true, username: true, role: true, emailVerified: true } },
    },
  });
  if (!token || token.revokedAt || token.expiresAt <= now) return null;

  if (!token.lastUsedAt || now.getTime() - token.lastUsedAt.getTime() > LAST_USED_REFRESH_MS) {
    // Mise à jour monotone : une requête plus ancienne n'écrase jamais une date plus récente.
    await db.apiToken
      .updateMany({
        where: { id: token.id, OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: now } }] },
        data: { lastUsedAt: now },
      })
      .catch((error: unknown) => console.error("api token lastUsedAt update failed", error));
  }

  return {
    tokenId: token.id,
    userId: token.user.id,
    username: token.user.username,
    role: token.user.role,
    isEmailVerified: Boolean(token.user.emailVerified),
    scopes: sanitizeScopes(token.scopes, token.user.role),
  };
}
