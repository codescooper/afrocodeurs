# Revue UX

## Entree communautaire - 6 novembre 2026

Direction utilisateur validee dans decision.md. PR #104, commit 482f1c7.
Deux voies explicites : resoudre pour s'inscrire, ou visiter librement avec preference
90 jours. Pas de gate sur les liens publics ni pour les membres connectes.
Indices sans reinitialisation, choix visiteur reessayable en cas de panne, Echap,
retour de focus vers le titre d'accueil et absence de musique automatique.
CI 42160900866 : sept groupes navigateur passes, dont retour a l'accueil en cache,
resolution reelle jusqu'au formulaire et reduced-motion. Comptes isoles nettoyes.
Pas de creation de compte dans cette recette : le parcours C01 releve de la PR #103.
Pas de test lecteur d'ecran complet ni de recette sur telephone physique.

## Scénarios prioritaires

Correction mineure PR #102 : apres changement valide du mot de passe, les anciennes
sessions sont revoquees, le navigateur courant revient a /login?passwordChanged=1
et voit une confirmation de statut lui demandant de se reconnecter.
Si le serveur refuse un abonnement push, le bouton montre une erreur et ne marque
pas l'abonnement comme actif. Aucun changement de navigation generale.

## Architecture, navigation et wireframes

## Formulaires et états

## Mobile et clavier

## Hypothèses, tests utilisateurs et limites

Tests locaux cibles et recette HTTP en CI ; aucun participant utilisateur observe,
aucun nouveau consentement de direction artistique necessaire pour ce changement.

## Défauts, preuves et retests

Audit du 30 octobre : voir `audit/full-20261030/REPORT.md`. Inscription bloquee
sur deux essais navigateur ; aucun compte cree. Overlay Constellation opaque,
focus initial interne et fermeture Echap verifies sur mobile. Pas de nouvelle
recette authentifiee a deux comptes ni de test lecteur d'ecran pour cet audit.

## Correction C01 - PR #103

Commit 18c4a08, CI 41092117807 : parcours inscription complet reussi sur base isolee,
vraie enigme et vrai worker PoW, CAPTCHA officiel dummy. Coupure du script puis
retry, refus de preuve manquante, champs conserves apres erreur metier, creation,
consommation du lien email et connexion depuis un second contexte verifies.
Bouton mobile auparavant recouvert par le bandeau cookies : bug reproduit en CI,
espace dynamique maintenant reserve sans masquer le bandeau dans le test.
Ordre clavier de base et absence de debordement sur 4 largeurs verifies.
Reception en boite externe, lecteur d'ecran complet et mobiles physiques non testes.
