# Reprendre et verifier sans IA

[Accueil](README.md) | [Decisions](01-bilan-decisions.md)

## Architecture pratique

Next.js App Router sert les pages depuis app/. Les modules features/ regroupent les
actions serveur, formulaires et logique metier. Prisma decrit les tables dans
prisma/schema.prisma ; la connexion PostgreSQL passe par lib/db.ts et PrismaPg.
Auth.js gere les sessions ; lib/permissions.ts porte les permissions metier.
Le navigateur ne doit recevoir aucune cle privee, mot de passe ou URL de base.

Pour la carte, lire dans cet ordre :

1. app/api/presence/route.ts : GET agrege, POST enregistre, DELETE retire.
2. prisma/schema.prisma, modele PresencePoint : visitorKey unique, latitude,
   longitude, firstSeen et lastSeen. Le token du navigateur est hache en base.
3. components/presence/africa-presence-map.tsx : polling 30 s, partage 60 s apres accord,
   projection, compteurs et retrait ; lib/africa-projection.ts pour la projection.
4. test/presence-map-history.test.ts et test/presence-map-ui.test.ts.

Pour l'entree : app/construction/, lib/community-entry.ts et proxy.ts.
Pour C01 : prendre la branche #103 avant de chercher lib/signup-config.ts et
features/auth/register-form.tsx. Ne pas copier des fichiers de branches au hasard.

## Installer sur une autre machine

Prerequis : Git, Node 22 compatible avec le lockfile et PostgreSQL local. Les
commandes suivantes sont une procedure proposee, non executee pendant cette note.

```powershell
git clone https://github.com/codescooper/afrocodeurs.git
Set-Location afrocodeurs
git status --short
git fetch origin
git switch codex/presence-all-time
node --version
npm ci
```

Sur une copie existante, lire git status avant tout changement de branche ; ne pas
ecraser les travaux locaux. Lire AGENTS.md et STATUS.md. Copier .env.example en .env
sur la nouvelle machine seulement, puis renseigner les secrets depuis le gestionnaire
autorise, jamais depuis ce chat. DATABASE_URL doit viser une base de developpement.
Le port historique 5433 evitait un autre PostgreSQL sur 5432 : verifier, ne pas supposer.

```powershell
npx prisma generate
npx prisma migrate status
```

La generation doit reussir. migrate status annonce migrations appliquees ou en attente.
Appliquer les migrations seulement apres verification de la base cible ; une commande
de migration modifie la base. Ne jamais utiliser une URL de production pour tester.

## Tests reproductibles

```powershell
npx vitest run test/presence-map-history.test.ts test/presence-map-ui.test.ts
npx eslint app/api/presence/route.ts components/presence/africa-presence-map.tsx test/presence-map-history.test.ts test/presence-map-ui.test.ts
npx tsc --noEmit --incremental false
npm test
npm run build
```

Attendu du premier : quatre tests passes. Les suivants doivent sortir avec code 0.
La suite complete locale peut ignorer des integrations si les bases isolees ne sont
pas configurees : noter passes ET ignores, ne pas annoncer equivalence avec la CI.
Un build reussi ne prouve ni la reception email, ni la validite des cles production.

En developpement autorise : npm run dev -- --port 3000, puis ouvrir localhost:3000.
Si le port est occupe, en choisir un autre. Aucun serveur n'a ete lance pour cette
capitalisation ; les precedents blocages locaux restent a respecter.

## Recette manuelle de la carte

Sur un environnement de test, pas sur les comptes de vrais membres :

1. Sans autoriser la localisation, verifier que les points publics sont visibles.
2. Autoriser le partage : apparition verte, position arrondie, aucune identite exposee.
3. Dans la base de test seulement, utiliser un point ancien de plus de 30 jours :
   il doit rester dans GET /api/presence et apparaitre gris.
4. Verifier un groupe melangeant anciens/recents : total correct et deux nombres
   dans le titre du marqueur ; il reste vert si au moins un partage est recent.
5. Retirer sa position : le point du navigateur courant disparait, les autres restent.
6. Attendre au moins 60 secondes : aucun heartbeat ne doit recreer le point retire.
7. Verifier mobile, tablette, bureau et clavier ; les nouveaux textes doivent tenir.

Les tests UI sous jsdom simulent un DOM, pas un vrai navigateur : ils ne valident pas
le rendu visuel ni l'autorisation GPS native. Cette recette visuelle reste a faire.

## GitHub, revue et livraison

```powershell
gh pr list --state open
gh pr checks 103
gh pr checks 105
gh run view 43302377917
git diff --check
```

Si gh n'est pas installe, ouvrir les liens du README dans GitHub. CI signifie tests
automatiques, PR signifie proposition de fusion. Une CI verte ne remplace pas la
revue ; une PR fusionnee ne prouve pas son deploiement. Ne pas bypasser les regles.

La branche #105 vient de main avec #104, pas de #103. Avant livraison combinee,
mettre les branches a jour et executer ensemble les recettes inscription et entree.
Dans .github/workflows/ci.yml, Chrome controle doit correspondre a QA_BROWSER=chrome ;
ne pas perdre une des recettes en resolvant un conflit.

Pas de commande de deploiement universelle dans cette note : la cible actuelle doit
etre confirmee. Avant toute livraison autorisee : sauvegarde base/medias/configuration,
SHA exact, verification des migrations, rollback documente et recette de sante.
Ni #104 ni #105 n'ajoutent de migration ; C01 #103 non plus selon son historique.
Les cles Turnstile client/serveur doivent correspondre au runtime. Ne jamais utiliser
les cles dummy CI en production. Apres livraison : enigme, visite libre, inscription,
reconnexion, carte, retrait et absence de regression des sessions.

## Risques et suites a ne pas oublier

- All-time signifie tous les points conserves, pas des positions effacees recuperables.
- Consentement/conservation : les anciens textes annoncaient 30 jours. Informer les
  utilisateurs du changement et faire valider le traitement des anciens points avant
  d'en deduire une autorisation indefinie ; validation juridique non realisee ici.
- GET charge tous les points en memoire : surveiller croissance et envisager une
  aggregation SQL si le volume augmente. Ne pas ajouter une limite qui cache l'histoire.
- Cookie expire/efface : retrait automatique des points non rattachables non resolu.
- Carte limitee a l'Afrique ; diaspora et comptes membres geolocalises sont des
  evolutions distinctes, a cadrer sans localisation implicite.
- Aucun nouvel audit securite global, test Safari, boite email reelle ou inspection
  production aujourd'hui. La liste de dettes historique reste dans STATUS et audit/.

## Rituel de fin de session

Noter ce qui est effectivement teste, ce qui est seulement propose, le SHA/la CI,
les limites et une seule prochaine action dans STATUS.md. Pour une passation plus
longue, ajouter un nouveau dossier date ici plutot que reecrire les anciennes preuves.
