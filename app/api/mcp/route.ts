import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { authenticateApiToken, bearerToken } from "@/lib/api-token";
import { rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/seo";
import { createMcpServer } from "@/features/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUEST_LIMIT = { max: 120, windowMs: 60 * 1000 };
const CLIENT_LIMIT = { max: 300, windowMs: 60 * 1000 };
const MAX_BODY_BYTES = 256 * 1024;

class BodyTooLargeError extends Error {}

/** Lit le corps en s'arrêtant dès que la limite est dépassée (Content-Length n'est pas fiable). */
async function readLimitedBody(request: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

/**
 * Clé de quota du client avant authentification. L'application n'écoute que
 * derrière Traefik (port lié à 127.0.0.1) : X-Real-Ip est posé par le proxy et
 * la dernière entrée de X-Forwarded-For est celle qu'il ajoute ; les valeurs
 * fournies par le client (premières entrées) sont ignorées.
 */
function clientKey(request: Request): string {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return `mcp-client:${ip || "unknown"}`;
}

function jsonRpcError(status: number, message: string, headers?: Record<string, string>) {
  return Response.json(
    { jsonrpc: "2.0", error: { code: -32000, message }, id: null },
    { status, headers },
  );
}

/**
 * Point d'entrée MCP (transport « Streamable HTTP », sans état).
 * Authentification : `Authorization: Bearer afc_…` (jeton personnel créé dans
 * /dashboard/assistant-ia). Les navigateurs d'autres origines sont refusés
 * (protection contre le DNS rebinding) ; les clients MCP n'envoient pas d'Origin.
 */
async function handle(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(siteUrl("/")).origin) {
    return jsonRpcError(403, "Origine non autorisée.");
  }

  // Quota global par client AVANT toute requête en base (jetons invalides compris).
  const pre = rateLimit(clientKey(request), CLIENT_LIMIT.max, CLIENT_LIMIT.windowMs);
  if (!pre.ok) {
    return jsonRpcError(429, "Trop de requêtes, réessaie plus tard.", { "Retry-After": String(pre.retryAfterSec) });
  }

  const raw = bearerToken(request.headers.get("authorization"));
  const actor = raw ? await authenticateApiToken(raw) : null;
  if (!actor) {
    return jsonRpcError(401, "Jeton d'accès manquant, invalide, expiré ou révoqué.", {
      "WWW-Authenticate": 'Bearer realm="afrocodeurs", error="invalid_token"',
    });
  }

  const limit = rateLimit(`mcp:${actor.tokenId}`, REQUEST_LIMIT.max, REQUEST_LIMIT.windowMs);
  if (!limit.ok) {
    return jsonRpcError(429, "Trop de requêtes, réessaie plus tard.", { "Retry-After": String(limit.retryAfterSec) });
  }

  let body: Uint8Array;
  try {
    body = await readLimitedBody(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof BodyTooLargeError) return jsonRpcError(413, "Requête trop volumineuse.");
    throw error;
  }
  const bounded = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: body.byteLength ? (body as BodyInit) : undefined,
  });

  const server = createMcpServer(actor);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(bounded);
  } finally {
    void server.close().catch(() => undefined);
  }
}

export async function POST(request: Request) {
  return handle(request);
}

/** Mode sans état : pas de flux SSE serveur → client ni de session à fermer. */
export async function GET() {
  return jsonRpcError(405, "Méthode non autorisée : utilisez POST.", { Allow: "POST" });
}

export async function DELETE() {
  return jsonRpcError(405, "Méthode non autorisée : utilisez POST.", { Allow: "POST" });
}
