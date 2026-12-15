# STATUS — AfroCodeurs

**Dernière mise à jour : 2026-08-31**

**Référence auditée :** branche `main`, commit `8bfc7f3` (`feat: relier les événements à Discord`)

**Sources contrôlées :** dépôt local synchronisé avec GitHub, CI et crons GitHub Actions, configuration Docker/VPS, audit npm et sondes HTTP de production.

## 🎯 Phase actuelle

**Pré-lancement sous portail de construction / accès anticipé.**

La plateforme est fonctionnellement beaucoup plus complète qu'au précédent bilan et le VPS répond correctement. Elle n'est toutefois pas prête pour une ouverture publique : la priorité bloquante est maintenant la correction des vulnérabilités de dépendances, suivie de la validation complète du parcours d'inscription et des prérequis opérationnels.

## 📊 Vue d'ensemble

| Indicateur | État au 2026-08-31 |
|---|---:|
| Pages Next.js | 65 |
| Routes API | 19 |
| Domaines fonctionnels `features/` | 28 |
| Modèles Prisma | 48 |
| Migrations Prisma | 25 |
| Tests Vitest | 70/70 réussis |
| Build de production | Réussi |
| ESLint | 0 erreur, 3 avertissements |
| Santé VPS | HTTP 200, application `ok`, base `ok` |
| Vulnérabilités npm de production | 16 : 3 critiques, 9 élevées, 4 modérées |

## 🗺️ Architecture opérationnelle

```mermaid
flowchart LR
    U[Visiteur] --> P[Proxy / portail de construction]
    P -->|accès public| C[/construction]
    P -->|cookie preview| A[Next.js 16 sur VPS :4190]
    A --> DB[(PostgreSQL)]
    A --> FS[(Volume persistant uploads)]
    A --> AUTH[Auth.js + PoW / Turnstile]
    A --> EXT[Email · Discord · Web Push]
    GH[GitHub Actions] -->|crons authentifiés| A
    A --> H[/api/health]
```

Le déploiement de référence n'est plus Railway : le dépôt décrit désormais une pile VPS isolée avec Docker Compose, PostgreSQL, migration préalable, volumes persistants, réseau proxy et contrôle de santé.

## ✅ Réalisé

- [x] Dépôt local aligné avec `origin/main` au commit `8bfc7f3`.
- [x] VPS joignable sur `https://afrocodeurs.org` ; redirection publique vers `/construction` en HTTP 200.
- [x] Endpoint `https://afrocodeurs.org/api/health` en HTTP 200 avec `status: ok` et `database: ok`.
- [x] Portail de pré-lancement avec inscription newsletter, accès anticipé signé et relais WhatsApp.
- [x] Déploiement Docker multi-stage Node 22, application sur le port 4190, PostgreSQL dédié, job de migration et volumes persistants.
- [x] CI du dernier commit `main` réussie : installation, migration de test, lint, tests et build.
- [x] Validation locale après synchronisation : `npm ci`, 70/70 tests Vitest et build Next.js de production réussis.
- [x] Nouvelle interface publique : sidebar verticale, dark mode, composants atomiques et navigation mobile.
- [x] Fonctionnalités communautaires consolidées : profils, communautés géographiques, carte de présence, rangs pays, relations, réputation, forum, commentaires, favoris et recherche.
- [x] Gestion de projets, problèmes, solutions, ressources de connaissance, roadmaps et références.
- [x] Messagerie privée, chat global, notifications, digest et préférences utilisateur.
- [x] Opportunités, observatoire des rémunérations et pages d'activité.
- [x] Défis hebdomadaires, brouillons et moteur de challenge interactif de type Pixel CTF.
- [x] Journal des mises à jour de la plateforme, roadmap communautaire et cycle de traitement des retours membres.
- [x] Administration enrichie : audit, retours/feedback et gestion de contenu.
- [x] Événements, rappels automatisés et synchronisation optionnelle avec Discord.
- [x] Automatisations GitHub configurées sur `afrocodeurs.org` : publication de connaissances, digest hebdomadaire, synchronisation roadmap et rappels d'événements.
- [x] Correctif présent pour limiter les erreurs HTTP 431 liées aux jetons d'authentification trop volumineux.

## 🧪 État des validations

