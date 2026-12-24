# Serveur MCP AfroCodeurs

Permet à chaque membre de brancher son assistant IA (Claude Code, Claude Desktop, Cursor, VS Code, OpenCode, Codex CLI, Gemini CLI…) sur la plateforme.

## Architecture

| Élément | Fichier |
|---|---|
| Point d'entrée Streamable HTTP, sans état | `app/api/mcp/route.ts` |
| Outils MCP et contrôles d'accès | `features/mcp/server.ts` |
| Jetons d'accès personnels | `lib/api-token.ts`, table `ApiToken` (migration `20261202120000_api_tokens`) |
| Page « Mon assistant IA » | `app/(dashboard)/dashboard/assistant-ia/page.tsx`, `features/mcp/token-*.ts(x)` |
| Règles métier partagées site + MCP | `features/knowledge/service.ts` |

- Adresse : `https://afrocodeurs.org/api/mcp`, méthode POST uniquement (GET/DELETE → 405), réponses JSON.
- Authentification : `Authorization: Bearer afc_…`. Le jeton (256 bits) n'est affiché qu'une fois ; seule son empreinte SHA-256 est stockée.
- Un jeton expire (30, 90 ou 365 jours), se révoque immédiatement et 10 jetons actifs au plus par membre.
- Portées : `read` (toujours), `write`, `moderate` (modérateurs et admins seulement). Le rôle et la vérification e-mail sont relus à chaque appel : un membre rétrogradé perd la portée `moderate` sans révocation.
- Requêtes navigateur d'une autre origine refusées (DNS rebinding). Quotas en mémoire : 120 requêtes/min par jeton, 30 écritures/h par membre. Corps limité à 256 Ko.
- Chaque écriture passe par `recordAudit` avec `metadata: { via: "mcp", tokenId }`.

## Outils

| Outil | Portée | Effet |
|---|---|---|
| `whoami` | read | Membre, rôle, portées |
| `search` | read | Recherche globale (ressources, forum, Atlas, projets, membres…) |
| `list_articles`, `get_article` | read | Ressources publiées ; `get_article` lit aussi mes ressources non publiées |
| `list_my_articles` | read | Mes ressources, tous statuts |
| `list_opportunities`, `list_events`, `list_solutions`, `get_member` | read | Données publiques |
| `list_my_notifications` | read | Mes notifications |
| `create_article` | write + e-mail vérifié | Brouillon (`submit=false`) ou soumission en relecture |
| `update_my_article` | write + e-mail vérifié | Modifie une de mes ressources non publiée |
| `set_article_cover` | write + e-mail vérifié (+ moderate pour la ressource d'un autre) | Ajoute, remplace ou retire la couverture, même publiée |
| `list_submitted_articles`, `moderate_article` | moderate + rôle MODERATOR | File de relecture, publier/refuser |
| `site_overview` | moderate + rôle ADMIN | Vue d'ensemble en lecture seule : membres, ressources par statut, files de modération avec ancienneté, activité 7 j, agenda, newsletter, jetons actifs, dernières actions du journal (`features/admin/overview.ts`) |

Une ressource soumise est publiée par un modérateur ou, à défaut, par le cron `knowledge-auto-publish` après le délai de relecture : c'est le même circuit que le formulaire du site.

## Limites connues (v1)

- Pas d'OAuth : les clients qui n'acceptent qu'OAuth (connecteurs personnalisés de claude.ai, ChatGPT) ne peuvent pas encore se connecter. Claude Desktop passe par `mcp-remote`.
- Quotas en mémoire : valables tant que l'application tourne sur une seule instance (cas du VPS).
- Les écritures exigent un e-mail vérifié ; tant que le domaine d'envoi Resend n'est pas vérifié, les nouveaux membres restent en lecture seule.

## Recette après déploiement

1. Appliquer la migration `20261202120000_api_tokens`.
2. Créer un jeton depuis `/dashboard/assistant-ia`.
3. `claude mcp add --transport http afrocodeurs https://afrocodeurs.org/api/mcp --header "Authorization: Bearer afc_…"` puis demander `whoami` et une recherche.
4. Vérifier qu'un appel sans jeton renvoie 401 et qu'un jeton révoqué est refusé.

## Images de couverture

`create_article`, `update_my_article` et `set_article_cover` acceptent `coverImageUrl`, uniquement pour une image déjà téléversée sur la plateforme (`/uploads/AAAA/MM/<uuid>.<jpg|png|webp|gif>` sur le site ou le stockage objet configuré, vérifié par `lib/cover.ts`). Une image hébergée ailleurs est refusée : pas de pistage des lecteurs ni d'image remplacée après relecture. Le téléversement se fait depuis le site (formulaire de ressource ou page de la ressource) ; le MCP n'envoie pas de fichiers.

## Vue d'ensemble administrateur

`site_overview` répond à « fais-moi le point sur le site » en un appel. Il ne renvoie que des compteurs, des titres publics et des pseudonymes : pas d'e-mail, pas le texte des signalements, pas le contenu avant/après du journal d'audit, puisque la réponse passe par le fournisseur de l'assistant. Chaque file est limitée aux dix éléments les plus anciens. L'appel n'est pas inscrit dans le journal d'audit (lecture seule, comme les autres outils de lecture) et ne consomme pas le quota d'écriture.
