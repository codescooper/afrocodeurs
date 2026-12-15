# Reprise sans IA — sécurité et inscription

## 1. Retrouver un dépôt propre

L’ancien chemin sous `Documents/AwemA` n’existe plus. Le checkout de récupération lu pendant cette transmission est :

```text
C:\Users\BEJ technologie\.codex\worktrees\afrocodeurs-recovery
```

Il contient des modifications documentaires et un changement préexistant dans `scripts/atlas-browser-qa.mjs`. Ne pas les écraser. Pour une intervention produit, préférer un clone ou worktree neuf depuis `origin/main`.

```powershell
git clone https://github.com/codescooper/afrocodeurs.git afrocodeurs
Set-Location afrocodeurs
git status --short
git log -5 --oneline
Get-Content -Raw AGENTS.md
Get-Content -Raw STATUS.md
```

Avant d’écrire du code Next.js, lire le guide pertinent dans `node_modules/next/dist/docs/` après installation.

## 2. Installer et vérifier localement

Utiliser Node 22 et npm. Configurer une base PostgreSQL isolée à partir de `.env.example`, sans recopier les secrets d’une autre machine.

```powershell
npm ci
$env:DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/afrocodeurs_test'
npx prisma generate
npx prisma validate
npm audit --omit=dev --omit=optional --audit-level=high
npx vitest run test/pow.test.ts
npm test
npm run lint
npm run build
```

Résultat attendu : codes de sortie zéro. Le build inclut TypeScript. Un avertissement lint ancien n’est pas une erreur, mais il doit être mentionné. Ne pas employer un pipe qui masquerait le code de sortie.

## 3. Recette navigateur de l’inscription

Lancer l’application sur une base locale isolée :

```powershell
npm run dev -- --port 3001
```

Vérifier au minimum :

1. `/api/pow` renvoie un défi frais et la difficulté attendue.
2. `/pow-worker.js` charge sans erreur CSP ou réseau.
3. Le texte passe de « Vérification anti-robot… » à « ✓ Vérifié ».
4. Le bouton reste désactivé avant l’état prêt et devient actif ensuite.
5. Une requête API en panne sort du spinner en dix secondes et affiche « Réessayer ».
6. Un Worker qui ne répond pas sort du spinner en vingt secondes.
7. « Réessayer » obtient un nouveau défi et ne réutilise pas l’ancien nonce.
8. Une inscription autorisée va jusqu’à la base, à la session et à l’email de test.
9. Défi absent, altéré, expiré, insuffisant ou rejoué : refus avant bcrypt, écriture et email.
10. Refaire la recette sur téléphone lent et après une erreur métier de pseudo/email.

La page publique peut rediriger vers `/construction`. Utiliser seulement le mécanisme d’accès bêta autorisé ; ne pas supprimer la gate pour une recette.

## 4. Diagnostiquer rapidement

| Symptôme | Vérification | Action sûre |
| --- | --- | --- |
| Spinner sans fin | réseau `/api/pow`, Worker, console, version du bundle | vérifier que le timeout et « Réessayer » sont dans la version déployée |
| API active, widget absent | valeur publique au moment du build | reconstruire avec `NEXT_PUBLIC_POW_ENABLED=true` |
| Client prêt, serveur refuse | cohérence secret/difficulté/expiration, champs cachés | renouveler le défi ; ne pas contourner `verifyPoW` |
| Calcul trop long | appareil, difficulté réelle, CPU | mesurer puis réduire progressivement la difficulté |
| Rejeu accepté entre instances | nombre de processus, redémarrages | remplacer la `Map` par un stockage atomique partagé |
| Audit npm propose Prisma 6 | chemin de dépendances et périmètre runtime | ne pas forcer ; tester une version Prisma corrigée compatible |
| Avertissement OpenSSL Prisma dans Docker | image de base et binaire Prisma | prévoir explicitement OpenSSL dans l’image après validation du Dockerfile |

## 5. Déploiement VPS contrôlé

La procédure ci-dessous reflète la topologie observée en octobre. Vérifier les chemins, le compose et l’image courante avant utilisation. Ne jamais copier une URL de base ou un secret dans un journal.

```bash
set -euo pipefail
SHA=<commit_fusionne>
TAG=${SHA:0:7}
STAMP=$(date -u +%Y%m%dT%H%M%SZ)

# 1. Sauvegarde avant bascule
sudo mkdir -p /opt/awema-migration/backups
sudo docker exec awema-production-afro-db-1 \
  pg_dump -U afrocodeurs -d afrocodeurs -Fc \
  | sudo tee /opt/awema-migration/backups/afrocodeurs-before-$TAG-$STAMP.dump >/dev/null

# 2. Source exacte et images
cd /opt/afrocodeurs/source
sudo git fetch origin main
sudo git checkout --detach "$SHA"
sudo docker build \
  --build-arg NEXT_PUBLIC_SITE_URL=https://afrocodeurs.org \
  --build-arg NEXT_PUBLIC_POW_ENABLED=true \
  -t "afrocodeurs-web:$TAG" .
sudo docker build --target migrate -t "afrocodeurs-migrate:$TAG" .

# 3. Migration : récupérer DATABASE_URL sans l'afficher
DB_URL=$(sudo docker exec awema-production-afro-web-1 printenv DATABASE_URL)
sudo docker run --rm --network awema-production \
  -e DATABASE_URL="$DB_URL" "afrocodeurs-migrate:$TAG"
unset DB_URL
```

Avant la bascule, sauvegarder le fichier compose et remplacer uniquement l’image AfroCodeurs. La session historique utilisait `/opt/awema-migration/production-ready/compose.json`, mais ce chemin doit être confirmé.

```bash
cd /opt/awema-migration/production-ready
sudo cp compose.json "compose.json.before-$TAG-$STAMP"
# Éditer la valeur services.afro-web.image vers afrocodeurs-web:$TAG
sudo docker compose -f compose.json --profile cutover up -d --no-deps afro-web
```

Contrôles :

```bash
curl -fsS http://127.0.0.1:14190/api/health
curl -fsS http://127.0.0.1:14190/api/pow
curl -fsS https://afrocodeurs.org/api/health
sudo docker logs --since 10m awema-production-afro-web-1
```

Faire ensuite la recette navigateur. Si santé, migration ou inscription échoue, restaurer le tag précédent dans le compose et relancer uniquement `afro-web`. Ne restaurer la base que si une migration destructive l’exige et après analyse ; les migrations du lot #85 étaient déjà appliquées et aucune nouvelle migration n’était en attente.

## 6. Reprendre le travail actuel

Le 13 novembre, la PR #103 est ouverte et bloquée en attente de revue. Elle touche précisément la fiabilité d’inscription et la configuration anti-robot au runtime. La faire revoir sur un checkout propre, vérifier son intégration avec #104, puis exécuter la recette ci-dessus. Ne pas redéployer automatiquement depuis cette transmission.

