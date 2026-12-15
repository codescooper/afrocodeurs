# Mémoire AfroCodeurs : recherche, anti-bot PoW et commande réutilisable

Date de rédaction : 13 novembre 2026. Périmètre : le chat accessible, pas toutes les sessions AfroCodeurs.

## Lire dans cet ordre

1. Cette synthèse : intention, décisions et résultats.
2. [Procédure sans IA](REPRISE.md) : installation, démonstration, configuration et recette.
3. [Preuves et réserves](PREUVES.md) : distinguer les résultats historiques des faits inspectés aujourd'hui.

Le tutoriel historique reste dans `docs/antibot-pow.md`. Lire les réserves ci-dessous avant de reprendre ses affirmations.

## Demande initiale

Transformer une recherche ancienne sur l'anti-spam en protection concrète pour AfroCodeurs, puis en contenu compréhensible pour des développeurs assistés par IA, quel que soit leur projet. Fournir aussi une commande qui évalue la pertinence du PoW et l'implémente si adapté, ou explique son refus.

L'utilisateur a demandé une explication du bénéfice avant la construction, puis une démonstration, une activation, des PR et leur fusion. Il a choisi une PR dédiée pour le suivi documentaire plutôt qu'un push direct sur main.

## Résultat historique rapporté

- Prototype Hashcash : défi HMAC, recherche SHA-256 dans un Web Worker, formulaire d'inscription et vérification avant bcrypt/base/email.
- Démonstrateur `/labs/pow`, tutoriel `docs/antibot-pow.md` et tests `test/pow.test.ts`.
- Commande Claude Code globale `/awema-antibot-pow`, avec mode `--check`. Son existence locale est confirmée aujourd'hui ; son contenu et son fonctionnement sur toutes les stacks ne sont pas certifiés par cette passation. Ce n'est pas automatiquement une commande Codex.
- PR #39 fusionnée : commit historique `d21cc69`. Suivi documentaire #40 fusionné : `84d2670`. Ces identifiants viennent des sorties du chat, pas d'une nouvelle consultation GitHub.
- Activation Railway rapportée : trois variables PoW et contrôles HTTP positifs. Ce résultat n'est pas un audit de la production actuelle.

## Architecture et décisions

Le serveur émet `salt:expiration:difficulté:signature`. La signature HMAC empêche de modifier le défi sans connaître le secret. Le navigateur cherche un nonce tel que SHA-256 de `défi:nonce` ait suffisamment de bits nuls en tête. Le serveur recalcule le hash pour vérifier, puis marque le salt consommé.

L'émission est sans stockage de défi, mais la protection complète n'est pas sans état : l'anti-rejeu conserve une Map en mémoire. Plusieurs processus ou redémarrages exigent une analyse spécifique et, généralement, un stockage partagé avec consommation atomique.

Le mécanisme est désactivable par configuration et complète les limites de débit, la validation, l'authentification et la modération. Le calcul reste côté client : ne jamais appeler le solveur serveur dans le chemin de traitement d'une inscription.

## Ce qu'il faut enseigner correctement

- Hashcash est associé à Adam Back ; RPOW à Hal Finney. Le prototype est inspiré de Hashcash, ce n'est pas une implémentation RPOW ni le format historique complet de Hashcash.
- La difficulté D donne environ 2^D essais en moyenne, pas un temps garanti. Un essai peut réussir tôt ou très tard.
- Vérifier est peu coûteux, pas gratuit : signature, hash, analyse de la requête et stockage anti-rejeu ont un coût.
- Le PoW augmente un coût d'abus ; il ne prouve pas l'humanité et ne garantit pas que l'attaque soit non rentable. GPU, parallélisme et machines compromises changent l'économie.
- Les téléphones modestes, la batterie, les lecteurs avec JavaScript indisponible et les délais de formulaire comptent dans la décision. Mesurer avant d'imposer D=20.
- Les formulations historiques « intouchable par l'IA », « tous les CAPTCHA battus », « aucun risque » et conformité RGPD implicite sont trop absolues. Elles ne constituent pas des conclusions établies.

## Méthode réutilisable

Partir d'un abus mesurable, chercher des sources primaires, distinguer idée et protocole, prototyper isolément, définir le modèle de menace, tester les refus, mesurer sur les appareils réels puis déployer progressivement avec un retour arrière. Une publication ancienne ne dispense jamais de mesurer son intérêt actuel.

## État actuel de cette documentation

L'ancien chemin de dépôt indiqué dans le chat n'existe plus. Cette transmission est conservée dans le checkout retrouvé `C:/Users/BEJ technologie/.codex/worktrees/afrocodeurs-recovery`, lu au commit `9ce7285`. Son STATUS daté du 26 octobre contient des événements VPS ultérieurs et des rubriques Railway historiques. Ne pas appliquer aveuglément la procédure Railway à l'hébergement actuel.

Aucun code produit modifié, aucun secret lu ou copié pour cette tâche, aucun déploiement ni commit demandé par l'invocation mémoire. La modification préexistante de `scripts/atlas-browser-qa.mjs` est laissée intacte.
