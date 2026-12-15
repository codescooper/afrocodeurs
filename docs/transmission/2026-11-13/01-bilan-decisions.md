# Bilan et decisions

[Accueil](README.md) | [Reprise technique](02-reprise-sans-ia.md)

## Vision et vocabulaire

AfroCodeurs relie une communaute tech panafricaine, des problemes concrets et des
personnes capables de contribuer. La valeur attendue n'est pas seulement de lire :
presenter une realisation, trouver de l'aide, contribuer et revenir discuter.

- **Projets** : depots et contributions open source, roadmaps issues de GitHub.
- **Constellation** : realisations deployees des membres, y compris non open source ;
  recherche par pays/secteur/mots-cles, fiche, commentaires et collaborations.
- **Atlas** : catalogue de solutions, avec parcours de revendication des fiches.
- **Carte de presence** : zones approximatives partagees volontairement ; ce n'est
  ni une liste des comptes, ni une mesure exacte du nombre de membres.

## Livraisons rapportees dans la conversation

Resultats historiques, non reaudites aujourd'hui : socle communautaire, reputation,
notifications et Web Push, preferences, email, moderation, mentorat, chat persistant,
contenu fondateur et outils OSS (README, contribution, CI et runner portable).
Les demandes comprenaient aussi l'accueil WhatsApp et la reception email : leur
configuration externe actuelle n'a pas ete verifiee pendant cette capitalisation.

Les derniers lots documentes portent sur Constellation, la conservation des champs
des formulaires, les overlays opaques, les sessions/push et l'inscription anti-bot.
Les audits complets historiques restent des listes de risques, pas des attestations
que toute la plateforme est corrigee ou sure aujourd'hui.

## Decisions recentes et raisons

### Inscription fiable, PR #103

La configuration publique Turnstile et PoW doit etre fournie au runtime : une image
construite sans cle publique ne doit pas condamner les inscriptions en production.
Turnstile est la verification anti-robot Cloudflare ; PoW est un petit calcul local
effectue dans un Worker pour ne pas bloquer l'interface.

Les saisies sont conservees apres erreur, les preuves consommees/expirees renouvelees,
les erreurs reseau bornent l'attente et permettent un nouvel essai. Une configuration
incomplete doit etre signalee, pas contournee. Code C01 present sur la branche #103,
pas dans la branche locale #105 : l'absence locale de docs/SIGNUP-C01.md est attendue.

### Enigme et visite libre, PR #104

Validation utilisateur explicite : retrouver l'enigme et l'ambiance initiales, mais
remplacer le chantier par une invitation a rejoindre, avec Simple visiteur a cote.
Le contenu public reste rendu serveur et les liens publics restent accessibles.
Le choix visiteur est memorise 90 jours sans donner le droit de s'inscrire ; les
membres connectes evitent l'entree. Indices sans perte de progression, musique
facultative et reduction des animations respectee. Aucun nouveau secret d'enigme.

### Carte historique, PR #105

Code relu aujourd'hui : GET /api/presence n'applique plus le filtre de 30 jours.
Un point est actif si son dernier partage date de moins de deux minutes ; les
autres restent gris. Les points identiques sont regroupes, sans identite publique.
POST remplace la position du meme navigateur et arrondit les coordonnees a 0,5 degre
(ordre de grandeur 50 km, variable selon latitude). Ce n'est pas un trajet historique.
DELETE retire le point rattache au cookie courant ; les envois deja engages sont
attendus avant retrait. Le cookie nouveau dure un an ; les anciens ne sont pas
automatiquement renouveles par ce correctif.

La demande de montrer tous les membres n'est donc satisfaite qu'au sens de tous les
points encore disponibles. Un cookie efface/expire empeche le rattachement ; plusieurs
navigateurs peuvent representer la meme personne. Les bornes API restent africaines
(-37 a 38 latitude, -20 a 52 longitude), pas une carte mondiale de la diaspora.

## Essais rates et apprentissages

| Probleme historique | Cause confirmee ou limite | Reponse |
|---|---|---|
| Anciennes positions absentes | Filtre lastSeen sur 30 jours | Retrait du filtre dans #105 |
| CI #103 apres fusion #104 | Chrome verifie, mais Chromium absent demande | QA_BROWSER=chrome et retour des deux recettes navigateur |
| Ecran enigme debordant | Ratio du canvas et largeur implicite | Largeur explicite, controles 320/390/768/1440 |
| Dialogue anime coupe | Zoom/transition du composant generique | Animation retiree pour cette entree plein ecran |
| Lien Connexion mobile visible a tort | Classes display contradictoires | Fusion par cn plutot que concatenation |
| Bouton inscription recouvert | Bandeau cookies fixe sans espace reserve | Mesure de hauteur et reservation, PR #103 |
| Prisma champs absents en dev Windows | Client genere verrouille par Next | Arret cible du serveur puis generation separee |
| Erreur Jest worker repetee | Cache Turbopack suspect selon diagnostic historique | Ne pas attribuer automatiquement toute recurrence au cache |

Ne jamais masquer un echec en retirant un test ou en contournant la revue. Un pipe
PowerShell vers un filtre peut aussi masquer le code de sortie : lire celui du vrai
processus. Les blocages precedents de demarrage/effacement locaux ne sont pas une
invitation a contourner ces protections.

## Preuves et contradictions

- Historique #104 : 338 tests et sept groupes navigateur verts sur 482f1c7,
  [CI](https://github.com/codescooper/afrocodeurs/actions/runs/42160900866).
- Historique #103 apres integration : 366 tests, inscription/reconnexion, sessions,
  push interdit et entree passes sur e8c88c0,
  [CI](https://github.com/codescooper/afrocodeurs/actions/runs/42167516418).
- Historique local #105 : quatre tests API/interface, lint cible et TypeScript passes.
  Sa CI du 12 novembre est confirmee verte aujourd'hui ; nombre total non recompte.
- La conversation ancienne indique Next 16.2.7 ; package.json lu aujourd'hui indique
  Next 16.4.2, React 19.2.4 et Prisma ^7.10.1. Ne pas figer les anciennes versions.
- Obsidian decrit encore Railway ; STATUS rapporte une production VPS depuis octobre.
  Aucun acces serveur aujourd'hui ne permet de certifier l'image ou la configuration active.
- Des cles ont transite dans le chat : rotation a confirmer, valeurs deliberement omises.
