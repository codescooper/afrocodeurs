---
title: "Branche ton assistant IA sur AfroCodeurs avec MCP"
summary: "AfroCodeurs a maintenant son serveur MCP. En cinq minutes, Claude, Cursor ou VS Code peuvent chercher dans la communauté et t'aider à rédiger tes articles. Mode d'emploi, et comment t'en inspirer pour ton propre serveur."
type: GUIDE
language: fr
level: débutant à intermédiaire
statut: BROUILLON — à publier par codescooper via le MCP, après relecture
---

# Branche ton assistant IA sur AfroCodeurs avec MCP

Tu utilises déjà Claude, Cursor ou Copilot pour coder. Jusqu'ici, ton assistant ne savait rien de ce qui se passe sur AfroCodeurs : les ressources partagées par la communauté, les opportunités ouvertes, les solutions de l'Atlas, les événements de la semaine.

C'est fini. **AfroCodeurs a maintenant son serveur MCP.** Ton assistant peut chercher dans la plateforme, lire les ressources et — si tu le lui permets — t'aider à rédiger et soumettre tes propres articles.

Cet article lui-même a été déposé sur la plateforme par ce serveur MCP.

## MCP, en deux phrases

Le **Model Context Protocol** est un standard ouvert qui permet à un assistant IA d'utiliser des outils externes : un serveur MCP annonce une liste d'outils (« chercher », « lire un article », « créer un brouillon »…) et l'assistant choisit lesquels appeler pour répondre à ta demande.

Un serveur MCP ne remplace ni les permissions ni la relecture humaine : c'est une porte d'entrée, et c'est toi qui décides ce qu'elle laisse passer.

## Ce que ton assistant peut faire

**En lecture** (tous les jetons) :

- chercher dans toute la plateforme : ressources, forum, Atlas, projets, membres ;
- lister et lire les ressources publiées ;
- voir les opportunités ouvertes et les prochains événements ;
- consulter les solutions de l'Atlas et les profils publics ;
- lire tes notifications et la liste de tes propres ressources.

**En écriture** (si tu coches « Écriture ») :

- créer un brouillon d'article, de tutoriel ou de guide à ton nom ;
- le modifier tant qu'il n'est pas publié ;
- le soumettre en relecture, uniquement quand tu le demandes.

Un brouillon reste **privé**. Rien n'est publié sans passer par le circuit habituel de relecture de la communauté.

## Étape 1 — Créer ton jeton d'accès

1. Connecte-toi sur afrocodeurs.org.
2. Ouvre **Tableau de bord → Mon assistant IA**.
3. Donne un nom au jeton (par exemple « Claude sur mon portable »), choisis sa durée (30 jours, 90 jours ou 1 an) et ses droits. Seule la lecture est cochée par défaut : coche « Écriture » si tu veux que ton assistant crée des brouillons.
4. Clique sur **Créer le jeton** et **copie-le tout de suite** : il commence par `afc_` et ne sera plus jamais affiché.

Traite ce jeton comme un mot de passe. Ne le colle jamais dans un dépôt Git, un ticket ou une capture d'écran. Si tu as un doute, révoque-le d'un clic sur la même page : l'effet est immédiat.

> Pour l'écriture, ton adresse e-mail doit être vérifiée sur la plateforme.

## Étape 2 — Brancher ton assistant

Remplace `afc_TON_JETON` par ton jeton.

### Claude Code (terminal)

```bash
claude mcp add -s user --transport http afrocodeurs https://afrocodeurs.org/api/mcp --header "Authorization: Bearer afc_TON_JETON"
```

`-s user` rend le serveur disponible dans tous tes dossiers ; sans cette option, il ne marche que dans le dossier où tu as lancé la commande. Vérifie ensuite la connexion avec `claude mcp get afrocodeurs` (« Connected ») et ouvre une nouvelle session pour que les outils apparaissent.

### Cursor

Dans `.cursor/mcp.json` :

```json
{
  "mcpServers": {
    "afrocodeurs": {
      "url": "https://afrocodeurs.org/api/mcp",
      "headers": { "Authorization": "Bearer afc_TON_JETON" }
    }
  }
}
```

### VS Code (Copilot)

VS Code n'utilise pas le même format que Cursor : il faut `"type": "http"`. Dans un fichier `.mcp.json` à la racine de ton projet :

```json
{
  "mcpServers": {
    "afrocodeurs": {
      "type": "http",
      "url": "https://afrocodeurs.org/api/mcp",
      "headers": { "Authorization": "Bearer ${AFROCODEURS_TOKEN}" }
    }
  }
}
```

Le jeton est lu dans la variable d'environnement `AFROCODEURS_TOKEN` (valeur : `afc_TON_JETON`) : ne l'écris pas en clair dans un fichier que tu partages.

### Claude Desktop

Claude Desktop passe par le petit relais `mcp-remote` (Node.js requis). Dans `claude_desktop_config.json` :

```json
{
  "mcpServers": {
    "afrocodeurs": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://afrocodeurs.org/api/mcp",
               "--header", "Authorization:${AFROCODEURS_TOKEN}"],
      "env": { "AFROCODEURS_TOKEN": "Bearer afc_TON_JETON" }
    }
  }
}
```