| Contrôle | Résultat | Observation |
|---|---|---|
| `npm ci` | ✅ | 1 021 paquets installés |
| `npm test` | ✅ | 16 fichiers, 70 tests réussis |
| `npm run lint` | ⚠️ | 0 erreur ; 3 variables inutilisées dans `lib/auth-token.ts` |
| `npm run build` | ✅ | Compilation, TypeScript et génération statique réussis |
| CI GitHub du commit `8bfc7f3` | ✅ | Run `33268891102` réussi |
| Crons de production | ⚠️ | Dernières exécutions réussies, mais plusieurs échecs intermittents le 2026-08-30 |
| Santé application/base | ✅ | HTTP 200, application et PostgreSQL opérationnels |
| Audit dépendances de production | 🔴 | 3 critiques, 9 élevées, 4 modérées |

Les échecs observés sur certains rappels d'événements provenaient d'une impossibilité temporaire de joindre `afrocodeurs.org:443`. Les exécutions suivantes ont réussi, mais la disponibilité doit être surveillée.

## 🚧 À faire, par priorité

### P0 — Bloquants avant bêta externe

- [ ] Mettre à niveau les versions vulnérables signalées par `npm audit`, en priorité `next-auth` / `@auth/core`, `@auth/prisma-adapter`, Next.js et Prisma/transitifs.
- [ ] Relancer après mise à niveau : audit de production, migrations, lint, 70 tests, build et tests de fumée sur VPS.
- [ ] Tester de bout en bout l'inscription réelle : anti-robot, création du compte, email de vérification, connexion, récupération du mot de passe et absence de spinner infini.
- [ ] Vérifier que les protections Auth.js restent fermées en cas de mauvaise configuration et que les règles d'autorisation/RBAC couvrent les routes sensibles.

### P1 — Préparation du lancement

- [ ] Vérifier le domaine d'envoi dans Resend et tester la réception avec plusieurs fournisseurs externes.
- [ ] Confirmer les boîtes `contact@`, `privacy@`, `abuse@` et `conduct@`.
- [ ] Finaliser l'identité de l'éditeur, le directeur de publication, l'adresse et le droit applicable dans les pages légales.
- [ ] Contrôler en production la présence et la rotation des secrets : Auth, cron, Resend, Turnstile, accès anticipé et Discord.
- [ ] Faire une recette fonctionnelle des parcours critiques : onboarding, projets, messagerie, opportunités, défis, événements/Discord, modération et feedback.
- [ ] Ajouter une surveillance des échecs de cron et de l'indisponibilité HTTPS, avec alerte après plusieurs échecs consécutifs.
- [ ] Vérifier les sauvegardes et tester une restauration PostgreSQL ainsi que la récupération du volume d'uploads.

### P2 — Durcissement et confort d'exploitation

- [ ] Activer et valider Sentry, ou documenter une solution équivalente de centralisation des erreurs.
- [ ] Configurer VAPID et tester Web Push si cette fonction fait partie de la bêta.
- [ ] Décider si le volume VPS suffit pour la bêta ou si les médias doivent être externalisés vers un stockage objet S3 compatible.
- [ ] Corriger les 3 avertissements ESLint de `lib/auth-token.ts`.
- [ ] Documenter une procédure de déploiement, rollback, sauvegarde/restauration et intervention en cas d'incident.

## ⏭️ Prochaine action

**Configurer les applications OAuth Google/GitHub via le gestionnaire de secrets, puis valider les parcours reels avant de clore #27.**

## Deploiement OAuth - 2026-10-19

- PR #87 fusionnee au commit `6afbd51`, controles CI et secrets reussis. Build de production Next.js 16.4 reussi ; 105 tests valides lors de la preparation du lot.
- Image active `afrocodeurs-web:oauth-6afbd51-20261019` ; les quatre fichiers de correctif d'inscription sont preserves (empreintes SHA-256 identiques avant/apres mise a jour Git).
- Sauvegarde sources inscription/configuration dans `/opt/afrocodeurs/backups/oauth-20261019/` ; image precedente conservee sous `afrocodeurs-web:before-oauth-20261019`. Aucune migration ni modification des donnees.
- Verification apres bascule : application et base `ok`, endpoint providers conforme a la configuration existante (`credentials` uniquement).
- Google et GitHub non configures : aucune paire complete ID/secret presente. Boutons masques comme prevu. Le code est deploye, mais la connexion sociale n'est pas encore activee et #27 ne doit pas etre fermee avant configuration et recette reelle.

