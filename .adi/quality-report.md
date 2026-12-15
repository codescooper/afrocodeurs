# Rapport qualité

## Carte des presences - 12 novembre 2026

Evolution fonctionnelle ciblee, direction graphique existante conservee. Commit
9842022 : filtre temporel retire, regroupement anonyme conserve, retrait volontaire.
Quatre tests API/interface passent, TypeScript et lint cible passent. Pas de nouvelle
dependance, pas de recette visuelle navigateur reel ni de verification production.
La carte ne compte pas des comptes membres uniques : points anonymes par navigateur.

## Entree communautaire - 6 novembre 2026

Candidate PR #104, commit 482f1c7. Direction approuvee dans decision.md, pas de refonte
globale ni de nouvelle dependance. CI 42160900866 : 338 tests passes, zero ignore,
lint/build/audit production et recettes navigateur Constellation/securite/entree verts.
Sept groupes de controles pour l'entree et captures quatre largeurs inspectees.
Gate experience valide sur les parcours couverts ; gate release candidate valide,
pas de validation production ni de deploiement. Revue independante requise.
Limites : Chrome CI, pas de lecteur d'ecran complet, appareil physique ou email reel.
PR #103 distincte a livrer avant cette entree pour la correction de l'inscription.
Trois avertissements lint historiques auth-token et avertissement upload-artifact
Node20 presents sans echec. Les notes historiques ci-dessous restent hors de ce lot.

## Périmètre, build, date et environnement

30 octobre 2026, PR #102, commit 1657a0a. Correction de securite, pas une refonte.
UX touchee : confirmation du changement de mot de passe et refus d'abonnement push.
Direction, composants et classes existants conserves. Aucun kit QA installe.

Preuves locales : 324 tests sans ignore, dont 53 nouveaux controles de securite ;
build Next/TypeScript et lint cible reussis. Quatre avertissements globaux historiques.
Serveur HTTP local bloque par l'environnement ; recette HTTP reussie en CI sur
1657a0a : https://github.com/codescooper/afrocodeurs/actions/runs/41004838738.
Confirmation du changement de mot de passe verifiee par son role de statut dans
Chromium ; preuve capturee dans l'artefact de recette. Gate Release valide seulement
sur le perimetre fonctionnel et securite teste, pas comme audit global du site.
Pas d'audit visuel global, clavier complet ou technologie d'assistance pour ce lot.

| Gate | Statut | Preuves | Limites |
|---|---|---|---|
| Strategy | Non évalué | | |
| Creative | Non évalué | | |
| Experience | Non évalué | | |
| Release | Non évalué | | |

## Grille argumentée (25 / 25 / 20 / 10 / 10 / 10)

Non évaluée.

## Tests exécutés et résultats

## Tests non exécutés

## Blocages, corrections et retests

## Décision de livraison et validations

### Audit global du 30 octobre 2026

Audit seul, sans livraison. Rapport : `audit/full-20261030/REPORT.md`.
70 visites page/ecran et 44 scans axe, plus controles HTTP, configuration et donnees
en lecture seule. 298 tests passes et 26 ignores dans cette execution locale ;
zero avis npm audit. Blocage inscription constate, contrastes et reflow non conformes
sur les parcours cites : aucune validation globale de Release. Le gate du lot
securite PR #102 ne constitue pas un GO global pour la plateforme.
Pas de note studio arbitraire ; lecteur d'ecran, mobiles physiques, restauration,
charge et matrice authentifiee exhaustive non executes.

### C01 - Candidate PR #103

Commit 18c4a08, CI https://github.com/codescooper/afrocodeurs/actions/runs/41092117807 :
352 tests passes, zero ignore ; lint/build et recettes navigateur vertes, controles
GitGuardian passes. Huit assertions de parcours inscription, 4 largeurs et clavier
de base ; captures finales examinees. Les tests Constellation et securite existants
restent verts. Aucun kit QA installe ni changement de direction graphique.
Candidate prete pour revue independante, pas de livraison ni de GO global du site.
Au deploiement, renseigner/verifier la paire Turnstile runtime puis refaire une
recette avec une adresse autorisee. Pas de reception email externe, Safari/Android
physique ou lecture d'ecran annonces comme testes. Pas de migration pour C01.
