# Claude Code et Obsidian : transmission du 13 novembre 2026

Cette transmission capitalise le chat accessible : installation du MCP Obsidian,
journalisation des developpements et cartographie des usages Claude Code.
Elle complete, sans la remplacer, la passation produit dans ../2026-11-13/.

## Lecture

1. [Bilan et preuves](01-bilan-preuves.md) : demandes, decisions, incidents et limites.
2. [Reprise sans IA](02-reprise-sans-ia.md) : architecture, diagnostic et restauration.

## Etat au 13 novembre

- Coffre local retrouve : C:\Users\BEJ technologie\Documents\MonCoffre.
- Index Claude-Code et fiche AfroCodeurs lus aujourd'hui ; ils ont evolue depuis juin.
- Ancien dossier Documents/AwemA/afrocodeurs-docs/afrocodeurs-docs/afrocodeurs absent.
- Copie documentaire utilisee : C:\Users\BEJ technologie\.codex\worktrees\afrocodeurs-validation-20261026.
- Git lu aujourd'hui : HEAD 9842022 ; arbre deja modifie avant cette tache.
- Commandes ~/.claude/commands/awema-dev-status.md et awema-pre-commit-check.md,
  fichier ~/.claude/awema-obsidian-journal.txt et hook effectif post-commit absents.
- Aucun test MCP, applicatif, acces web prive ou deploiement execute aujourd'hui.

## Prochaine action de cette integration

Retrouver ou restaurer les commandes et le hook dans le depot actif, puis verifier
la journalisation avec une configuration et un depot jetables entierement isoles.
La priorite produit du STATUS racine reste inchangee : revue independante de PR #103.

## Reutiliser

Invoquer `$awema-memoire` pour documenter une session ; cette invocation ne cree
pas a elle seule un service permanent de synchronisation.
