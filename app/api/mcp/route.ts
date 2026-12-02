import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { authenticateApiToken, bearerToken } from "@/lib/api-token";
import { rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/seo";
import { createMcpServer } from "@/features/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUEST_LIMIT = { max: 120, windowMs: 60 * 1000 };
const MAX_BODY_BYTES = 256 * 1024;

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

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return jsonRpcError(413, "Requête trop volumineuse.");

  const server = createMcpServer(actor);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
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
