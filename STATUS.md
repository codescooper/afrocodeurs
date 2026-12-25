# STATUS — AfroCodeurs

**Dernière MAJ : 2026-12-25**
> La production n'est plus sur Railway : elle tourne sur le VPS KVM4 (projet compose `awema-production`, `/opt/awema-migration/production-ready`, Traefik/Coolify). L'URL Railway renvoie 404. Les mentions Railway plus bas sont historiques.

## Racine, les defis en ligne de commande crees par les membres - 25 decembre 2026

- Accord du proprietaire (25/12). Branche `feat/defis-themes`, PR ouverte, non deployee.
- **Jeu** : `/challenges/racine`, code dans `features/racine/`. Un serveur est un baobab ; chaque commande Linux (simulee, jamais executee) coute de la seve. 3 defis d'initiation dans le depot public, donc sans reputation.
- **Atelier** : `/challenges/racine/atelier`. Brouillon, essai gagne par l'auteur, solution rejouee sur 20 autres tirages, proposition, relecture dans `/admin` (publier ou renvoyer avec explication), notification. Modifier un defi annule sa preuve. La moderation peut retirer un defi publie depuis sa page.
- **Reputation** : 25 points a l'auteur a la premiere publication ; 10 points au joueur a sa premiere reussite, jamais sur son propre defi.
- **Secrets** : `RootGame.state` et `RootChallenge.data` ne sortent pas du serveur, sauf `data` pour l'auteur et la moderation ; le joueur ne recoit que `viewOf` et la sortie de ses commandes. Calcul, taille des fichiers et cadence sont bornes.
- **Migration** additive `20261225090000_racine`, a appliquer AVANT le code, apres les deux du 24/12.
- Verifie en local le 25/12 : 44 migrations sur PGlite, 568 tests reussis et 34 sautes, types, lint (0 erreur), compilation, parcours complet en navigateur (creation, essai, proposition, publication, partie d'un autre membre, classement, format telephone). Non verifie : PostgreSQL de production, vrai telephone, vrais joueurs, aide reelle d'une IA. Pas de musique dans cette version.
- Ecart anterieur vu au passage : les cles etrangeres de `MemberSource` et `MemberUpdate` et un defaut de `BrandSettings` different entre migrations et schema (sans lien avec cette branche).
- Prochaine action : relire la PR de `feat/defis-themes` et decider de sa fusion (sauvegarde puis migrations avant le code).

## Dernier Kilometre, le nouveau jeu des Defis - 24 decembre 2026

- Accord du proprietaire (24/12) : le jeu remplace les enigmes. Branche `feat/defis-themes`, PR ouverte, non deployee.
- **Jeu** : `/challenges/dernier-kilometre`, code dans `features/network-game/`. Relier 9 villages en 7 jours (cable, drone, blindage, orages). Score en % de celui du Griot, adversaire automatique sur la meme carte. Saison par semaine (lundi 00:00 UTC), 3 regles en rotation, 3 parties classees par semaine (la meilleure compte), entrainement illimite. 60 % du Griot rapporte la reputation « Reussir un defi » une fois par semaine.
- **Secrets** : l'etat complet (`NetworkGame.state` : prix, orages a venir, score du Griot) ne sort jamais du serveur ; seul `viewOf` est envoye. Tirage `crypto.randomInt`, sans graine. Chaque coup porte un numero de version : un coup rejoue est refuse.
- **Retire** : aventure « terminal » (solution lisible dans le depot public) et creation de nouvelles enigmes (`/challenges/new` redirige). Les enigmes existantes, leurs points et leur moderation restent.
- **Migration** `20261224120000_network_game`, a appliquer AVANT le code, apres `20261224090000_common_themes` : cree la table `NetworkGame` et efface les anciens `completionCode` en clair (irreversible, sauvegarde avant).
- Verifie en local le 24/12 : les 43 migrations sur une base PostgreSQL embarquee (PGlite), 535 tests reussis et 34 sautes, compilation, parties completes en navigateur (ordinateur, telephone, sombre), limite de 3 parties, classement, triple clic, coup rejoue. Non verifie : PostgreSQL de production, joueurs reels, aide reelle d'une IA. Sur PGlite sous charge, une erreur 500 des notifications puis un arret de la base (sitemap en 500) ont ete vus ; le sitemap contient bien la page du jeu avec une seule connexion. Cause probable : limites de PGlite, a confirmer sur un vrai PostgreSQL (CI).

## Themes communs et correctifs des Defis - 24 decembre 2026

- Origine : proposition de restructuration d'un membre (23/12), confrontee au site et au code.
- Branche `feat/defis-themes` (base `main` a9cbb80), non deployee.
- **Themes** : liste unique dans `lib/themes.ts` (9 themes), champ facultatif `theme` sur Problem, Knowledge, Challenge et MentorshipOffer. Filtres `?theme=` sur /explorer, /knowledge, /mentorship et /challenges ; liens « Sur le meme theme » entre les fiches ; classement des fiches existantes par l'auteur ou un moderateur. Le secteur d'un probleme se choisit maintenant dans une liste.
- **Defis** : edition (`/challenges/<slug>/edit`) par l'auteur (brouillon, rejete) et par la moderation (jusqu'a la cloture), nouvelle soumission apres rejet, programmation depuis `/admin` (heure d'Abidjan), plusieurs defis ouverts en meme temps, nombre reel de resolutions affiche.
- **Cron** : `/api/cron/challenges` n'etait appele par aucun planificateur du depot ; ajoute a `.github/workflows/cron.yml` (chaque heure, actif seulement une fois sur `main`).
- Migration additive a appliquer AVANT le deploiement du code : `20261224090000_common_themes`.
- Verifie en local le 24/12 : types, lint (0 erreur), compilation, migration conforme au schema, 521 tests reussis. Deux tests de la banniere cookies echouent sous Node 26 et passent avec `NODE_OPTIONS=--no-experimental-webstorage` (sans lien avec cette branche). 34 tests sautes, dont ceux qui demandent PostgreSQL. Non verifie : migration sur une vraie base et parcours en navigateur.
- Reste ouvert : classer les fiches existantes apres deploiement ; affichage des replays ; liste des bugs constates par ce membre a obtenir.

## Passation vers un nouveau poste - 7 decembre 2026

**Objectif.** AfroCodeurs (`https://afrocodeurs.org`) est la plateforme communautaire des developpeurs africains et afrodescendants : forum, ressources (knowledge), Atlas des solutions, Constellation (realisations), mentorat, messagerie, agenda, opportunites, et un serveur MCP pour brancher un assistant IA.

**Etat reel au 07/12.**
- `main` = `c725445` sur GitHub (`codescooper/afrocodeurs`). Production = image `afrocodeurs-web:main-3aebf91` (le code applicatif de `main` ; les commits suivants ne touchent que STATUS.md). Aucune PR ouverte de cette session.
- Livre recemment : menu mobile complet (#122), outil MCP `site_overview` et correctif des vues (#119/#120), couverture des ressources, guide MCP publie.
- Sauvegardes : tous les jours a 03:30 UTC (`awema-backup.timer`), archive chiffree avec `age` 1.4 en mode post-quantique hybride (cles `age1pq1…`, ML-KEM + X25519, en place depuis le 04/12 ; la remarque « non post-quantique » de la section du 4/12 est anterieure) gardee sur KVM4 et copiee sur Cloudflare R2 (`awema-sauvegardes/awema/daily/`, 90 jours). Restauration verifiee le 06/12.
- Cle de dechiffrement hors serveur (pour relire R2 si KVM4 disparait) : rangee par le proprietaire dans **Bitwarden** (note securisee « Cle hors ligne sauvegardes Awema (age) ») ; fichier d'origine `Documents\cles-barafor\barafor-offline.agekey` sur l'ancien PC, a copier aussi sur une cle USB chiffree (BitLocker To Go, avec mot de passe) rangee hors du domicile : quiconque detient ce fichier peut dechiffrer les archives R2. Jamais dans Git ni sur le serveur.

**Lancer en local sur un nouveau PC.**
1. Prerequis : Git, Node.js 22 (`.nvmrc`), Docker Desktop (ou PostgreSQL 17 installe), `gh` connecte au compte GitHub.
2. `git clone https://github.com/codescooper/afrocodeurs.git afrocodeurs` puis `cd afrocodeurs` et `npm install`.
3. Base locale : `docker run -d --name afro-db -p 5432:5432 -e POSTGRES_USER=afrocodeurs -e POSTGRES_PASSWORD=afrocodeurs -e POSTGRES_DB=afrocodeurs postgres:17-alpine` (identifiants de dev seulement, ceux attendus par `.env.example`). Avec un PostgreSQL installe, creer le role et la base `afrocodeurs` equivalents.
4. Copier `.env.example` en `.env`. Minimum : `DATABASE_URL` (la valeur d'exemple pointe sur la base ci-dessus), `AUTH_SECRET` (`openssl rand -base64 32`), `NEXTAUTH_URL=http://localhost:3000`. Le reste est optionnel en local (OAuth, VAPID, Meilisearch, S3, Turnstile, Resend, Sentry, Discord, `CRON_SECRET`) : sans valeur, la fonction est desactivee ou journalisee en console. Ne jamais reprendre les valeurs de production.
5. `npx prisma migrate deploy` puis `node seed.mjs` (comptes de demo).
6. `.\run.ps1 start` (http://localhost:3000). Controles avant PR : `npm run lint`, `npm test`, `node --test scripts/check-public-discovery.test.mjs`, `npm run build`. Sans `CONSTELLATION_TEST_DATABASE_URL` et `MENTORSHIP_TEST_DATABASE_URL` (bases `constellation_test` et `mentorship_test` migrees), `npm test` saute les suites d'integration PostgreSQL : la CI les execute (voir `.github/workflows/ci.yml`). `.\run.ps1 help` liste les commandes.
7. Acces production : alias SSH `kvm4` (cle SSH personnelle a recreer ou copier sur le nouveau PC, hors Git). Deploiement, toujours avec le feu vert du proprietaire et un seul deploiement a la fois :
   1. noter l'image en cours (`docker inspect awema-production-afro-web-1 --format '{{.Config.Image}}'`) ;
   2. sauvegarde `/opt/afrocodeurs/backups/main-<sha>-<horodatage>` (`compose.json` + `pg_dump -Fc` verifie par `pg_restore -l`) ;
   3. clone dans `/opt/afrocodeurs/main-<sha>-<horodatage>` et checkout du SHA ;
   4. `docker build --target runner -t afrocodeurs-web:main-<sha> --build-arg NEXT_PUBLIC_VAPID_PUBLIC_KEY=...` (cle publique lue sur le serveur) ;
   5. si la version contient une migration Prisma : l'appliquer d'abord (`prisma migrate deploy` contre la base de production), apres accord explicite ;
   6. reverifier que l'image en cours est toujours celle notee en 1 (sinon s'arreter), puis remplacer le tag dans `/opt/awema-migration/production-ready/compose.json` ;
   7. `docker compose -p awema-production -f /opt/awema-migration/production-ready/compose.json up -d --no-deps afro-web`, puis controles HTTP.

**Hors Git, a copier a la main depuis l'ancien PC** (dossier `Documents\ChatGPT\Afrocodeurs\`) : `premier-agent-ia\` (kit « premier agent IA », 1,7 Mo) et son `premier-agent-ia.zip`, `publication-kit\` et `publication-kit-afrocodeurs.zip`, `vps-download-service\` et `vps-download-service.tar.gz`, `premier-agent-site.tar.gz`. Plus `Documents\cles-barafor\` (cle hors ligne).

**Decisions en attente du proprietaire.**
- Actions du bilan du 5/12 : relance du forum (question de la semaine), premier evenement de l'agenda, bandeau « Confirme ton e-mail » (70 membres sur 268 non verifies), sans envoi d'e-mail sans accord.
- Nettoyage des archives `local_only` du 29/11 au 05/12 sur KVM4 (~80 Mo chacune).
- Tester `site_overview` avec un nouveau jeton « Moderation » et revoquer l'ancien jeton MCP.
- Points de lancement public toujours ouverts (domaine Resend, mentions legales) : voir « En cours / A faire » (liste revue le 07/12 ; les autres sections datees sont historiques).

## Copie hors serveur sur Cloudflare R2 - 6 decembre 2026

- KVM1 est definitivement abandonne (plus d'acces depuis le 29/11). Nouvelle destination hors serveur : bucket Cloudflare R2 `awema-sauvegardes`, prefixe `awema/daily/`, suppression automatique apres 90 jours (offre gratuite, ~7 Go).
- Sur KVM4 : `backup.py` n'appelle plus KVM1. Il envoie l'archive chiffree et son `.sha256` sur R2, puis verifie la taille et l'empreinte distantes. Il refuse l'envoi si la cle hors ligne du proprietaire n'est pas destinataire du chiffrement. La rotation locale accepte les recus `R2`. Client S3 sans dependance : `/opt/awema-ops/awema_s3.py`. Cles R2 : `/opt/awema-ops/keys/awema-r2.env` (root, 600), saisies par le proprietaire via `/opt/awema-ops/r2-setup.sh`. Jeton R2 limite a ce bucket (Object Read & Write). Copies : `*.before-r2-20261204T060723Z`.
- Verifie le 06/12 : execution `20261206T051631Z` en `success`, `offsite: R2`. Archive telechargee depuis R2, empreinte conforme, dechiffree avec la cle serveur, sommes internes OK. Base AfroCodeurs restauree dans un conteneur jetable identique a la production : 268 membres (= production), 24 ressources, 39 migrations.
- Reste : les archives `local_only` du 29/11 au 05/12 ne sont pas soumises a la rotation (environ 80 Mo chacune), a nettoyer plus tard. La restauration totale sans KVM4 repose sur la cle hors ligne du proprietaire, a conserver en lieu sur.

## Soumettre un brouillon depuis sa page - 15 decembre 2026

- Branche `feat/submit-draft-button` : bouton « Soumettre a validation » sur la page d'un brouillon (`/knowledge/<slug>`), visible par son auteur seulement. Meme regle que le formulaire de creation (`knowledge:create`, e-mail verifie) ; seule la version affichee part en relecture (`submitOwnDraft` dans `features/knowledge/service.ts`, audit dans la meme transaction). Message de confirmation apres l'envoi.
- Verifie : 3 tests ajoutes, suite complete (512), lint cible, types. Recette navigateur en local (base jetable, Chrome) : l'auteur voit le bouton sur son brouillon, la soumission passe le statut a « En validation » avec message, le bouton disparait, le moderateur voit alors Publier/Rejeter ; un autre membre recoit 404 et un admin ne voit pas le bouton. Aucune migration.
- Reste, avec feu vert du proprietaire : revue, fusion, deploiement. Une ressource refusee ne peut toujours pas etre resoumise depuis le site (seulement via le MCP).

## Veille IA & dev dans le digest - 8 decembre 2026

- Branche `feat/veille-digest` (PR #126) : rubrique « L'essentiel IA & dev de la semaine », en tete du digest du lundi. Sources choisies par les administrateurs (`/admin/veille`, flux RSS/Atom https publics, lus par l'importeur protege `lib/member-feed.ts`), collecte quotidienne `/api/cron/watch-sync` (05:30 UTC, toutes les sources actives, 30 au maximum ; seuls les articles dates de moins de 7 jours entrent en file, rien n'est publie). Validation un par un par un moderateur, phrase d'impact facultative (20 a 280 caracteres si elle est donnee, sinon l'extrait du media est repris), refusee pour un article trop ancien. 8 actualites maximum par digest, avec lien vers l'article d'origine et lien « Voir toute la veille ». L'objet de l'e-mail cite la premiere actualite. Chaque actualite ne part qu'une fois (`digestedAt`) ; une approbation tardive part au digest suivant. Chaque decision et son audit sont dans une meme transaction.
- Page publique `/veille` (60 dernieres actualites approuvees, ajoutee au plan du site) : 404 tant que la veille est desactivee.
- Administration : apercu de la rubrique et de l'objet tels qu'ils partiront, phrase modifiable et retrait possible tant que l'actualite n'est pas envoyee, bouton « Collecter maintenant » (admins, 10 minutes minimum entre deux collectes).
- Desactivee par defaut : `WATCH_ENABLED=true` active la collecte planifiee, la rubrique et la page publique. Migrations additives `20261208090000_watch_digest` (tables `WatchSource`, `WatchItem`, enum `WatchItemStatus`, deux valeurs `EntityType`) et `20261208120000_watch_seed_sources` (5 sources verifiees ajoutees EN PAUSE : Google AI, Hugging Face, Rest of World, TechCrunch Africa, Disrupt Africa ; un admin les active).
- Verifie en local apres ajustements (base jetable, build de production, `WATCH_ENABLED=true`) : migrations + 5 sources en pause, collecte reelle (13 articles ; Rest of World en echec ce jour-la), approbation avec et sans phrase, apercu et objet dans l'admin, retrait, delai entre collectes, digest envoye une seule fois avec la rubrique en tete, `/veille` et plan du site. 20 tests veille, suite complete (510), lint, types.
- Flux illisibles par l'importeur le 08/12 : TechCabal, Techpoint Africa (403), GitHub Blog (redirection), OpenAI News.
- Reste, avec feu vert du proprietaire : fusion, migration en production, deploiement, activation des sources, puis `WATCH_ENABLED=true`. Une fois activee, une semaine avec seulement des actualites de veille envoie quand meme le digest.

## Menu mobile - 5 decembre 2026

- Retour produit en attente depuis 43 jours : « Corrige completement le menu mobile AfroCodeurs ».
- Constat a 375 px : l'espace connecte (`/dashboard`) n'avait aucune navigation mobile (sidebar et bouton masques sous `md`). Cote public, le menu deroulant fonctionnait, mais sans lien actif ni lien Connexion, et avec des zones tactiles de 40 px.
- Correctif (branche `fix/mobile-menu`) : le menu complet devient un panneau en bas d'ecran (Radix Dialog). Il garde le focus, se ferme avec Echap, le bouton Fermer ou un lien suivi, verrouille le defilement, et sa liste defile en interne. Il signale le lien actif (`aria-current`), propose Connexion/Rejoindre aux visiteurs et l'espace membre (avec les notifications non lues et le lien Administration pour l'equipe) aux connectes. La barre basse apparait aussi dans l'espace connecte et tient compte de la zone de securite des iPhone. La navigation du dashboard est partagee (`DASHBOARD_NAV` dans `lib/navigation.ts`).
- Verifie : 6 tests (`test/mobile-nav.test.ts`), suite complete, lint et build ; test reel a 375 x 812 en local (page publique, visiteur). Pas encore verifie : l'espace connecte sur mobile reel apres deploiement.
- Fusionne (#122, main `3aebf91`) et deploye le 05/12 : image `afrocodeurs-web:main-3aebf91`, sauvegarde `/opt/afrocodeurs/backups/main-3aebf91-20261205T074835Z` (dump verifie), retour arriere possible vers `main-9f7ebab`. Conteneur sain, pages publiques en 200.
- Verifie en production a 375 px (visiteur, `/forum`) : panneau pleine largeur, lien actif, Connexion/Rejoindre, zones tactiles >= 44 px, defilement verrouille, Echap rend le focus. Reste a verifier : l'espace connecte sur un vrai telephone, puis marquer le retour produit comme traite.

## Sauvegarde automatique - 4 decembre 2026

- Cause de l'echec depuis le 29/11 : KVM1 (`191.215.35.50:22222`) injoignable (SSH et ping, depuis KVM4 et depuis le poste). `/opt/awema-ops/backup.py` (commun a tous les projets Awema) s'arretait a l'etape KVM1 : bases exportees mais non chiffrees, uploads/config/MatosPro production plus sauvegardes depuis le 28/11.
- Correctif applique sur KVM4 (copie : `backup.py.before-kvm1-tolerance-20261204T051858Z`) : si KVM1 ne repond pas, le script continue, chiffre et verifie l'archive et la garde sur KVM4 (`last-local-backup.json`, statut `local_only`), puis termine en echec pour que la panne reste visible. Archives locales non soumises a la rotation (elle ne supprime que les copies confirmees sur KVM1).
- Verifie : execution manuelle `20261204T051917Z` (archive chiffree 82 Mo) ; restauration de la base AfroCodeurs dans un conteneur jetable identique a la production (266 membres, 24 ressources, 39 migrations) ; 45/45 images televersees presentes dans l'archive.
- Limite : la sauvegarde reste sur le meme disque que la production tant que KVM1 est en panne. Chiffrement `age` signale non post-quantique (session dediee cote Awema).

## Vue d'ensemble admin et correctif des vues - 4 decembre 2026

- Production = `main` `9f7ebab` (#119, #120), image `afrocodeurs-web:main-9f7ebab` (`/opt/afrocodeurs/main-9f7ebab-20261204T045441Z`). Seul `afro-web` recree, aucune migration.
- #120 : outil MCP `site_overview` (role ADMIN + portee `moderate`, lecture seule, sans e-mail ni contenu d'audit) : membres, ressources, files de moderation avec anciennete, activite 7 j, agenda, newsletter, jetons actifs. Il faut un jeton cree avec la case « Moderation ».
- #119 : compter une vue ne change plus `updatedAt` (les verifications de version echouaient a tort). Verifie en production : une visite du guide fait passer `views` de 38 a 39, `updatedAt` inchange.
- Guide MCP publie (codescooper, avec couverture) : `/knowledge/branche-ton-assistant-ia-sur-afrocodeurs-avec-mcp`.
- Sauvegarde avant bascule : `/opt/afrocodeurs/backups/main-9f7ebab-20261204T045441Z` (dump verifie 533 entrees + SHA256, `compose.json`).
- Recette : `/api/health` ok, conteneur healthy sans redemarrage, journaux sans erreur, pages publiques et guide en 200, `/admin` -> connexion, `/api/mcp` 401 sans jeton. Non verifie : appel authentifie de `site_overview`.
- Retour arriere : verifier que l'image en production est toujours `main-9f7ebab`, puis restaurer `compose.json` de la sauvegarde (image `main-32b7d5d`) et recreer `afro-web` seul.

## Couverture des ressources - 3 decembre 2026

- Production = `main` `32b7d5d` (#116, #117), image `afrocodeurs-web:main-32b7d5d` (`/opt/afrocodeurs/main-32b7d5d-20261203T183506Z`). Seul `afro-web` recree.
- Fonction : image de couverture facultative des ressources (`Knowledge.coverImageUrl`), limitee aux images televersees sur la plateforme (`lib/cover.ts`). Formulaire de creation, gestion sur la page de la ressource (auteur ou moderateur, meme publiee), vignette des listes, image de partage, outils MCP (`coverImageUrl`, `set_article_cover`).
- Sauvegarde avant bascule : `/opt/afrocodeurs/backups/main-32b7d5d-20261203T183506Z` (dump verifie 533 entrees + SHA256, `compose.json`). Migration appliquee : `20261203160000_knowledge_cover` (additive).
- Recette : `/api/health` ok, conteneur healthy sans redemarrage, journaux sans erreur, `/knowledge` et une page ressource en 200, `/api/mcp` 401 sans jeton.
- Affiche du guide MCP conservee hors depot : `couverture-guide-mcp.webp` dans le dossier de notes de session (format vertical 941x1672 ; une version paysage 1200x630 rendrait mieux les apercus de partage).
- Retour arriere : verifier que l'image en production est toujours `main-32b7d5d`, puis restaurer `compose.json` de la sauvegarde (image `main-e44aac9`) et recreer `afro-web` seul.

## Deploiement du serveur MCP - 3 decembre 2026

- Production = `main` `e44aac9` (#113, #114, #115), image `afrocodeurs-web:main-e44aac9`, construite sur le VPS (`/opt/afrocodeurs/main-e44aac9-20261203T152234Z`). Seul `afro-web` recree ; autres services inchanges.
- Sauvegarde avant bascule : `/opt/afrocodeurs/backups/main-e44aac9-20261203T152234Z` (dump verifie 527 entrees + SHA256, `compose.json`). Copie aussi `compose.json.before-main-e44aac9-20261203T152234Z`.
- Migration appliquee : `20261202120000_api_tokens` (table `ApiToken`, additive).
- Recette : `/api/health` ok (base ok), conteneur healthy sans redemarrage, journaux sans erreur. Pages publiques en 200, `/dashboard/assistant-ia` et `/admin` -> connexion. `/api/mcp` : 401 + `WWW-Authenticate` sans jeton ou jeton invalide, 405 en GET, 403 depuis une origine etrangere.
- Reste non verifie : appel MCP authentifie avec un vrai jeton (creation du jeton par le proprietaire sur `/dashboard/assistant-ia`).
- Retour arriere : verifier d'abord que l'image en production est toujours `afrocodeurs-web:main-e44aac9` (sinon un deploiement plus recent a eu lieu : ne pas restaurer cette sauvegarde), puis restaurer `compose.json` de la sauvegarde (image `afrocodeurs-web:main-b30fb97`) et recreer `afro-web` seul. Pas de rollback SQL (table additive).

## Serveur MCP et audit - 2 decembre 2026

- Audit complet (code, prod, securite) : `C:\Users\BEJ technologie\AppData\Roaming\Claude\side-session-notes\local_bde515b5-102c-4415-a8a7-8bca4fd17763\audit-plateforme-20261202.md`. Urgent : sauvegarde nocturne `awema-backup.timer` en echec depuis le 29/11 (etape SSH vers KVM1) ; e-mails Resend non livrables (67/263 comptes non verifies). Puis : quotas IP contournables (`X-Forwarded-For`), aucun en-tete de securite, `/api/newsletter|presence|visits` sans quota, URLs `data:` acceptees, `/events/new` en 500 pour un anonyme, Sentry inactif.
- Branche `feat/mcp-server` : serveur MCP `/api/mcp` (Streamable HTTP sans etat, SDK officiel), jetons personnels `ApiToken` (empreinte SHA-256, portees read/write/moderate, expiration, revocation), page `/dashboard/assistant-ia`, regles metier des ressources extraites dans `features/knowledge/service.ts` (partagees site + MCP). Doc : `docs/features/mcp-server.md`. Brouillon de l'article guide : `docs/articles/guide-mcp-afrocodeurs.md` (a publier par codescooper via le MCP, avec feu vert).
- Migration a appliquer en prod au deploiement : `20261202120000_api_tokens` (additive).

## Deploiement de main - 2 decembre 2026

- Production = `main` `b30fb97` (#103 a #110), image `afrocodeurs-web:main-b30fb97`, construite sur le VPS sans patch serveur (`/opt/afrocodeurs/main-b30fb97-20261202T073203Z`). Seul `afro-web` recree ; autres services inchanges.
- Sauvegarde avant bascule : `/opt/afrocodeurs/backups/main-b30fb97-20261202T075320Z` (dump 63 tables + SHA256, `compose.json`). Copie aussi `compose.json.before-main-b30fb97-20261202T075320Z`.
- Migrations Atlas appliquees : `20261201090000_solution_catalog_claims`, `20261201100000_solution_team_invitations`, `20261201110000_solution_claim_revision`.
- `TURNSTILE_SITE_KEY` ajoute au runtime (widget Cloudflare `afrocodeurs`, mode Managed). Secret inchange.
- Recette : `/api/health` ok (base ok), conteneur healthy sans redemarrage, journaux sans erreur. Routes publiques, Atlas (`/admin/atlas` -> connexion), kit IA, article, Constellation, flux membres, sitemap en 200 ; `/admin/downloads` 403 sans session. Formulaire d'inscription servi avec la cle publique ; widget Cloudflare affiche sans erreur de domaine (challenge non resolu dans le navigateur automatise).
- Inscription reelle validee en production par le proprietaire le 02/12 (enigme -> formulaire -> Turnstile accepte -> compte cree) : cle secrete et widget correspondent.
- Reste non verifie : livraison des e-mails transactionnels a une adresse externe (aucun domaine Resend verifie, `EMAIL_FROM` en `resend.dev`).
- Retour arriere : restaurer `compose.json` de la sauvegarde (image `afrocodeurs-kit:a0fa20a-preserved`) puis `docker compose -p awema-production -f compose.json up -d --no-deps afro-web`. Pas de rollback SQL (tables Atlas additives).

## Etat de production et ecart avec main - 1er decembre 2026

- Image web active depuis le 16/11 : `afrocodeurs-kit:a0fa20a-preserved` = main au merge #102 (`268fc5c`) + 2 commits `feat/member-connection-kit` + 4 correctifs inscription presents seulement sur le serveur (`/opt/afrocodeurs/kit-stage-20261116/production-preserved.patch`). Migration `20261116040000_member_sources` appliquee en production le 16/11.
- PR #102 (securite) fusionnee et deployee le 30/10. PR #104 (enigme), #105 (carte presences) et #107 (delai inscription) fusionnees mais **non deployees** (`/api/entry` -> 404 en production).
- Ecart corrige le 01/12 : PR #103 (4 correctifs inscription serveur, contenu verifie contre le patch) et PR #108 (kit membres) fusionnees dans main. main contient desormais tout ce qui tourne en production ; le patch serveur n'est plus necessaire pour la prochaine image.
- CI de main en echec apres ces fusions : audit de production (faille critique cross-spawn publiee entre-temps). PR #109 : Next 16.4.6 + cross-spawn 7.1.2 ; CI complete verte (tests, build, recette navigateur sur main combine). Restent 5 avis moderes glob/minimatch via les plugins de build Sentry (sous le seuil CI, mise a jour `@sentry/nextjs` a faire).
- Travail perdu retrouve : la PR #100 (catalogue Atlas, gestion verifiee) avait ete fusionnee dans la branche de #99 deja fusionnee ; jamais arrivee dans main ni en production (`/admin/atlas` 404, migrations absentes de la base de prod). PR #110 la reapplique sur main, migrations renommees `20261201090000/100000/110000` (additives, a appliquer avant le code).
- Prerequis du prochain deploiement : `TURNSTILE_SITE_KEY` absent de l'environnement runtime de production (seul le secret est present) ; avec #103, l'inscription se declare indisponible tant que la cle publique n'est pas renseignee. `/register` redirige actuellement vers `/construction`.
- Branches : 32 branches distantes deja fusionnees a supprimer (suppression a confirmer par le proprietaire). A garder : `codex/article-config-codex-capture-20261129` (1 commit non fusionne, capture d'article), `codex/constellation-admin-and-form-reliability` jusqu'a fusion de #110, `feat/kit-ia-download-tracking` (#106 fermee, variante non retenue).

## Kit « premier agent IA » - 25 novembre 2026

- Service de telechargement retenu : service Node separe `afrocodeurs-kit-downloads` sur KVM4 (image `afrocodeurs-kit-downloads:20261125-v2`, route Traefik prioritaire), sources dans `../vps-download-service/` (hors git). La PR #106 (variante Next integree) n'est pas deployee et peut etre fermee.
- En ligne : `/kits/premier-agent-ia`, suivi prive `/admin/downloads` et export CSV (ADMIN seulement, 403 sinon), evenements dans la table `KitDownloadEvent`, purge a 90 jours.
- Article publie : `/knowledge/votre-premier-agent-ia-avec-afrocodeurs-de-l-idee-aux-premiers-tests`. E-mail d'annonce envoye le 25/11 (256 Cci, sans piece jointe) ; un rejet confirme, autres livraisons non confirmees.
- Sources `../premier-agent-ia/` et `../vps-download-service/` non versionnees.

## Securisation prioritaire - 30 octobre 2026

- PR #102 : quotas Credentials partages, revocation des sessions et Web Push borne.
- Migration additive `20261030090000_auth_session_security`, avant le nouveau build.
- Anciennes sessions : reconnexion requise lors du deploiement.
- 324 tests locaux reussis, sans ignore, dont 53 nouveaux tests de securite.
- Build Next/TypeScript reussi ; recette HTTP isolee ajoutee a la CI.
- Aucun deploiement ; revue independante et CI requises avant fusion.

## Correctifs Constellation et mots-cles - 27 octobre 2026

- Branche dediee `codex/fix-constellation-keywords`, base main `15e540e` apres
  fusion #99. PR Atlas #100 non incluse ; changements AGENTS.md generes par Next
  laisses hors du correctif.
- Separateurs et doublons de mots-cles normalises, C accepte, limites explicites
  en francais. Recherche partielle sans accents sur texte public et besoins,
  ajoutee a la recherche globale avec filtre de publication et blocages.
- Edition versionnee ; une fiche deja publiee reste visible jusqu'a approbation
  de ses modifications. Refus sans retrait de l'ancienne presentation publique.
- Renouvellement des collaborations terminees avec delai et historique prive,
  controle de version des decisions et maintien des protections anti-abus.
- Migration additive preparee et appliquee sur deux bases locales isolees.
  Suite de 271 tests reussie sans tests ignores ; lint sans erreur (quatre
  avertissements preexistants). CI complete du commit `3e40149` reussie, y compris
  build et recette Chromium contre le build de production (execution 40599122597).
- PR #101 preparee : mots-cles, recherche, versions publiques et collaborations.
  Les premiers essais Chrome locaux ont ete perturbes par le disque plein ; ils
  ne sont pas presentes comme une recette locale complete. La recette CI passe.
- Documentation : `docs/CONSTELLATION-RELIABILITY.md`. Aucun deploiement effectue.

## Atlas des solutions - 26 octobre 2026

- Premiere version sur branche distincte `codex/atlas-catalog-claims`, reposant
  sur les ameliorations publiques de la PR #99. Fiches existantes enrichies :
  depot, secteur, etat, pays desservis, langues, ancrage declare et besoins.
- Filtres cumulables et licence open source verifiee uniquement par ADMIN avec
  motif. Changer le depot ou la licence annule la verification.
- Demande de gestion avec preuve et code personnel ; validation par un autre
  ADMIN, decision et droits journalises dans la meme transaction. Plusieurs
  gestionnaires possibles ; le referencement n'accorde aucun droit implicite.
- Edition reservee aux gestionnaires verifies et ADMIN, controle de version et
  conservation des saisies en cas d'erreur. Preuves non exposees publiquement.
- Migration additive preparee et appliquee sur deux bases locales isolees.
  Aucun deploiement ni changement de donnee de production. Perimetre et limites
  dans `docs/ATLAS-CATALOG.md` : invitations/transferts et OAuth restent a venir.
- Verification : suite de 288 tests reussie sans test ignore, puis trois tests
  supplementaires de confidentialite reussis ; TypeScript et build de production
  reussis dans le checkout propre. Lint sans erreur, quatre avertissements anciens.
- PR #100 ouverte en brouillon, empilee sur #99 : fusionner #99 d'abord puis
  recibler #100 vers main. Recette navigateur et production encore a effectuer.

## Decouverte publique et SEO - 26 octobre 2026

- Suite decouverte : page publique `/participer`, parcours de premiere contribution,
  lien dans le pied de page et sitemap. Plan editorial, partenariats, mesure
  respectueuse et actions externes documentes dans `docs/DISCOVERY-LAUNCH.md`.
- Controle apres deploiement disponible : `node scripts/check-public-discovery.mjs`.
  Aucun envoi communautaire, outil de tracking, validation Search Console/Bing ni
  deploiement realise par ce lot. Les actions externes restent explicitement ouvertes.
- Verification de ce lot : quatre tests du controle de deploiement et trois tests
  de rendu public reussis ; lint cible et `git diff --check` sans erreur.
  Le controle lui-meme est ajoute a la CI ; aucune recette production anticipee.

- Ajout a la PR #99, sur demande explicite : l'enigme ne concerne plus que l'inscription. Les pages publiques sont accessibles sans cookie ; les controles Auth.js et RBAC des espaces prives sont conserves. Apres resolution, redirection vers `/register`.
- Presentation publique `/a-propos`, accueil explicite, donnees structurees factuelles, metadata par rubrique/fiche, URL canoniques et image PNG de partage. Sitemap filtre selon la publication ; pages privees et formulaires hors indexation.
- Constellation lisible en HTML serveur avant JavaScript. Messages communautaires non charges pour les anonymes/non-membres ; filtre invalide de l'annuaire neutralise.
- Configuration Google/Bing et procedure apres deploiement dans `docs/SEO-DISCOVERY.md`. Aucune propriete externe verifiee ni indexation garantie. Changements non deployes.
- Commit SEO `292cbc7` : CI GitHub complete reussie (audit, migrations, bases d'integration, lint, tests et build), execution `40278336218`. Dix-sept tests SEO/publication cibles reussis localement et controle TypeScript reussi. La suite locale complete a rencontre des depassements de delai ; elle a ete arretee, ainsi que le build local redondant apres validation de la CI. Ces interruptions ne sont pas presentees comme des succes locaux.

## Fiabilite des formulaires et droits Constellation - 26 octobre 2026

- En branche de revue : auto-validation Constellation reservee aux ADMIN, restriction maintenue pour les moderateurs sur leur propre fiche. Decisions journalisees dans la transaction ; version et statut PENDING toujours controles.
- Protection commune des saisies dans 35 surfaces de formulaire, sans stockage persistant des brouillons ou mots de passe. Commentaires generiques avec messages de refus explicites ; confirmation d'enregistrement des modifications de contenu.
- Dependances verrouillees : Zod 4.6.7 et fast-uri 3.1.9. CI renforcee pour bloquer les alertes elevees et activer les tests PostgreSQL jusque-la ignores faute de bases dediees.
- Verification sur installation propre : 240 tests reussis sans tests ignores, 31 migrations appliquees a chacune des deux bases PostgreSQL isolees, build Next/TypeScript reussi, lint sans erreur (quatre avertissements preexistants). `npm ci` ne signale aucune vulnerabilite. Audit et limites dans `docs/PLATFORM-RELIABILITY-AUDIT.md`.
- PR #99 preparee : `https://github.com/codescooper/afrocodeurs/pull/99`. Revue independante et CI requises ; protections de branche conservees.
- Aucun nouveau deploiement de ces changements, aucune nouvelle migration. L'ancien depot Git local n'etant plus disponible, correctifs recuperes dans `C:/Users/BEJ technologie/.codex/worktrees/afrocodeurs-recovery` depuis une copie propre de main.

## Recette mentorat de la PR #98 - 23 octobre 2026

- Fusion `5eeba3e` deployee : image `afrocodeurs-web:chat-presence-5eeba3e-20261023t093639z`. Sauvegarde dans `/opt/afrocodeurs/backups/chat-presence-20261023T093639Z`. Aucun changement de schema requis ; application et base ok apres bascule.
- Chrome en production : soumission avec sujet trop court refusee en francais ; titre, description, langues, disponibilite, capacite 3 et case decochee conserves. Aucune offre de test publiee.

## Annuaire du chat et fermeture des bulles - 23 octobre 2026

- PR #97 fusionnee (`f2ad4c4`) et deployee : image `afrocodeurs-web:chat-presence-f2ad4c4-20261023t083850z`, migration `20261023060000_add_chat_presence` appliquee. Application et base ok, conteneur healthy. Sauvegarde dans `/opt/afrocodeurs/backups/chat-presence-20261023T083850Z` ; patch inscription et volumes preserves.
- Recette Chrome production : panneau Chat, recherche, compte dedie A en ligne et B hors ligne, fermeture de bulle conservee apres rechargement, reouverture via recents, general ouvert sans quitter la page et brouillon conserve pendant navigation vers Ressources. Brouillon efface sans envoi.
- Nouvelle recette HTTP production A/B : authentification, envoi/reponse, reception incrementale, non-lus et lecture reussis ; comptes de test desactives ensuite.
- Correctif mentorat prepare separement : saisies conservees apres rejet serveur (offre et demande), erreurs de validation en francais. 22 tests cibles, TypeScript et lint cibles reussis ; pas encore deploye.

- Test reel en production avec deux comptes USER dedies et authentification normale : envoi A/B, reponse B/A, reception incrementale, compteur non lu et lecture valides. Aucun membre reel sollicite ; acces des comptes de test desactive en fin de recette.
- Bouton Chat ouvrant general, membres en ligne et hors ligne ; recherche et pagination. Discussion compacte accessible aussi pour un membre hors ligne, sans message envoye au simple clic. Recents repliables pour retrouver les groupes et salons masques.
- Croix des bulles et fenetres : masque sans supprimer les conversations ; fermeture conservee dans cet onglet, nouvelle bulle seulement pour nouveau message entrant non lu ou ouverture volontaire.
- Presence limitee a l'activite d'un onglet visible ; signal toutes les 30 s et expiration a deux minutes. Ni email ni heure exacte d'activite exposes par l'annuaire ; pas de geolocalisation.
- Migration additive `ChatPresence` testee avec les 31 migrations sur deux bases PostgreSQL locales isolees. 206 tests passent sans tests ignores ; build Next/TypeScript et lint cible reussis.
- Documentation : `docs/CHAT-PRESENCE.md`. La recette initiale avant fusion a ete completee par les controles production decrits ci-dessus.

## Deploiement verifie - 23 octobre 2026

- PR #96 fusionnee ; SHA `96894eb` deploye avec les correctifs d'inscription serveur preserves. Image `afrocodeurs-web:chat-overlays-96894eb-20261023t032242z`.
- Sauvegardes base/configuration/patch inscription dans `/opt/afrocodeurs/backups/chat-overlays-20261023T032242Z`. Migration additive mentorat appliquee ; volumes conserves.
- Port interne 3000 et mapping hote 14190 adaptes. La cible Traefik externe pointait encore vers 4190 : erreur 502 transitoire corrigee par mise a jour du seul upstream AfroCodeurs, sauvegarde du proxy incluse.
- Controle final : conteneur healthy, HTTP public 200, application/base ok ; aucun message Error/bad port/PrismaClientKnownRequestError dans les logs du nouveau web pendant la recette.
- Recette Chrome connectee en production : recherche de membres opaque en clair/sombre, photo Dylan chargee, six photos communautaires chargees, menus utilisateur/mobile opaques, logo existant 1254x1254 lisible avec la session autorisee.
- Fenetres privee/generale/communautaire ouvertes sans navigation ; brouillon communautaire conserve apres navigation vers Ressources et reduction/reouverture ; ouverture page complete et ancien lien communautaire fonctionnels. Brouillon de test efface, aucun message reel envoye.
- Les trois recents du compte teste n'ont pas de photo : initiales contrastees affichees, pas de photo inventee. La recette ne couvre pas l'envoi reel entre deux comptes.

## Surfaces superposees - 23 octobre 2026

- Cause mesuree dans Chrome sur la recherche de membres en production : fond `rgba(0, 0, 0, 0)` ; tokens `popover` absents du theme.
- Correction globale des couleurs popover/texte, liees aux cartes opaques en clair/sombre/systeme. Menus utilisateur/mobile et sous-menus beneficient du meme correctif. Recherche des membres bornee en hauteur et deroulante.
- Inventaire des dialogues, infobulles, notifications, dock, voiles et barres fixes dans `docs/OVERLAY-AUDIT.md`. Transparences intentionnelles preservees.
- Banc local avec le vrai CSS Tailwind : sept familles verifiees dans Chrome en clair/sombre et mobile 390 px ; aucune surface transparente ni debordement horizontal. Les parcours metier complets restent a verifier apres deploiement.
- Tests du theme et du CSS compile ajoutes : suite de 176 tests reussie puis cas sombre systeme supplementaire valide ; 15 tests PostgreSQL ignores localement. Build Next/TypeScript et lint cible reussis. Aucun deploiement effectue.

## Messagerie persistante - 23 octobre 2026

- Production inspectee en lecture seule : image web encore `constellation-button-2026dd4-20261020t223351z`, anterieure aux corrections fusionnees ; 25 comptes disposent d'une image. Aucune photo remplacee ou inventee.
- Bulles transformees en boutons : fenetre compacte, reduction conservant le brouillon, fermeture explicite et lien vers la page complete. Etat dans le layout racine, conserve pendant la navigation Next ; pas de stockage des messages ou brouillons dans le navigateur.
- Recents tries par date du dernier message, conversations vides exclues, salons communautaires lies a leur URL canonique. Anciennes URL `/messages/community-chat-*` redirigees seulement pour les membres autorises.
- Polling suspendu pour les fenetres reduites, discussion inaccessible retiree, brouillon conserve en cas d'echec reseau a l'envoi, photos affichees aussi dans les messages.
- 173 tests passent, dont les tests DOM du dock et des autorisations/recents ; 15 tests PostgreSQL ignores faute de base isolee. Build Next/TypeScript et lint cible reussis. PR #95 ouverte. Recette navigateur connectee et deploiement encore requis ; aucun deploiement effectue.

## Securite et CI - 23 octobre 2026

- PR #94 : branche actualisee avec `main`, sans rebase force ni contournement des protections.
- Next et ESLint Next 16.4.2 ; Sentry 10.76.2 ; Prisma/Client/adaptateur PostgreSQL 7.10.1 ; Vitest 4.1.12 et Vite 8.3.5 dans le lockfile.
- Audit production : zero vulnerabilite signalee. Audit complet : cinq alertes elevees de la chaine ESLint/fast-glob/micromatch/braces, sans correctif compatible propose ; aucune retrogradation majeure forcee.
- Healthcheck CI explicite : `pg_isready -U afrocodeurs -d afrocodeurs -h 127.0.0.1`. Test de regression ajoute ; audit bloquant et revue obligatoire conserves.
- 165 tests passent ; 15 tests PostgreSQL non executes localement faute de base isolee active. Lint sans erreur (quatre avertissements existants), build Next/TypeScript reussi. CI relancee au push ; aucun deploiement.

## Fiabilisation Constellation - 22 octobre 2026

- PR #91 fusionnee ; son deploiement durable reste a verifier. Aucun deploiement effectue dans ce lot.
- PR avatars : le dock utilise maintenant une vraie image de taille fixe, avec initiales contrastees si absente ou inaccessible. Le compteur sort du cercle sans etre rogne.
- Formulaire de fiche et messages de collaboration conserves apres une erreur serveur ; double envoi bloque apres succes. Le test DOM a reproduit puis valide la correction des selections remises a zero.
- Partage public affiche uniquement pour les fiches publiees, sans modifier les droits de moderation.
- Port interne Docker change de 4190 (bloque par Fetch) a 3000. Adaptation du compose externe de production indispensable : procedure et retour arriere dans `docs/CONSTELLATION-DEPLOY-FIXES.md`.
- 138 tests passes (suite de 137 puis test du dock), lint cible et build de production Next/TypeScript reussis. Neuf tests PostgreSQL non executes : cluster temporaire local incomplet (`pg_notify` absent). Recette navigateur et production encore requises.
## Correction CI mentorat - 22 octobre 2026

- PR #88 : deux accolades perdues lors de l'integration Constellation restaurees dans `resolveReportTarget` et `hideTarget`. Retour explicite apres annulation d'une demande de mentorat.
- Lint complet : aucune erreur, quatre avertissements preexistants conserves. Trois tests de regression couvrent la resolution d'une demande, son annulation et la suspension independante d'une fiche Constellation.
- 152 tests passent, 15 tests PostgreSQL non executes faute de base isolee active. Build de production et TypeScript reussis ; aucun deploiement.

## Livraison Constellation - 21 octobre 2026

- PR #89 puis correctif #90 fusionnes ; version `2026dd4` deployee. Migration Constellation appliquee, sauvegarde prealable disponible, medias et correctifs d'inscription preserves.
- Build de production et CI reussis. Controle HTTP : application et base `ok`.
- Recette navigateur en production : les deux boutons "Presenter ma realisation" ouvrent `/constellation/new` avec le formulaire visible, sans 404.
- Annonce publiee dans les nouveautes du site avec le mecanisme de notification des membres ; invitation envoyee et distribuee dans le groupe WhatsApp AfroCodeurs.org.
- Aucun envoi email de masse, aucune annonce Discord effectuee. Aucun exemple fictif ajoute en production. Le portail de construction reste actif pour les nouveaux visiteurs.
- La beta attend les premieres fiches pour la moderation independante et les premiers retours reels. Les scenarios de collaboration ont ete testes sur base isolee ; aucun echange fictif entre membres reels n'a ete cree pour la recette de production.

## Correctif images - 21 octobre 2026

- Fiche La Ruche Digitale AwemA soumise sous @codescooper avec logo et capture ; validation independante encore requise.
- Diagnostic : fichiers presents sur le volume persistant mais nouvelles URL `/uploads` en 404, car absentes du manifeste public de build Next. Route de lecture runtime ajoutee avec types limites, controle du chemin reel et protection contre les liens symboliques sortants ; portail de construction inchange.
- Avatars de session recharges depuis la base sans reintroduire l'image dans le JWT ; affichage ajoute a la sidebar et URL CSS correctement delimitee.
- Remise en service provisoire : redemarrage du seul web, logo existant a nouveau visible et fichier charge dans le navigateur, sante application/base HTTP OK. Aucun fichier perdu ni nouvel upload requis.
- 126 tests passes, neuf tests PostgreSQL non executes faute de base de test active. Lint cible et build Next/TypeScript reussis sans avertissement de tracage des fichiers runtime. Correctif durable non deploye, en attente de revue et fusion.

## Lot issues - 19 octobre 2026

- Six issues ouvertes inspectees, aucune PR ouverte au moment du triage.
- #28 : partage WhatsApp, partage natif et copie du lien ajoutes a sept types de pages publiques. Notifications WhatsApp non implementees : issue a conserver ouverte.
- Coordination des propositions anglaises (#25) et Meilisearch (#32/#63) preservee ; details et criteres dans `docs/TRIAGE-ISSUES-2026-10-19.md`.
- #27 : activation OAuth insuffisante sans gestion du pseudo obligatoire et verification de la liaison des comptes.
- Neuf alertes npm audit sur le lockfile existant, a traiter dans un lot separe sans mise a jour forcee.
- Verification initiale du lot : TypeScript, lint cible et build Next.js 16.4 verts. Revue #86 : detection des annulations de partage sans dependance au prototype Error corrigee ; 81 tests passent. Validation interactive mobile/ordinateur encore a effectuer.
- PR #86 fusionnee par le mainteneur puis deployee le 19 octobre. Controles publics application/base et livraison des bundles reussis ; correctifs d'inscription preserves. Test interactif mobile encore a faire.

## Lot OAuth #27 - 19 octobre 2026

- Connexion/inscription : boutons Google et GitHub uniquement si une paire complete de cles est configuree. Variables historiques et noms Auth.js standards acceptes sans melanger les paires.
- Adaptateur : creation du pseudo obligatoire, email normalise, collisions de pseudo bornees et aucune fusion d'email automatique.
- Comptes existants : liaison explicite dans les parametres apres confirmation email ; controle egalement au callback. Login GitHub sauvegarde apres creation/connexion reussie.
- Aucun changement du formulaire anti-robot d'inscription ni du schema de base. Documentation de configuration et recette : `docs/OAUTH.md`.
- 105 tests, TypeScript, lint cible et build de production passent. Smoke HTTP du build standalone avec identifiants fictifs : trois providers declares, callbacks conformes, secrets absents de la reponse et gate construction preservee. Serveur de test arrete apres verification.
- PR #87 fusionnee puis deployee le 19 octobre. Google/GitHub ne sont pas configures : boutons masques, recette reelle encore necessaire ; ne pas clore #27 avant ces validations.

## Lot mentorat #26 - 19 octobre 2026

- Annuaire, offres avec sujets/langues/disponibilites/capacite et espace prive de demandes/suivis.
- Acceptation/refus, annulation/fin, pause, blocage propre au mentorat et signalements a la moderation. Motivations non publiques ; aucune coordonnee privee affichee.
- Capacite et decisions protegees par transactions Serializable. Notifications internes atomiques, push apres commit et preferences Social respectees.
- Migration additive testee sur un PostgreSQL temporaire distinct ; 134 tests passent avec six integrations reelles, dont doubles demandes et acceptations concurrentes. Recette navigateur mobile avec comptes fictifs reussie.
- Aucun deploiement ni migration de production. Procedure et limites dans `docs/MENTORSHIP.md`. Web Push reel et grand ecran encore a verifier ; ecart historique BrandSettings.updatedAt laisse intact.

## Lot Constellation - 20 octobre 2026

- Catalogue de realisations deployees separe des projets open source GitHub : nuee de bulles, drapeaux locaux, recherche pays/secteur, vue liste et fiches en overlay partageables.
- Depot par membres verifies, validation independante par moderation, modification remise en attente, signalement et suspension. Aucun envoi de masse aux membres.
- Commentaires, propositions privees, decisions notifiees et blocage bidirectionnel propres a Constellation. Messagerie existante accessible apres acceptation.
- Migration additive testee sur base PostgreSQL locale isolee. Documentation : `docs/CONSTELLATION.md`.
- Verification finale : 127 tests passes, dont neuf tests PostgreSQL ; lint cible et build Next.js 16.4 (TypeScript inclus) reussis.
- Recette navigateur : ordinateur 1440px et mobile 390px, aucune collision des 18 bulles ; filtres conserves au retour de l'overlay, URL directe sans modale, vue liste fonctionnelle. Debordement de l'en-tete mobile corrige.
- Limites : une proposition par membre/realisation ; pas de preuve automatique de propriete du domaine ni interface de remise en ligne apres suspension. Recette complete des formulaires connectes encore a effectuer.
- Non deploye. PR mentorat #88 toujours ouverte et distincte de ce lot.
- Livraison demandee : PR #89 verte en CI, mais approbation independante obligatoire avant fusion. Correctif de concurrence a l'ouverture des discussions ajoute avec trois tests de regression ; annonce communautaire retenue jusqu'au controle de production.
- PR #89 fusionnee puis deployee avec migration additive et sauvegarde prealable. Correctifs d'inscription existants preserves. Application et base confirment leur sante via HTTP.
- Recette en production : page Constellation et formulaire direct accessibles, mais le bouton de creation en navigation Next est intercepte comme un slug et produit une 404. Correctif par navigation documentaire propose ; annonce non envoyee tant que ce point n'est pas livre.

## 🎯 Phase

**Pré-lancement public** : la plateforme est en ligne et techniquement stable, mais l'email transactionnel et l'identité légale de l'éditeur bloquent encore un lancement public sans restriction.

## ✅ Fait

- [x] Navigation publique passée en **sidebar verticale** (desktop) : `components/layout/site-sidebar.tsx` + `site-sidebar-nav.tsx`, liens avec icônes et état actif, section utilisateur (Connexion/Rejoindre ou @username + Déconnexion) centrée et en pleine largeur en bas de la sidebar. Header horizontal supprimé (`main-nav.tsx`), `SiteHeader` allégé en en-tête compact mobile (`md:hidden`), `NotificationBell` gagne une prop `align`. Vérifié : lint + build + 54/54 tests Vitest + rendu HTTP 200 des pages publiques.
- [x] Production sur VPS KVM4 (compose `awema-production`) avec PostgreSQL : `https://afrocodeurs.org` (l'ancienne URL Railway renvoie 404 depuis la migration).
- [x] Accueil, `robots.txt`, `sitemap.xml`, pages légales et API PoW vérifiés en HTTP 200 le 2026-07-15.
- [x] PoW actif en production (`POW_ENABLED=true`, widget client actif, difficulté 20) et Turnstile configuré.
- [x] Secret des crons renouvelé avec 32 octets aléatoires et synchronisé entre Railway et GitHub Actions.
- [x] Digest hebdomadaire et synchronisation des roadmaps exécutés avec succès via GitHub Actions (run `29426770349`).
- [x] Validation locale verte : ESLint, build Next.js 16.2.7 et 36/36 tests Vitest.
- [x] Hébergeur Railway renseigné dans les mentions légales à partir de ses informations officielles.
- [x] Avertissement de dépréciation Sentry supprimé de la configuration du build.
- [x] Page détail communauté : rangée d'avatars empilés `MembersRow` (tooltip, badge « +N », modale liste complète) ; shadcn `dialog`/`tooltip` ajoutés ; vérifié en dev le 2026-08-06 (tsc, ESLint, 40/40 Vitest, captures navigateur).

## 🚧 En cours / À faire

- [ ] Configurer un domaine d'envoi et le vérifier dans Resend ; aucun domaine n'est actuellement enregistré et `EMAIL_FROM` utilise `resend.dev`.
- [ ] Tester en production la réception de l'email d'inscription, de vérification et de réinitialisation avec une adresse externe.
- [ ] Renseigner l'identité/statut/adresse de l'éditeur, le directeur de publication et le droit applicable dans les pages légales.
- [ ] Confirmer que `contact@`, `privacy@`, `abuse@` et `conduct@` routent vers de vraies boîtes (le domaine `afrocodeurs.org` resout et sert la production).
- [ ] Confirmer la rotation des clés Resend et Turnstile précédemment exposées ; seule la rotation de `CRON_SECRET` est vérifiée ici.
- [ ] Configurer VAPID et tester Web Push de bout en bout si cette fonction doit faire partie du lancement.
- [ ] Configurer un stockage objet S3 avant de promouvoir l'upload de médias en production.
- [ ] Activer Sentry avant le lancement public, ou formaliser la surveillance des journaux Docker sur KVM4 comme solution temporaire.

## ⏭️ Prochaine action

**Choisir avec le proprietaire les actions du bilan du 5/12 : relance du forum et de l'agenda, et parcours de verification d'e-mail (70 membres sur 268 non verifies), sans envoi d'e-mail sans son accord.**

## ⚠️ Risques

- Sans domaine Resend vérifié, les emails transactionnels ne sont pas livrables à tous : inscription, vérification et récupération de compte sont dégradées.
- Les mentions légales restent incomplètes tant que l'identité de l'éditeur et du directeur de publication n'est pas fournie.
- Les médias televerses sont sur le disque de KVM4 (inclus dans la sauvegarde quotidienne), pas sur un stockage objet ; Web Push, Sentry et OAuth sont inactifs faute de configuration.

## 🚦 Verdict de lancement

**GO pour une bêta contrôlée. NO-GO pour un lancement public large** tant que l'email transactionnel et les mentions légales ne sont pas finalisés.

## 🧱 Stack & structure

Next.js 16.4.6 (App Router) + React 19, Auth.js v5, Prisma 7/PostgreSQL, Vitest, Docker sur le VPS KVM4 (Traefik/Coolify) et GitHub Actions ; sauvegardes chiffrees copiees sur Cloudflare R2. Architecture modulaire `features/<domaine>/`, Server Actions protégées par les gardes centralisées de `lib/guard.ts`.
