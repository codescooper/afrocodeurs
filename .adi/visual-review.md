# Critique visuelle

## Entree communautaire - 6 novembre 2026

PR #104, 482f1c7, CI 42160900866. Captures scene/choix generees aux quatre largeurs ;
choix 320/390/768 et scene 1440 inspectes. Pas de debordement mesure ni de texte coupe.
Deux colonnes desktop, scene au-dessus des commandes sur tablette/mobile.
Correction des proportions intrinseques du canvas et des classes contradictoires
du lien Connexion mobile ; animation de zoom du dialogue retiree pour cet ecran.
Preuves : E:/Awema-Temp/BEJ/riddle104-482f1c7/community-entry/.
Canvas non vide/anime teste ; reduced-motion statique. Chrome CI, pas Safari physique.
Cette revue ne leve pas les constats historiques sur les autres rubriques.

Audit proportionne du 30 octobre 2026 : captures generees sur 3 tailles, accueil
desktop et Ressources mobile inspectes visuellement. Rapport et limites dans
`audit/full-20261030/REPORT.md`. Pas de refonte ni nouvelle direction appliquee.

| ID | Priorité | URL / viewport | Reproduction | Attendu / observé | Preuve et impact | Correction / retest |
|---|---|---|---|---|---|---|
| VIS-01 | P2 | Explorer / Ressources / Projets, 390 px | Ouvrir les listes | Contenu dans le viewport / debordements 90, 28 et 86 px | public-results.json ; Ressources coupe a droite | Grilles min-width/filtres ; retester 320 a 1440 px |
| VIS-02 | P2 | Composants communs | axe A/AA | Petit texte lisible / dore a 1,71:1 | 35 scans sur 44 avec violation, dedoublonnage requis | Corriger tokens de texte et opacites ; clair/sombre |
| VIS-03 | Verifie | Constellation, 390 px | Ouvrir une fiche puis Echap | Fond opaque, focus interne, fermeture | final-checks.json : conforme sur ce parcours | Ne prouve pas tous les overlays |
| VIS-C01 | Corrige en candidate | Inscription 320/390/768/1440 px | Erreur metier, preuves renouvelees, bandeau cookies present | Formulaire non coupe et action accessible apres scroll | CI 41092117807 et captures inspectees sous E:/Awema-Temp/BEJ/c01-pr103-18c4a08/signup/ | Recette production apres fusion/configuration |

Captures C01 : donnees de compte fixture, mot de passe masque ; le texte rouge
"For testing only" vient du widget dummy Cloudflare et non du contenu de l'app.
L'etat capture apres erreur est un renouvellement en cours, pas un succes final.
Le succes creation/verification/connexion est prouve par les assertions navigateur.
