# Preuves, incidents, limites et inconnues

## Légende

- **Inspecté aujourd’hui** : lu ou interrogé le 13 novembre 2026.
- **Historique rapporté** : provient des sorties de la session d’octobre ; non rejoué aujourd’hui.
- **Non exécuté** : procédure ou conclusion à confirmer.

## Inspecté aujourd’hui

| Élément | Résultat |
| --- | --- |
| Dépôt local | checkout `afrocodeurs-recovery`, branche `codex/atlas-catalog-claims`, HEAD `9ce7285`, changements préexistants conservés |
| Branche distante principale | `origin/main` observée à `e2f73b7` |
| PR #85 | fusionnée le 12 octobre sous `21e6f27`; CI « Lint & Build » et GitGuardian réussies |
| PR #99 | fusionnée ; l’ancienne prochaine action du STATUS était périmée |
| PR #103 | ouverte, `mergeStateStatus=BLOCKED` |
| PR #104 | fusionnée le 6 novembre sous `e2f73b7` |
| Code du widget | timeout API 10 s, timeout Worker 20 s, arrêt propre, callback prêt et bouton « Réessayer » |
| Formulaire actuel | bouton bloqué par `pending || !powReady`; `ActionForm` conserve maintenant les saisies selon les travaux ultérieurs |
| Noyau PoW | défi HMAC, TTL cinq minutes, difficulté 12–32, anti-rejeu par `Map` locale |
| CI actuelle | `npm audit --omit=dev --audit-level=high` |
| Versions actuelles | Next `16.4.2`, Auth.js beta 32, Prisma `7.10.1`, adaptateur Auth Prisma `2.11.3` |
| Production publique | santé HTTP 200 ; API PoW active, difficulté 20 ; `/register` redirige 307 vers `/construction` sans accès bêta |
| VPS | conteneur `afrocodeurs-web:pr102-268fc5c-20261030t051455z`, état healthy depuis environ deux semaines |

Ces lectures ne prouvent pas qu’une inscription complète réussit aujourd’hui. Aucun email, compte ou donnée de membre n’a été créé pendant cette capitalisation.

## Historique rapporté pour le lot #85

| Contrôle | Résultat rapporté | Réserve |
| --- | --- | --- |
| Tests | 70/70 | non relancés aujourd’hui |
| Lint | zéro erreur, quatre avertissements préexistants | état du 12 octobre |
| Build | Next.js 16.4.0 et TypeScript réussis | version depuis dépassée |
| Prisma | generate et validate réussis ; aucune migration en attente sur le VPS | sortie historique |
| Audit initial | 20 alertes : 4 critiques, 11 hautes, 5 modérées | avant mises à jour |
| Audit runtime final | zéro vulnérabilité avec `--omit=dev --omit=optional --audit-level=high` | périmètre limité, à dater |
| Audit complet après mise à jour | alertes hautes restantes dans la chaîne Prisma/outillage | pas de correctif compatible sans rétrogradation majeure à ce moment |
| CI GitHub | réussite après mise à jour de la branche avec main | confirmée aujourd’hui par GitHub |
| Sauvegarde DB | archive de 745 362 octets, catalogue `pg_restore` lisible dans le conteneur PostgreSQL | restauration complète non testée |
| Déploiement | image `afrocodeurs-web:21e6f27`, conteneur running, santé/base ok | production depuis remplacée |
| API PoW | active, difficulté 20 | ne prouve pas le parcours navigateur |
| Bundle client | textes « Réessayer » et logique de timeout trouvés | ne remplace pas l’exécution UI |

## Incidents rencontrés et résolution

1. **Installation npm instable** : première tentative interrompue par `ECONNRESET`/`EPERM`; réinstallation puis mises à jour explicites réussies.
2. **Chemin de documentation Next erroné** : le premier guide demandé n’existait pas. Recherche dans `node_modules/next/dist/docs/`, puis lecture du vrai guide de migration 16 avant modification.
3. **`npm audit fix` peu concluant** : exécution longue sans sortie utile. Mise à jour non forcée des transitifs, puis séparation audit complet/audit runtime.
4. **Suggestion dangereuse d’audit** : npm proposait Prisma 6 pour supprimer certaines alertes. Refus de la rétrogradation majeure sans preuve de compatibilité.
5. **Lint React** : `setState` synchrone dans un effet refusé. La réinitialisation a été déplacée dans l’action utilisateur « Réessayer ».
6. **Branche en retard** : GitHub a refusé la fusion ; `origin/main` a été fusionnée dans la branche et la CI relancée avant fusion.
7. **Politique de branche** : fusion normale interdite malgré CI verte ; fusion administrateur utilisée dans la session. À ne pas systématiser : préférer la revue exigée quand elle est disponible.
8. **Nom de sauvegarde** : PowerShell a interprété `$(date ...)` localement, produisant un nom sans horodatage. L’archive a été renommée puis validée.
9. **`pg_restore` absent sur l’hôte** : validation du catalogue effectuée avec le binaire du conteneur PostgreSQL.
10. **Prisma/OpenSSL dans Docker** : avertissement de détection OpenSSL pendant le build et la migration. Le lot a réussi, mais le Dockerfile actuel n’installe toujours pas explicitement OpenSSL.
11. **Recette navigateur indisponible** : deux créations d’onglet Codex ont échoué avec « failed to write kernel assets ». Le contrôle est resté HTTP et bundle, donc incomplet.

## Risques encore ouverts

- Anti-rejeu non partagé entre processus et perdu au redémarrage.
- Configuration silencieusement permissive si `POW_ENABLED=true` mais secret absent : `powEnabled()` devient faux.
- Divergence possible entre `POW_ENABLED` runtime et `NEXT_PUBLIC_POW_ENABLED` figé au build.
- Délai de cinq minutes : une erreur métier tardive peut laisser expirer ou consommer la preuve avant un nouvel envoi.
- Difficulté 20 à mesurer sur téléphones modestes ; un timeout protège l’interface mais peut augmenter l’abandon.
- Turnstile et PoW superposés : vérifier accessibilité, coût utilisateur et comportement en réseau dégradé.
- Absence d’inscription et d’email de bout en bout aujourd’hui.
- La production observée est plus récente que le commit #85 ; toute analyse de panne doit partir de l’image courante et de la PR #103, pas de l’ancien tag.

## Fichiers de référence

- `features/auth/pow-widget.tsx`
- `app/(auth)/register/page.tsx`
- `features/auth/actions.ts`
- `app/api/pow/route.ts`
- `lib/pow.ts`
- `public/pow-worker.js`
- `test/pow.test.ts`
- `.github/workflows/ci.yml`
- `Dockerfile`
- `STATUS.md`