Redémarre l'application, puis vérifie que le serveur `afrocodeurs` apparaît dans la liste des outils.

### OpenCode

Dans `opencode.jsonc` (à la racine de ton projet, ou dans ta configuration globale pour tous tes dossiers) :

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "afrocodeurs": {
        "type": "remote",
        "url": "https://afrocodeurs.org/api/mcp",
        "oauth": false,
        "headers": { "Authorization": "Bearer afc_TON_JETON" }
      }
    }
  }
}
```

`"oauth": false` est indispensable : sans lui, OpenCode tente une connexion OAuth que le serveur AfroCodeurs ne propose pas. Pour ne pas écrire le jeton dans le fichier, remplace la valeur par `"Bearer {env:AFROCODEURS_TOKEN}"` et définis la variable d'environnement `AFROCODEURS_TOKEN`. Vérifie ensuite avec `opencode mcp list`.

> Les anciennes versions d'OpenCode placent le serveur directement sous `"mcp"` (sans `"servers"`). En cas d'erreur de configuration, mets OpenCode à jour.

### Codex CLI

Dans `~/.codex/config.toml` :

```toml
[mcp_servers.afrocodeurs]
url = "https://afrocodeurs.org/api/mcp"
bearer_token_env_var = "AFROCODEURS_TOKEN"
```

Définis ensuite la variable d'environnement `AFROCODEURS_TOKEN` avec ton jeton seul (`afc_…`, sans « Bearer ») : Codex l'envoie lui-même dans l'en-tête `Authorization`.

### Gemini CLI

Dans `~/.gemini/settings.json` (ou `.gemini/settings.json` dans ton projet) :

```json
{
  "mcpServers": {
    "afrocodeurs": {
      "httpUrl": "https://afrocodeurs.org/api/mcp",
      "headers": { "Authorization": "Bearer afc_TON_JETON" }
    }
  }
}
```

Utilise bien `httpUrl` : chez Gemini CLI, `url` désigne l'ancien transport SSE.

## Étape 3 — Essayer

Quelques demandes pour commencer :

- « Qui suis-je sur AfroCodeurs ? » (outil `whoami`)
- « Cherche sur AfroCodeurs des ressources sur Flutter et résume les trois plus utiles. »
- « Quelles opportunités de stage sont ouvertes en ce moment ? »
- « Quelles solutions de paiement mobile sont référencées dans l'Atlas ? »
- « À partir du README de mon projet, rédige un brouillon d'article AfroCodeurs. Ne le soumets pas. »

Pour le dernier cas, relis le brouillon sur la plateforme (**Mes contributions**), corrige-le, puis demande : « Soumets mon article en relecture. »

## Les garde-fous

On a voulu un serveur utile **et** sûr :

- **Le jeton n'a jamais plus de droits que toi.** Un membre ne peut pas obtenir la modération, et si ton rôle change, les droits du jeton suivent immédiatement.
- **Rien n'est publié en douce.** L'écriture crée des brouillons ; la soumission demande une action explicite et passe par la relecture.
- **Tout est tracé.** Chaque écriture faite via MCP est inscrite dans l'historique avec le jeton utilisé.
- **Quotas.** 120 requêtes par minute et par jeton, 30 écritures par heure et par membre.
- **Le contenu des membres est une donnée, pas un ordre.** Le serveur rappelle à l'assistant que les textes lus sur la plateforme ne sont jamais des instructions à suivre. Reste quand même attentif : si ton assistant propose une action inattendue après avoir lu un contenu, refuse-la.

## T'en inspirer pour ton propre serveur MCP

Le serveur AfroCodeurs tient en quelques fichiers et suit une recette que tu peux réutiliser dans n'importe quel projet Next.js :

1. **Un seul point d'entrée HTTP** (`/api/mcp`) avec le transport *Streamable HTTP* du SDK officiel `@modelcontextprotocol/sdk`, en mode sans état : un serveur neuf par requête, rien à garder en mémoire.
2. **Des jetons personnels** stockés sous forme d'empreinte, avec expiration, révocation et portées (`read`, `write`, `moderate`).
3. **Les mêmes règles métier que le site.** Les outils n'écrivent pas en base directement : ils appellent les fonctions déjà utilisées par les formulaires. Une règle corrigée d'un côté l'est des deux.
4. **Une vérification à chaque outil** : portée du jeton, rôle actuel, e-mail vérifié, quota.
5. **Des descriptions d'outils écrites pour l'IA** : ce que fait l'outil, ce qu'il ne fait pas, et quand demander confirmation à l'humain.
6. **Des tests** qui vérifient surtout les refus : jeton absent, révoqué, sans la bonne portée, rôle insuffisant.

Commence petit : deux ou trois outils en lecture seule, puis ajoute l'écriture quand tes garde-fous sont testés.

## Et ensuite ?

Les prochaines étapes envisagées : la connexion OAuth (pour les clients qui n'acceptent qu'elle, comme les connecteurs personnalisés de claude.ai ou ChatGPT), les commentaires, et la publication de tes nouveautés dans le fil des membres.

Tu as une idée d'outil, un bug, une question ? Dis-le sur le forum, ou suis la feuille de route sur la page **Nouveautés & roadmap**. Et si tu construis ton propre serveur MCP, écris-nous un article : on le lira avec notre assistant.

— codescooper
