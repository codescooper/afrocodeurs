# Kit de connexion des membres — MVP

Routes : `/kit-connexion` (guide), `/dashboard/sources` (authentifié/email vérifié pour modifier), `/members-feed` (public).

## Périmètre
- Ajout manuel ou connexion volontaire RSS/Atom/JSON Feed/GitHub releases publiques.
- Consentement distinct pour chaque source, aucune reprise automatique des liens profil.
- Import sur demande, 30 éléments max, 10 sources max par compte, déduplication URL canonique par membre.
- Aperçu privé, validation explicite, retrait public, suppression source avec ses entrées.
- Corps traités comme texte, liens externes nofollow/noopener.
- Import distant HTTPS/public seulement, contrôle DNS et IP épinglée, redirections validées, DTD interdites, 1 Mo, 10s.

## Déploiement
Faire sauvegarde DB vérifiée. Générer Prisma, appliquer migration additive `20261116040000_member_sources` en staging puis tests authentifiés avant production. Aucun email d'annonce avant confirmation production. Tables existantes préservées. Rollback applicatif possible sans supprimer les nouvelles tables.

## Limites explicites
Endpoint automatique GET /api/cron/member-sources (Authorization: Bearer CRON_SECRET), lot de 8 sources les plus anciennes, âgées de plus d’une heure. Planifier toutes les 15 minutes côté serveur ; aucune exécution automatique tant que ce cron n’est pas installé et vérifié. Pas de TikTok/LinkedIn scraping. Pas de publication automatique. Les imports répétés ne modifient pas un élément déjà examiné. Limiteur de débit existant en mémoire : pour plusieurs instances il faut un store partagé. Vérification email n'est pas preuve de propriété du domaine ; consentement et déclaration de droits demandés. Le réseau et les URL restent soumis aux protections SSRF.

## Recette obligatoire
1. Compte non vérifié interdit, compte B ne peut agir sur source/entrée A.
2. Une source publique crée seulement des aperçus privés.
3. Une seconde actualisation ne crée pas de doublons.
4. Publier fait apparaître l'élément public ; masquer le retire.
5. Retirer une source retire ses éléments et empêche une actualisation concurrente de les recréer.
6. Flux invalide, URL locale, redirection privée, DTD, dépassements taille/délai sont bloqués.
7. Vérifier desktop/mobile, double clic et retour navigateur.

Publication annoncée seulement après migration, build et recette réels.

## Planificateur serveur
Utiliser un timer système toutes les 15 min, `flock` pour éviter les chevauchements et header Bearer (jamais secret dans URL/log). Sources connectées seulement, lots bornés, conservation de l'erreur et date dernier contrôle. La fréquence par source dépend du nombre de sources en attente. Vérifier une exécution réelle et la création d'un aperçu privé avant annoncer l'automatisation.

### Accès aux anciennes publications
Le tableau de bord pagine toutes les fiches par 30, avec un tri stable (date de création puis identifiant). Les liens « Page précédente » / « Page suivante » permettent de retrouver et retirer également les publications anciennes, sans plafond de 100 fiches. Le comptage et les requêtes restent limités au propriétaire connecté ; une page hors limites est ramenée à une page existante.

### Planification en production (état au 1er décembre 2026)
Le timer systemd `afrocodeurs-member-sources.timer` est installé sur le VPS KVM4 depuis le 16 novembre 2026 : toutes les 15 minutes, avec `flock`, il appelle cet endpoint avec l'en-tête Bearer. Il n'y a volontairement pas de job dans `.github/workflows/cron.yml`, pour ne pas lancer deux planificateurs en même temps. Sur un autre hébergement, l'actualisation automatique reste inactive tant qu'un planificateur équivalent n'est pas installé et vérifié.

### Concurrence et limites
- `lastCheckedAt` enregistre l'heure de début de l'instantané appliqué. Un rafraîchissement commencé avant le dernier appliqué est ignoré, qu'il réussisse ou échoue, et ne peut donc pas écraser un résultat plus récent.
- Un aperçu non validé suit les modifications de sa source (titre, résumé, date) ; une fiche validée garde l'instantané relu par le membre.
- Fiches manuelles : 100 au maximum par membre, contrôle atomique sous le verrou du membre ; liens HTTP ou HTTPS publics, jamais téléchargés.
- Ajout, retrait de source et ajout manuel prennent le même verrou par membre.
- Un élément présent dans deux sources du même membre n'est rattaché qu'à la première qui l'a importé : retirer cette source retire l'élément, même si l'autre source le contient encore. Il réapparaîtra en aperçu privé au rafraîchissement suivant de l'autre source. Corriger ce cas demanderait une table de liaison et une nouvelle migration.