## Deploiement partage - 2026-10-19

- PR #86 fusionnee au commit `c1b4ff1` ; CI GitHub et controle de secrets reussis. Correctif de revue sur les annulations de partage inclus ; 81 tests passent.
- Production KVM4 mise a jour vers `afrocodeurs-web:sharing-c1b4ff1-20261019`, build Next.js 16.4 reussi. Les quatre fichiers du correctif d'inscription non commite ont ete preserves (empreintes SHA-256 identiques avant/apres mise a jour Git).
- Sauvegarde source inscription et configuration Compose dans `/opt/afrocodeurs/backups/sharing-20261019/`. Image de retour arriere : `afrocodeurs-web:before-sharing-20261019`.
- Apres bascule : API publique application/base `ok`, page construction HTTP 200, bundles contenant partage WhatsApp et cle publique Turnstile. Aucune migration ni modification des donnees.
- Controle interactif WhatsApp/partage natif sur appareil reel encore a faire. Les notifications WhatsApp automatiques ne sont pas incluses et l'issue #28 reste ouverte.

## Relance et audit des défis — 2026-10-18

- Abonnement Private Email réactivé et payé par le propriétaire : statut ACTIVE constaté dans Namecheap, validité jusqu'au 18 octobre 2027 ; boîte info existante et active.
- DNS réception configurés : deux MX à la racine, mx1.privateemail.com et mx2.privateemail.com, priorité 10 ; SPF racine autorisant spf.privateemail.com ; signature publique privateemail._domainkey ajoutée. MX et SPF autoritaires confirmés ; enregistrements Resend conservés.
- Transfert Gmail non encore activé : le webmail demande le mot de passe de la boîte. Onglet Chrome ouvert avec l'adresse préremplie ; connexion utilisateur nécessaire. Réception réelle et conservation des originaux à tester après connexion.
- Mise à jour après connexion utilisateur : transfert vers codescooper@gmail.com activé ; option « Keep an email copy » activée et confirmée dans le webmail.
- Tests réussis le 18 octobre : premier message envoyé de Gmail reçu dans info ; second message « Validation copie Gmail AfroCodeurs 20261018-B » envoyé depuis info vers info, conservé dans la boîte Namecheap et reçu dans la boîte de réception Gmail. Aucun mail de campagne envoyé pendant ces tests.
- DNS MX/SPF/DKIM vérifiés ; paramètres Resend préservés ; santé du site et de la base toujours `ok`.
- Anciens messages visibles dans la boîte restaurée, dont une proposition d'aide au développement reçue le 2 août. Aucun message supprimé ou réponse envoyée à ce correspondant.

- Croisement newsletter/comptes en lecture seule : 479 adresses, 104 avec compte correspondant, 375 sans compte correspondant (casse et espaces ignorés). Export privé local hors dépôt ; ne pas versionner les adresses.
- Mail de relance validé par le propriétaire, mais aucun envoi effectué : le texte invite à répondre pour assistance et désinscription alors que la réception n'est pas confirmée.
- Resend confirme le domaine afrocodeurs.org vérifié pour l'envoi. Le DNS du domaine ne publie aucun MX lors du contrôle.
- Dans le Gmail connecté, Namecheap a signalé le 5 septembre une expiration de Private Email pour afrocodeurs.org au 31 août 2026. L'état actuel du compte Namecheap et la conservation des anciennes boîtes restent à vérifier ; aucune souscription renouvelée.
- Adresse publique du site : info@afrocodeurs.org ; expéditeur applicatif : no-reply@afrocodeurs.org. Ces mentions ne prouvent pas l'existence d'une boîte consultable. Aucun message entrant correspondant trouvé dans le Gmail connecté ; la boîte dédiée n'a pas pu être consultée.
- Audit des défis terminé : `docs/AUDIT-DEFIS-2026-10-18.md`. Production : 13 défis dont 2 interactifs, aucun jouable actuellement. Aucune donnée de jeu modifiée ni refonte déployée.

## Diagnostic inscription — 2026-10-18

