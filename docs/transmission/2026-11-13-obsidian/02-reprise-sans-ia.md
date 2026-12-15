# Reprise sans IA

## Reperes et vocabulaire

Un coffre Obsidian est un dossier de fichiers Markdown ; il reste lisible sans IA.
MCP est le protocole d'outils entre Claude et le processus Python ; REST est l'API
HTTP entre ce processus et le plugin Obsidian. Un hook Git est un programme lance
par Git apres un evenement ; post-commit ne couvre pas les travaux non committes.

Les noms des outils globaux historiques sont /awema-dev-status,
/awema-pre-commit-check et /awema-antibot-pow. Ne pas utiliser les abreviations
erronees /awema-status ou /awema-pre-commit vues dans un ancien resume.

## Controle non destructif sur une autre machine

Depuis PowerShell dans le vrai depot, les commandes suivantes lisent l'etat sans
modifier les fichiers. Elles sont une procedure, pas des tests executes dans cette tache.

```powershell
uv --version
claude --version
git status --short
git log -3 --oneline
git config --get core.hooksPath
git rev-parse --git-path hooks/post-commit
Get-Command uvx -ErrorAction SilentlyContinue
claude mcp list
Get-NetTCPConnection -State Listen -LocalPort 27123,27124 -ErrorAction SilentlyContinue
```

Attendu : executables trouves, serveur obsidian enregistre au scope user, et port
REST a l'ecoute si Obsidian et le coffre approprie sont ouverts. La connexion du
processus MCP ne suffit pas : demander ensuite la liste des notes pour tester REST.
Un code Git 1 sans sortie pour core.hooksPath peut simplement signifier non configure.
Le chemin retourne par rev-parse est prioritaire sur une supposition .git/hooks,
notamment dans les worktrees ou .git peut etre un fichier.

## Remettre le MCP

1. Installer uv si absent par la procedure officielle ; ne pas reinstaller aveuglement.
2. Ouvrir le bon coffre ; Parametres, modules communautaires, Local REST API de
   coddingtonbear, activer et verifier adresse/ports dans les reglages.
3. Recuperer la cle localement sans la coller dans le chat ou un script versionne.
4. Avec `claude mcp add --help`, confirmer la syntaxe de la version installee, puis
   ajouter obsidian au scope user avec uvx mcp-obsidian et les trois variables
   OBSIDIAN_API_KEY, OBSIDIAN_HOST, OBSIDIAN_PORT. Employer le chemin absolu de uvx
   si son PATH differe dans Claude Code. L'environnement peut etre stocke en clair
   dans la configuration utilisateur : proteger le fichier et ses sauvegardes.
5. Ouvrir une session Claude Code, /mcp, puis lister les fichiers. Pour le test
   d'ecriture, utiliser un nom neuf ; relire puis nettoyer seulement ce test.

Connexion refusee : verifier le coffre ouvert et le port. Erreur TLS : verifier
certificat/confiance selon la version reelle du client ; le comportement historique
de mcp-obsidian n'est pas une garantie pour toutes les versions. HTTP est un repli
local a evaluer, pas une solution generale. Ne pas tuer de processus sans sauvegarde.

## Restaurer la journalisation

Les fichiers historiques ne sont plus presents aux emplacements controles aujourd'hui.
Retrouver une sauvegarde ou recreer lors d'une tache d'implementation distincte.
Ne pas pretendre disposer du script final a partir d'un simple resume conversationnel.

Contrat a conserver :

- Fichier de chemin ~/.claude/awema-obsidian-journal.txt : absent/vide = aucune ecriture.
- Sortie Journal/AAAA-MM-JJ.md, ajout seulement, sans effacer les sections existantes.
- Statut et pre-commit issus de faits observes ; ne pas les annoncer comme deployes.
- Hook post-commit local : heure, hash, projet, branche, sujet et statistique ;
  aucune commande Git de mutation, aucun secret ni contenu integral du diff.
- Une erreur de journalisation ne doit pas bloquer le commit. Prevoir un diagnostic
  explicite a la demande : exit 0 seul ne prouve pas qu'une note a ete ecrite.
- Coordonner les ecritures concurrentes ; un read-modify-write sans verrou peut
  perdre une section ajoutee par une autre session.

Recette avant installation : depot temporaire ET HOME temporaire pour tous les
commits ; tester commit racine, normal et vide, sujet avec $, %, guillemets et
backticks, configuration BOM/CRLF avec espaces, configuration absente/vide et
destination non accessible. Verifier absence de changement dans le vrai journal.
Ne pas creer de commit de test dans le depot produit et ne pas faire de reset.

## Perimetre documentaire

La cartographie Claude-Code est un instantane de sources accessibles, pas une
synchronisation continue de tous les comptes. Pour etendre aux sessions web ou aux
connecteurs, definir le perimetre et les sources accessibles ; ne pas recopier de
donnees confidentielles entre clients. Aucune exploration supplementaire n'a ete
effectuee pour la presente transmission.

## Verification des copies

Comparer avec Get-FileHash -Algorithm SHA256 les trois notes locales et leurs
copies Obsidian, verifier que tous les liens relatifs resolvent et que les index
pointent vers README. Ces controles ne prouvent pas le fonctionnement du MCP.
