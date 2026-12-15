# AfroCodeurs - Memoire Resend et Railway

Capitalisation du 13 novembre 2026. Perimetre : conversation accessible sur
l'activation des emails et de Turnstile. Aucun secret n'est conserve ici.

## Preuves et chronologie

- Resultat historique rapporte : CLI Railway 5.15.0 installee, connexion reussie,
  projet afrocodeurs lie a production et service web selectionne.
- Resultat historique rapporte : RESEND_API_KEY et EMAIL_FROM configures, puis
  EMAIL_FROM remplace par `AfroCodeurs <onboarding@resend.dev>` a la demande de
  l'utilisateur, car afrocodeurs.org n'etait pas verifie.
- Dans cette conversation, aucune cle Turnstile n'a ete fournie ni configuree.
  Le STATUS du depot, date du 17 aout 2026, rapporte cependant une configuration
  ulterieure de Turnstile et du PoW. Ne pas conclure que Turnstile manque encore.
- Code lu aujourd'hui : lib/email.ts, lib/turnstile.ts, .env.example,
  docs/DEPLOYMENT.md, package.json et AGENTS.md.
- Controle execute aujourd'hui : git status --short sans changement initial ;
  dernier commit visible 4ffd524, ajout de la gestion newsletter admin (#77).
- Inconnu : variables et deploiement Railway actuels, domaine Resend actuel,
  reception d'un email et rotation des secrets. Aucun test applicatif execute.

L'ancien chemin Documents/AwemA/afrocodeurs-docs/afrocodeurs-docs est absent.
Copie retrouvee : `C:\Users\BEJ technologie\Documents\Codex\2026-09-15\i\work\afrocodeurs`.
Cette copie est plus ancienne que la transmission Obsidian du meme jour, qui cite
le worktree `.codex/worktrees/afrocodeurs-validation-20261026`, le commit 9842022
et les PR #103 a #105. Ces references sont rapportees, pas reverifiees ici.
Ne pas utiliser ce clone ancien pour livrer les changements recents.

## Decisions et apprentissages

Resend est le fournisseur d'envoi ; Railway heberge l'application et ses variables.
EMAIL_FROM choisit l'expediteur, pas le destinataire. Le domaine de test a ete
choisi pour permettre une recette limitee avant validation DNS du domaine reel.
La conversation rapporte une restriction aux destinataires autorises du compte
Resend ; l'identite Railway ne prouve pas l'adresse du compte Resend.

Une commande de configuration reussie ne prouve ni un build termine ni un email
recu. Les annonces historiques de redeploiement n'etaient pas accompagnees d'un
controle final de livraison. Le premier bilan du chat contenait aussi des faits
non visibles dans l'extrait de STATUS lu : ne pas le traiter comme un audit.

Dans le code lu, sendEmail appelle directement l'API Resend par fetch. Les erreurs
sont journalisees mais pas remontees a l'appelant : une page de succes ne suffit
donc pas comme preuve d'envoi. Sans cle API, le corps de l'email est journalise
en mode developpement. Ne pas diffuser ces logs, qui peuvent contenir des liens
de recuperation de compte.

Turnstile verifie le jeton cote serveur via Cloudflare ; sans secret serveur,
verifyTurnstile accepte la requete. La cle publique controle le widget navigateur
et exige un nouveau build Next.js pour sa prise en compte. Le PoW est une couche
ulterieure distincte ; voir la documentation actuelle avant toute modification.

## Incident de confidentialite

Une cle Resend a ete collee dans le chat. Une ancienne commande a aussi affiche
AUTH_SECRET et DATABASE_URL en clair. Les valeurs ne sont pas recopiees.
La rotation de ces secrets est a confirmer dans les consoles concernees, en
coordonnant les consommateurs ; changer AUTH_SECRET peut invalider les sessions.
Ne jamais demander de coller les nouveaux secrets dans le chat. Les saisir dans
Railway Variables, sans affichage dans les logs ou l'historique du terminal.
Executer une commande avec `!` ne garantit pas sa confidentialite.

## Reprise Sans IA

1. Retrouver le worktree recent indique ci-dessus, lire AGENTS.md et STATUS.md,
   puis executer `git status --short`, `git log -3 --oneline` et `git remote -v`.
   Attendu : identifier la branche et les modifications avant toute intervention.
2. Pour un nouveau poste, cloner https://github.com/codescooper/afrocodeurs.git,
   choisir la branche validee et suivre son README. Le clone lu exige Node
   >=20.19.0 ; `npm ci` installe les versions du lockfile. Copier .env.example
   vers .env uniquement localement et renseigner une base de developpement.
3. Lancer `npm run lint`, `npm test`, puis `npm run build`. Attendu : sorties 0.
   `npm run dev` lance Next.js. Ces commandes n'ont pas ete executees aujourd'hui.
4. Dans Railway, selectionner explicitement afrocodeurs / production / web,
   jamais Postgres. Controler les noms des variables sans exporter leurs valeurs.
   Avec la CLI disponible : `railway whoami`, puis
   `railway link -p afrocodeurs -e production -s web` et `railway status`.
5. Dans Resend Domains, relever les enregistrements DNS demandes et les publier
   chez le gestionnaire DNS. Attendre le statut verifie avant de changer EMAIL_FROM
   vers `AfroCodeurs <no-reply@afrocodeurs.org>`. Ne pas inventer les valeurs DNS.
6. Dans Railway Variables, verifier RESEND_API_KEY, EMAIL_FROM et les deux noms
   NEXT_PUBLIC_TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY. Remplacer les secrets
   exposes par de nouvelles valeurs via les interfaces securisees.
7. Suivre le deploiement jusqu'a reussite. Tester inscription et verification,
   puis mot de passe oublie avec une adresse externe controlee. Attendu : email
   recu, lien sur le bon domaine, action aboutie ; verifier aussi les logs Resend.
8. Si rejet Resend : verifier domaine, expediteur, restrictions du compte et cle.
   Si CAPTCHA bloque : verifier paire de cles, hostname autorise et rebuild.
   Si aucun email mais page positive : examiner les logs serveur, car sendEmail
   peut absorber les erreurs. Ne pas reutiliser de lien ou jeton dans un rapport.

Ne pas lancer de seed, de migration de production ou de redeploiement pour cette
tache documentaire. Les migrations et les changements produit demandent une
intervention distincte. Aucun commit ou push effectue.

## Prochaine Action Unique

Dans le worktree recent, confirmer la rotation des secrets exposes avant de
reprendre la recette email. Cela ne remplace pas la feuille de route produit
plus recente conservee dans les autres transmissions.

## Invocation

Invoquer `$awema-memoire` pour capitaliser une session. Ce complement doit rester
distinct des transmissions generales, Obsidian et PoW deja presentes.