- La capture montre la preuve de travail validée, pas la validation Cloudflare : le message de rejet provient du contrôle Turnstile côté serveur.
- Correctifs locaux : rendu explicite et nettoyage du widget, renouvellement des deux preuves après erreur, traitement de l'expiration, conservation des champs et libellés distincts.
- Diagnostics serveur sans secrets : jeton absent, codes de rejet Cloudflare, erreur HTTP ou délai réseau dépassé.
- Validation locale : 78 tests réussis (17 fichiers), TypeScript sans émission et lint ciblé réussis. Test navigateur et inscription réelle non effectués.
- Correctif déployé le 2026-10-18 sur le VPS : build Docker réussi, conteneur web sain, `/api/health` confirme application et base `ok`, `/construction` répond HTTP 200. Clé serveur Turnstile présente (valeur non affichée).
- Déploiement ciblé des quatre fichiers applicatifs, sans commit/push et sans modification de la base. Image précédente conservée sous `afrocodeurs-web:before-registration-fix-20261018` ; sauvegarde des sources dans `/opt/afrocodeurs/backups/registration-source-before-20261018.tar.gz`.
- À confirmer en production : correspondance des clés publique/privée, clé publique présente lors du build Docker et domaines autorisés. La limite de 5 tentatives par heure et par IP peut aussi pénaliser les réseaux partagés.

### Rectification du déploiement et cause confirmée

- Le premier déploiement ciblait KVM1, ancien hébergeur. Le DNS public pointe désormais vers KVM4 (`187.124.167.106`) : les contrôles de santé publics précédents ne prouvaient pas la livraison du correctif.
- Production active : service `afro-web`, conteneur `awema-production-afro-web-1`, configuration `/opt/awema-migration/production-ready/compose.json`, sources `/opt/afrocodeurs/source` au commit `21e6f27`, Next.js 16.4.0. Le dépôt local reste plus ancien : ne pas le déployer intégralement sur cette production.
- Cause confirmée : clé serveur Turnstile présente, mais widget Cloudflare absent du bundle public de l'ancienne image. La clé serveur est identique entre les VPS ; la clé publique a été réintégrée au build.
- Correctif adapté aux sources récentes, en conservant les délais et l'état de disponibilité PoW. Build de production et lint ciblé réussis ; nouvelle image `afrocodeurs-web:registration-fix-20261018` activée sur KVM4.
- Après activation : conteneur sain, application et base `ok`, empreinte SHA-256 du bundle public identique à celle du conteneur ; ce bundle contient le widget Turnstile. Inscription humaine réelle encore à valider.
- Retour arrière KVM4 : ancienne image conservée sous `afrocodeurs-web:before-registration-fix-kvm4-20261018`, sources et configuration sauvegardées dans `/opt/afrocodeurs/backups/`. Le proxy de l'ancien VPS n'a pas été modifié.

## ⚠️ Risques principaux

- **Sécurité :** l'audit des dépendances de production remonte 3 vulnérabilités critiques et 9 élevées ; certaines concernent directement l'authentification et Next.js.
- **Inscription :** le parcours anti-robot/email n'a pas encore été revalidé de bout en bout après les dernières modifications ; le spinner infini signalé doit faire l'objet d'un test de non-régression.
- **Disponibilité :** les crons ont subi des échecs intermittents de connexion HTTPS, même si les dernières exécutions observées sont réussies.
- **Exploitation :** sauvegardes/restauration, alertes, Sentry, Web Push et stratégie de stockage objet restent à confirmer.
- **Conformité et email :** les informations légales et la délivrabilité réelle des emails doivent être confirmées avant l'ouverture publique.

## 🚦 Verdict de lancement

| Scénario | Verdict | Conditions |
|---|---|---|
| Test solo interne | **GO prudent** | Utiliser des comptes et données de test, conserver le portail de construction |
| Bêta contrôlée externe | **NO-GO temporaire** | Corriger d'abord les vulnérabilités P0 et valider inscription/email |
| Lancement public large | **NO-GO** | P0 + email + légal + supervision + sauvegardes validés |

## 🧱 Stack actuelle

Next.js 16.2.7 App Router, React 19.2.4, Auth.js v5 beta, Prisma 7.8/PostgreSQL, Tailwind CSS 4, Radix UI, Sentry, Vitest, Docker Compose sur VPS et GitHub Actions. L'architecture applicative reste modulaire sous `features/<domaine>/`, avec gardes et services partagés dans `lib/`.
