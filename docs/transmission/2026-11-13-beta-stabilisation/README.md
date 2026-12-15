# AfroCodeurs — stabilisation de la bêta et de l’inscription

Date de rédaction : 13 novembre 2026. Cette transmission capitalise la session qui a mené à la PR #85 et à son déploiement initial sur le VPS. Elle complète, sans la remplacer, la mémoire consacrée à l’origine du PoW dans `../2026-11-13-pow/`.

## Lire dans cet ordre

1. Cette synthèse : demandes, décisions, réalisation et état actuel.
2. [Reprise sans IA](REPRISE.md) : installation, vérification, diagnostic, déploiement et retour arrière.
3. [Preuves et limites](PREUVES.md) : ce qui a été exécuté, rapporté historiquement ou vérifié le 13 novembre.

## Fil de la demande

La conversation a couvert plusieurs chantiers : lancement de la plateforme, test en solo, blocage de la vérification anti-robot, audit global, alignement GitHub/VPS, mise à jour de `STATUS.md`, gestion de la newsletter, évolution des projets et stabilisation avant bêta. Le lot techniquement traçable ici est le dernier : sécurité des dépendances et fin du spinner anti-robot infini.

Les autres demandes ne sont pas déclarées livrées par la seule PR #85. Leur état doit être lu dans l’historique Git, `STATUS.md` et les transmissions dédiées.

## Livraison PR #85

[PR #85 — Stabiliser la sécurité et l’inscription bêta](https://github.com/codescooper/afrocodeurs/pull/85), fusionnée le 12 octobre 2026 sous le commit `21e6f276bcb413cf225e05a2a9373be3c68fb54c`.

### Dépendances

- Next.js `16.2.7` → `16.4.0`, épinglé exactement dans ce lot.
- Auth.js `5.0.0-beta.31` → `5.0.0-beta.32`.
- `@auth/prisma-adapter` `2.11.2` → `2.11.3`.
- Prisma, client et adaptateur PostgreSQL `7.8.0` → `7.10.0`.
- Quatre vulnérabilités critiques directes ont disparu dans l’audit du lot.
- L’audit limité aux dépendances exécutées, hors dépendances de développement et optionnelles, ne signalait aucune vulnérabilité au moment de la livraison. L’audit complet conservait des alertes hautes dans l’outillage Prisma ; la rétrogradation forcée vers Prisma 6 a été refusée pour éviter une rupture majeure.

Le code actuel a encore évolué : Next.js est en `16.4.2`, Prisma en `7.10.1`, et la CI bloque désormais les alertes de production de niveau élevé, pas seulement critiques.

### Fin du spinner infini

Le widget `features/auth/pow-widget.tsx` impose désormais :

- dix secondes maximum pour obtenir un défi depuis `/api/pow` ;
- vingt secondes maximum pour le résoudre dans le Web Worker ;
- arrêt du Worker et annulation de la requête au démontage ;
- état d’erreur explicite avec bouton « Réessayer » ;
- notification de l’état prêt au formulaire.

La page d’inscription désactive le bouton tant que la preuve n’est pas prête. Elle évite ainsi un envoi sans défi ou nonce pendant le calcul. Si le serveur désactive explicitement le PoW, le client passe en mode `skip` et autorise le formulaire.

## Architecture utile

```text
/register
   │
   ├─ TurnstileWidget
   └─ PowWidget
        │ GET /api/pow
        ▼
   défi HMAC signé ──► Web Worker /pow-worker.js
                            │ cherche un nonce
                            ▼
                 pow-challenge + pow-nonce
                            │
                            ▼
                  registerAction côté serveur
                            │
          Turnstile → verifyPoW → bcrypt → DB → email
```

Le défi expire après cinq minutes. Le serveur vérifie signature, expiration, difficulté, hash et rejeu. L’anti-rejeu repose sur une `Map` en mémoire : suffisant pour une instance stable, insuffisant pour garantir le rejet entre plusieurs instances ou après redémarrage.

## Déploiement initial rapporté

La session a construit et déployé `afrocodeurs-web:21e6f27` sur KVM4 après une sauvegarde PostgreSQL. Prisma ne trouvait aucune migration en attente. Les contrôles de fin rapportaient : santé HTTP 200, base `ok`, `/api/pow` actif en difficulté 20, rendu de `/register` avec accès bêta et image Docker en cours d’exécution.

Le contrôle visuel automatisé n’a pas fonctionné : le moteur navigateur Codex n’a pas pu créer ses ressources locales. La présence du bouton de réessai et du timeout a seulement été confirmée dans les bundles. Cela ne remplace pas une recette navigateur complète.

## État vérifié le 13 novembre 2026

- PR #85 : fusionnée, contrôles « Lint & Build » et GitGuardian réussis.
- PR #99 : fusionnée ; l’ancienne prochaine action du STATUS était donc périmée.
- PR #103 : ouverte et bloquée par la politique de revue. Elle traite l’inscription fiable et la configuration anti-robot au runtime.
- PR #104 : fusionnée sous `e2f73b7`, avec énigme de bienvenue et accès visiteur.
- Production : `/api/health` répond 200 ; `/api/pow` répond `enabled:true`, difficulté 20 ; `/register` redirige vers `/construction` sans accès de prévisualisation.
- Conteneur observé : `afrocodeurs-web:pr102-268fc5c-20261030t051455z`, healthy depuis deux semaines. La production actuelle ne correspond donc plus à l’image initiale de la PR #85.
- Aucun test applicatif, build ou inscription complète n’a été relancé pendant cette capitalisation documentaire.

## Décisions et apprentissages

- Lire la documentation Next.js embarquée avant toute modification : le dépôt l’exige et Next 16 diffère des conventions anciennes.
- Séparer l’audit du serveur réellement embarqué de celui de la chaîne de build. Ne jamais annoncer « zéro vulnérabilité » sans préciser le périmètre et la date.
- Ne pas appliquer `npm audit fix --force` lorsqu’il propose une rétrogradation majeure sans analyse de compatibilité.
- Un HTTP 200, un bundle contenant un texte ou une API PoW active ne prouvent pas qu’un navigateur lent termine le calcul ni qu’une inscription complète réussit.
- Une variable `NEXT_PUBLIC_*` est figée au build. Le serveur et le client doivent être construits avec des indicateurs cohérents.
- Toujours fusionner la branche de base à jour avant la fusion finale et laisser la CI se relancer.

## Prochaine action unique

Faire revoir indépendamment la PR #103, puis exécuter sa recette d’inscription complète sur navigateur et adresse email de test autorisée avant toute nouvelle livraison.

