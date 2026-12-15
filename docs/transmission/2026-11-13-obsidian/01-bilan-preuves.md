# Bilan, decisions et preuves

## Demandes et realisations historiques rapportees

Le chat de juin 2026 rapporte les etapes suivantes. Ce sont des resultats historiques,
pas des tests relances le 13 novembre.

| Demande | Resultat rapporte dans le chat |
|---|---|
| Installer Obsidian et son MCP REST au scope user | uv/uvx, Obsidian, coffre MonCoffre, plugin coddingtonbear ; serveur Python MarkusPfundstein mcp-obsidian |
| Verifier lecture et ecriture | Liste du coffre, lecture Bienvenue.md, creation et relecture Test-MCP.md |
| Organiser les usages concrets | Espaces AwemA-Dev et Contenu : journal, ADR, snippets, idees, devis et scripts |
| Journaliser les commandes personnalisees | /awema-dev-status et /awema-pre-commit-check modifies pour ajouter des sections datees |
| Journaliser chaque commit | Hook local post-commit installe et teste, sans push |
| Explorer les usages Claude Code | 12 notes annoncees : index, huit profils projet, commandes, MCP, habitudes |

L'exploration n'etait PAS exhaustive : memoires, STATUS, Git et intentions de certaines
sessions locales ont ete exploites. Les conversations Claude web, comptes connectes
et historique navigateur n'ont pas ete explores. Ne pas parler de couverture 100 %.
Les volumes de tokens et agents annonces ne mesurent pas la couverture des sources.

## Architecture et raisons des choix

1. Interaction en langage naturel : Claude Code lance uvx mcp-obsidian par stdio
   (entree/sortie standard). Le serveur traduit les outils MCP en requetes REST.
2. REST : plugin Local REST API dans le coffre ouvert d'Obsidian, cle transmise
   par environnement. OBSIDIAN_HOST=127.0.0.1 et port HTTPS historique 27124.
   HTTP optionnel sur 27123. L'API depend de l'application ET du bon coffre ouvert.
3. Journalisation : ecriture Markdown directe sur disque, sans API ; fonctionne
   meme Obsidian ferme. Un fichier de configuration de chemin sert d'interrupteur.
4. Evenements distincts : statut = photographie du projet ; pre-commit = controle
   qualite, pas preuve de commit ; post-commit = commit reel, pas preuve de livraison.
5. Hook local non versionne pour ne pas imposer une configuration personnelle aux
   contributeurs. Consequence : nouveau clone ou recuperation ne le restaure pas.

## Incidents et apprentissages

- Autorisations de controle PC expirees plusieurs fois ; une expiration seule ne
  prouve pas un refus utilisateur. Autorisation obtenue ensuite, plugin installe.
- Obsidian tournait mais aucun port REST n'ecoutait : selecteur de coffre ouvert.
  Reouverture de MonCoffre et relance ont resolu le cas historique.
- WinError 10061 signifie connexion refusee ; ce n'est pas une erreur de certificat.
  L'echec HTTPS PowerShell observe ne prouve pas a lui seul sa cause TLS.
- Chemins Windows avec espaces/backslashes : guillemets et conversion cygpath
  necessaires dans Git Bash. Nettoyer BOM UTF-8, CRLF et espaces de configuration.
- Pour les statistiques Git, separer sujet et diff ; ne pas extraire la statistique
  d'une sortie --oneline contenant un sujet arbitraire. Un commit vide peut avoir
  un sujet contenant le mot changed. Toujours passer les sujets comme donnees a printf.
- Premier banc d'essai : HOME non redirige pour trois commits ; pollution du vrai
  journal puis retrait cible rapporte. Isoler HOME pour TOUS les tests, pas seulement
  pour le test no-op. Ne jamais supprimer un journal entier sans lecture prealable.
- Une assertion grep a echoue alors que la ligne etait presente ; un motif commencant
  par '-' exige le separateur '--'. Echec du test a corriger, pas a ignorer.
- Test historique avec commit vide dans le vrai depot puis reset --soft : inutilement
  intrusif. Preferer un depot jetable, surtout si plusieurs sessions travaillent.

## Confidentialite

Une cle API Obsidian et du materiel cryptographique ont ete affiches dans le chat
historique. Le propos final ancien « jamais en clair dans l'historique » etait donc
trop large : certaines commandes et sorties contenaient des secrets litteraux.
Aucune valeur n'est recopiee ici. Rotation de la cle Obsidian a envisager et nouvelle
configuration a synchroniser ; statut de rotation inconnu. L'historique mentionne
aussi des cles tierces exposees, sans preuve actuelle de rotation.

HTTP loopback n'est pas « sans risque » : acces local malveillant et interception
restent possibles. Une verification TLS desactivee ne valide pas le certificat.
Preferer HTTPS avec confiance explicite ; ne pas abaisser globalement TLS.

## Preuves du jour et limites

AGENTS, STATUS, Git et notes existantes lus le 13 novembre ; coffre et absences de
configuration constates. Aucun outil MCP Obsidian appele aujourd'hui, aucun test
du hook, aucun build, aucune rotation ni restauration. Les notes anciennes contiennent
des statuts contradictoires (juin Railway/PoW inactif contre notes ulterieures).
Conserver leur date et suivre le STATUS du depot actif, pas le portrait historique.
