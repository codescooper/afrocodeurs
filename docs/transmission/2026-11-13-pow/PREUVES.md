# Preuves, incidents et inconnues

## Inspecté le 13 novembre 2026

- L'ancien répertoire du chat est absent ; checkout retrouvé sous `.codex/worktrees/afrocodeurs-recovery`.
- `AGENTS.md`, STATUS, historique Git récent, package.json, `lib/pow.ts`, widget, route API et tutoriel lus. HEAD observé : `9ce7285`.
- Le noyau signe les défis, expire après cinq minutes, vérifie la preuve et conserve les salts consommés en mémoire. Sans activation et secret, la vérification renvoie ok.
- Le widget actuel diffère de celui livré initialement : délais réseau/calcul, rappel `onReadyChange` et bouton de réessai. Ne pas décrire l'ancien widget comme le code actuel.
- Le fichier de commande Claude Code existe. Sa portabilité multi-framework n'a pas été retestée.
- Coffre Obsidian retrouvé via sa configuration locale : `Documents/MonCoffre`. Notes de projet et index existants lus avant ajout.

## Résultats historiques rapportés dans ce chat

| Opération | Résultat rapporté | Limite |
| --- | --- | --- |
| Vitest | 36/36 ; suite PoW 9/9 | Pas relancé aujourd'hui |
| Types et lint | Réussis après correction de setState dans un effet et d'une directive ESLint inutile | État historique |
| Build | Arbre de routes produit | Commande avec pipe vers tail : code de sortie insuffisamment fiable |
| Démo Node | D18 11,558 s ; D20 15,563 s | Environnement VM/Node, pas benchmark mobile |
| Démo navigateur | D18, 265 332 essais, 1,93 s | Mesure unique rapportée |
| PR #39 et #40 | CI Lint & Build et GitGuardian vertes, fusions | Pas de nouvelle consultation GitHub |
| API Railway | enabled=true, difficulté 20, défis distincts | Pas de validation HMAC indépendante ni d'inscription complète |
| HTML /register et worker | Champs PoW présents ; HTTP 200 | Ne démontre pas l'exécution du worker ni l'acceptation serveur |

## Incidents et enseignements

- L'utilisateur ne comprenait pas le bénéfice : l'explication devait précéder le choix technique. Expliquer le coût par volume, pas seulement nommer des fichiers.
- La liste de tests a été noyée dans node_modules : limiter les recherches à `test/` ou exclure les dépendances.
- La règle React sur setState dans un effet a bloqué le lint ; correction effectuée puis contrôle relancé historiquement.
- Un push direct de suivi sur main a été bloqué. L'utilisateur a choisi la PR dédiée #40. Ce choix reste une référence de workflow.
- L'API Railway a échoué trois fois : bascule vers des instructions dashboard, puis confirmation utilisateur et vérifications HTTP.
- Des secrets ont été exposés dans le chat historique. Aucune valeur n'est reproduite. La rotation de toutes les clés ne peut pas être déduite d'un déploiement réussi. Le STATUS ultérieur confirme seulement celle du secret cron.
- Le discours initial promettait une sécurité excessive. Présence des fichiers, réponse API et scan de secrets ne prouvent ni absence de panne d'inscription ni sécurité globale.

## Dates et hébergement

La session contient des mentions de juin 2026 ; les notes ultérieures parlent de juillet puis de déploiements VPS en octobre. Cette mémoire est rédigée le 13 novembre 2026. Les dates historiques ne sont pas harmonisées artificiellement et l'URL Railway n'est pas présumée être l'actuelle production.

## Inconnues et risques à transmettre

Pas de test produit, build, accès production, rotation de clé, commit ou déploiement exécuté aujourd'hui. Aucun état de serveur dev n'est confirmé. Le statut des PR actuelles n'a pas été consulté.

Risques à examiner séparément : rejeu après redémarrage ou entre processus ; taille/gestion du stockage mémoire ; tailles d'entrée non bornées explicitement dans le noyau ; expiration et renouvellement après rejet métier ; configuration qui désactive silencieusement le contrôle si le secret manque ; performances et accessibilité. Ce sont des points de revue, pas des attaques démontrées ici.

La technique n'est pas une obligation universelle en 2026. Son utilité dépend de mesures de fraude, d'abandon, de coût serveur et de latence client.
