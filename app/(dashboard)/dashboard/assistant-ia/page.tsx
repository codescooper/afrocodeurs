import { redirect } from "next/navigation";
import Link from "next/link";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { allowedScopes, MAX_ACTIVE_TOKENS } from "@/lib/api-token";
import { siteUrl } from "@/lib/seo";
import { TokenForm } from "@/features/mcp/token-form";
import { revokeApiTokenAction } from "@/features/mcp/token-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mon assistant IA" };

function formatDate(date: Date | null) {
  return date ? date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "jamais";
}

export default async function AssistantIaPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/dashboard/assistant-ia");

  const now = new Date();
  const tokenFields = { id: true, name: true, prefix: true, scopes: true, createdAt: true, lastUsedAt: true, expiresAt: true, revokedAt: true } as const;
  // Tous les jetons actifs sont listés (donc révocables) ; l'historique est limité.
  const [activeTokens, pastTokens] = await Promise.all([
    db.apiToken.findMany({
      where: { userId: session.user.id, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      // Borné par le plafond de jetons actifs (vérifié sous verrou à la création).
      take: MAX_ACTIVE_TOKENS,
      select: tokenFields,
    }),
    db.apiToken.findMany({
      where: { userId: session.user.id, OR: [{ revokedAt: { not: null } }, { expiresAt: { lte: now } }] },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: tokenFields,
    }),
  ]);
  const tokens = [...activeTokens, ...pastTokens];
  const endpoint = siteUrl("/api/mcp");

  const claudeCode = `claude mcp add --transport http afrocodeurs ${endpoint} --header "Authorization: Bearer afc_TON_JETON"`;
  const cursor = JSON.stringify(
    { mcpServers: { afrocodeurs: { url: endpoint, headers: { Authorization: "Bearer afc_TON_JETON" } } } },
    null,
    2,
  );
  const desktop = JSON.stringify(
    {
      mcpServers: {
        afrocodeurs: {
          command: "npx",
          args: ["-y", "mcp-remote", endpoint, "--header", "Authorization:${AFROCODEURS_TOKEN}"],
          env: { AFROCODEURS_TOKEN: "Bearer afc_TON_JETON" },
        },
      },
    },
    null,
    2,
  );
  // OpenCode : serveur distant sous mcp.servers ; oauth: false car l'accès se fait par jeton Bearer.
  const opencode = JSON.stringify(
    {
      $schema: "https://opencode.ai/config.json",
      mcp: {
        servers: {
          afrocodeurs: {
            type: "remote",
            url: endpoint,
            oauth: false,
            headers: { Authorization: "Bearer afc_TON_JETON" },
          },
        },
      },
    },
    null,
    2,
  );
  // VS Code (Copilot) : fichier .mcp.json, type "http" obligatoire ; le jeton vient d'une variable d'environnement.
  const vscode = JSON.stringify(
    {
      mcpServers: {
        afrocodeurs: { type: "http", url: endpoint, headers: { Authorization: "Bearer ${AFROCODEURS_TOKEN}" } },
      },
    },
    null,
    2,
  );
  // Codex CLI : le jeton est lu dans la variable nommée par bearer_token_env_var (sans le mot « Bearer »).
  const codex = `[mcp_servers.afrocodeurs]\nurl = "${endpoint}"\nbearer_token_env_var = "AFROCODEURS_TOKEN"`;
  // Gemini CLI : httpUrl = Streamable HTTP (url désigne SSE).
  const gemini = JSON.stringify(
    { mcpServers: { afrocodeurs: { httpUrl: endpoint, headers: { Authorization: "Bearer afc_TON_JETON" } } } },
    null,
    2,
  );

  return (
    <main className="mx-auto max-w-4xl space-y-8 p-6">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">AFROCODEURS · MCP</p>
        <h1 className="text-3xl font-bold">Mon assistant IA</h1>
        <p>
          Connecte Claude, Cursor, VS Code, OpenCode, Codex, Gemini CLI ou tout client compatible MCP à AfroCodeurs : ton assistant peut chercher dans
          les ressources, l’Atlas, les opportunités et les événements, et — si tu le lui permets — rédiger tes articles.
        </p>
        <p className="text-sm text-muted-foreground">
          Adresse du serveur : <code className="break-all">{endpoint}</code>
        </p>
      </header>

      <section className="space-y-4 rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Créer un jeton d’accès</h2>
        <p className="text-sm text-muted-foreground">
          Le jeton agit en ton nom, avec au plus les droits de ton compte. Garde-le secret comme un mot de passe et révoque-le
          dès qu’un appareil ne sert plus. Une ressource rédigée par ton assistant reste un brouillon privé tant que tu ne
          demandes pas sa soumission.
        </p>
        <TokenForm scopes={allowedScopes(session.user.role)} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Mes jetons</h2>
        {!tokens.length && <p>Aucun jeton pour l’instant.</p>}
        {tokens.map((t) => {
          const active = !t.revokedAt && t.expiresAt > now;
          return (
            <article key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div className="space-y-1">
                <p className="font-semibold">
                  {t.name} <code className="text-sm text-muted-foreground">{t.prefix}…</code>
                </p>
                <p className="text-sm">Droits : {t.scopes.join(", ")}</p>
                <p className="text-sm text-muted-foreground">
                  Créé le {formatDate(t.createdAt)} · dernière utilisation (à 5 min près) : {formatDate(t.lastUsedAt)} ·{" "}
                  {t.revokedAt ? `révoqué le ${formatDate(t.revokedAt)}` : active ? `expire le ${formatDate(t.expiresAt)}` : "expiré"}
                </p>
              </div>
              {active && (
                <form action={revokeApiTokenAction}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="rounded-lg border px-4 py-2 hover:bg-muted">Révoquer</button>
                </form>
              )}
            </article>
          );
        })}
      </section>

      <section className="space-y-4 rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Brancher ton assistant</h2>
        <p>Remplace <code>afc_TON_JETON</code> par le jeton copié.</p>
        <div className="space-y-2">
          <h3 className="font-semibold">Claude Code (terminal)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{claudeCode}</code></pre>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Cursor (<code>.cursor/mcp.json</code>)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{cursor}</code></pre>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">VS Code avec Copilot (<code>.mcp.json</code> à la racine du projet)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{vscode}</code></pre>
          <p className="text-sm text-muted-foreground">
            Le jeton est lu dans la variable d’environnement <code>AFROCODEURS_TOKEN</code> (valeur :{" "}
            <code>afc_TON_JETON</code>), pour ne pas l’écrire dans un fichier partagé.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Claude Desktop (<code>claude_desktop_config.json</code>, via mcp-remote)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{desktop}</code></pre>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">OpenCode (<code>opencode.jsonc</code>)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{opencode}</code></pre>
          <p className="text-sm text-muted-foreground">
            Pour ne pas écrire le jeton dans le fichier, mets <code>{"Bearer {env:AFROCODEURS_TOKEN}"}</code> et définis la
            variable d’environnement <code>AFROCODEURS_TOKEN</code>. Vérifie ensuite avec <code>opencode mcp list</code>.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Codex CLI (<code>~/.codex/config.toml</code>)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{codex}</code></pre>
          <p className="text-sm text-muted-foreground">
            Définis la variable d’environnement <code>AFROCODEURS_TOKEN</code> avec ton jeton seul (<code>afc_…</code>, sans
            « Bearer ») : Codex l’envoie lui-même dans l’en-tête <code>Authorization</code>.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Gemini CLI (<code>~/.gemini/settings.json</code>)</h3>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code>{gemini}</code></pre>
          <p className="text-sm text-muted-foreground">
            Utilise bien <code>httpUrl</code> : chez Gemini CLI, <code>url</code> désigne l’ancien transport SSE.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Essaie ensuite : « Cherche sur AfroCodeurs des ressources sur Flutter » ou « Rédige un brouillon d’article sur mon
          dernier projet ». Le guide complet est sur <Link className="underline" href="/knowledge">les ressources</Link>.
        </p>
      </section>
    </main>
  );
}
