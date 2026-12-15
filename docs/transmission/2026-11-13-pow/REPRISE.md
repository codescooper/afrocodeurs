# Reprendre sans IA

## Retrouver le projet

Le dépôt est `codescooper/afrocodeurs`. Cloner dans un dossier neuf sur une autre machine ou utiliser le checkout de récupération connu. Lire `AGENTS.md`, `STATUS.md`, `package.json` et le lockfile avant d'agir. Vérifier la branche et les changements locaux avec `git status` et `git log -5 --oneline`.

La prochaine action produit verrouillée dans le STATUS actuel est la revue de la PR #99 ; cette mémoire ne la remplace pas. Les références de PR peuvent avoir évolué : les consulter avant toute fusion.

## Installer et vérifier

Utiliser la version Node du dépôt et npm. Préparer PostgreSQL et les variables depuis `.env.example`, sans copier les secrets d'une autre machine dans une note. Arrêter le serveur local avant une génération Prisma sous Windows si le client est verrouillé.

```powershell
npm ci
npx prisma generate
npx vitest run test/pow.test.ts
npx tsc --noEmit
npm run lint
npm run build
```

Ces commandes sont une procédure, pas des tests exécutés pendant cette passation. Attendre un code de sortie zéro ; ne pas masquer les erreurs avec `| tail`. Appliquer les migrations seulement sur une base explicitement identifiée et autorisée, jamais en supposant qu'une URL est locale.

## Voir le mécanisme

```powershell
npm run dev -- --port 3001
```

Ouvrir `http://localhost:3001/labs/pow`. Commencer à 12 bits, puis comparer plusieurs essais à 16 et 18 bits. Relever essais et durée sur ordinateur et téléphone. Un essai unique ne donne pas une moyenne fiable. Le défi du démonstrateur est factice : réussir ici ne prouve pas que le serveur accepte la preuve d'inscription.

## Activer de façon contrôlée

Identifier d'abord le véritable hébergeur et le nombre de processus web. Le chat initial utilisait Railway, les notes plus récentes parlent de VPS.

```dotenv
POW_ENABLED=true
NEXT_PUBLIC_POW_ENABLED=true
POW_DIFFICULTY=20
```

D=20 est une valeur historique à recalibrer, pas une recommandation universelle. Le secret de signature est celui d'Auth.js dans le code inspecté. Ne pas le publier. La variable `NEXT_PUBLIC_POW_ENABLED` nécessite un nouveau build client ; redémarrer le serveur seul ne suffit pas pour un build déjà produit.

Pour désactiver : remettre les deux indicateurs à false puis reconstruire et redéployer. Garder les protections indépendantes. Ne pas laisser le serveur exiger une preuve avec un client qui ne la calcule pas.

## Recette minimale avant validation

1. `/api/pow` répond 200 avec `enabled:true` et la difficulté attendue ; deux appels donnent deux défis distincts.
2. `/pow-worker.js` répond 200 ; le navigateur ne signale aucune erreur réseau/Worker/CSP.
3. `/register` passe réellement de calcul à prêt, et les champs cachés contiennent défi et nonce.
4. Avec un compte de recette autorisé : une inscription complète réussit ; ne pas envoyer d'emails non souhaités à des tiers.
5. Sans preuve, avec nonce erroné, défi altéré, expiré ou déjà consommé : refus serveur avant écriture et email.
6. Tester mobile lent, délai supérieur à cinq minutes, second envoi après une erreur de pseudo/email, réseau en échec et bouton de réessai.
7. En multi-instance, vérifier le rejet du rejeu entre instances ; une Map locale ne le garantit pas.

HTTP 200 et présence du HTML ne suffisent pas à cocher les points 3 à 7.

## Diagnostiquer

- API désactivée : vérifier la configuration serveur et la présence du secret sans afficher sa valeur.
- API active, widget absent : vérifier la variable publique au build.
- Worker indisponible : inspecter URL, CSP, réseau et erreurs navigateur.
- Timeout : diminuer la difficulté après mesures, contrôler le débit et prévoir une alternative accessible.
- Preuve expirée ou consommée : renouveler le défi ; ne pas supprimer le contrôle anti-rejeu pour résoudre un problème d'interface.
- Erreur Railway GraphQL : utiliser le dashboard si autorisé, sans multiplier les tentatives indéfiniment.

## Réutiliser la commande

Dans Claude Code, vérifier que `~/.claude/commands/awema-antibot-pow.md` existe et lire ses instructions avant `/awema-antibot-pow --check`. Le résultat doit évaluer les abus, les appareils clients, le coût acceptable, le stockage anti-rejeu et les protections déjà présentes. Un site statique sans action coûteuse ou une API machine-à-machine peut ne pas bénéficier de ce mécanisme.

Une installation Codex distincte nécessiterait un skill adapté et vérifié : elle n'a pas été réalisée ici. Ne pas confondre une instruction d'agent avec un paquet logiciel portable déjà testé sur Laravel, Go ou FastAPI.
