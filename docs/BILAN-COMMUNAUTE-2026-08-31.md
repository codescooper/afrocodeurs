# AfroCodeurs : du premier commit à une plateforme communautaire

**Bilan éditorial du 8 juin au 31 août 2026**

> AfroCodeurs n'est pas encore officiellement lancé. Mais ce n'est déjà plus une simple idée ni une maquette. En moins de trois mois, le projet est devenu une plateforme communautaire complète, hébergée sur son propre VPS, ouverte aux contributions et capable de relier problèmes, connaissances, projets, personnes et opportunités.

## Le point de départ

Le premier commit est créé le **8 juin 2026** à partir d'un socle Next.js. Le lendemain, la direction du projet apparaît déjà clairement : construire un espace panafricain où les talents tech ne viennent pas seulement consommer du contenu, mais documenter des problèmes, partager des connaissances et bâtir des solutions.

La philosophie choisie est **Build Before Consume** : la plateforme valorise l'action utile — construire, expliquer, répondre, contribuer — plutôt que la simple présence.

Le défi n'était donc pas seulement de créer un nouveau réseau social. Il fallait faire tenir ensemble plusieurs usages : trouver un problème réel, rencontrer les bonnes personnes, apprendre, rejoindre une communauté, proposer une solution, contribuer à un projet et suivre les résultats.

## L'évolution en un regard

```mermaid
timeline
    title Évolution d'AfroCodeurs — juin à août 2026
    8–9 juin : Premier commit
              : Authentification, profils et premiers hubs
    10–15 juin : PostgreSQL et architecture modulaire
               : Modération, sécurité, légal, SEO, tests et première mise en ligne
    17–22 juin : PWA, favoris, suivi et digest
               : Projets GitHub, médias, Sentry, crons et anti-bot PoW
    15–31 juillet : Guide de bêta contrôlée
                  : Portail de construction et accès anticipé communautaire
    1–5 août : Carte de présence africaine et compteur de visites
              : Migration vers un VPS isolé et grande refonte UI/UX
    9–17 août : Défis, Pixel CTF, messagerie, chat et opportunités
               : Journal des nouveautés, feedback et roadmap communautaire
    29–31 août : Sidebar publique et notifications fiabilisées
                : Événements reliés à Discord et audit global de lancement
```

## 8–9 juin : poser rapidement le cœur du produit

Après le premier commit du **8 juin**, la journée du **9 juin** pose une grande partie du vocabulaire d'AfroCodeurs :

- authentification et profils d'AfroMakers ;
- communautés ;
- Problem Hub pour documenter les problèmes ;
- Knowledge Hub pour les ressources et tutoriels ;
- forum d'entraide ;
- AfroAtlas pour recenser les solutions ;
- recherche globale ;
- première administration et modération.

Le rythme est rapide, mais le choix structurant est déjà là : ne pas isoler les contenus. Un problème doit pouvoir être relié à une solution, une ressource, un projet ou une communauté.

## 10–13 juin : passer du prototype à un projet ouvert

Du **10 au 12 juin**, le projet se branche sur PostgreSQL avec Prisma 7, valide son premier build de production, publie les profils publics et ajoute les relations entre problèmes, solutions et ressources.

Le **13 juin**, le travail dépasse le produit lui-même. AfroCodeurs se prépare à accueillir des contributeurs :

- runner de commandes utilisable sous différents systèmes ;
- seed de démonstration ;
- README en français et en anglais ;
- guide de contribution panafricain ;
- intégration continue GitHub Actions ;
- licence MIT et code de conduite ;
- modèles d'issues et de pull requests ;
- documents de sécurité et de support ;
- bouton de signalement généralisé aux contenus publics.

Cette étape est importante : contribuer ne devait pas être réservé aux personnes déjà proches du projet. La documentation ouvre aussi la porte au design, aux tests, aux traductions et à la rédaction de contenus.

## 14–15 juin : construire la confiance

Les **14 et 15 juin**, l'effort se concentre sur ce que l'on voit moins dans une démonstration, mais qui décide si une communauté peut durer :

- invalidation des sessions devenues incorrectes ;
- traitement des signalements et retour aux personnes concernées ;
- notifications en temps réel et préférences par catégorie ;
- préparation du Web Push ;
- réputation fondée sur les contributions ;
- mot de passe oublié et vérification d'email ;
- limitation de débit et CAPTCHA Turnstile ;
- obligation de vérifier son email avant de publier ;
- pages légales, cookies, SEO, robots, sitemap et pages d'erreur ;
- première suite de tests automatisés.

Le **15 juin**, une première version est déployée sur Railway. Elle permet de vérifier que le produit peut vivre hors de l'ordinateur de développement, même si l'exploitation reste encore en mode dégradé.

## 17–22 juin : donner des raisons de revenir

À partir du **17 juin**, AfroCodeurs commence à travailler la rétention :

- application installable en PWA ;
- possibilité de suivre des AfroMakers ;
- favoris ;
- digest hebdomadaire ;
- contenu fondateur panafricain ;
- dashboard personnel ;
- compteurs de vues ;
- roadmaps de projets synchronisées avec GitHub.

Les **19 et 22 juin**, le projet ajoute le graphe visuel des dépendances de roadmap, l'upload de médias, Sentry pour l'observabilité, les crons de production et une preuve de travail de type Hashcash pour renforcer l'anti-bot.

Cette période marque un changement : le projet ne cherche plus seulement à faire fonctionner des pages. Il commence à organiser le retour des membres, la qualité des contenus et l'exploitation quotidienne.

## 15–31 juillet : préparer une ouverture qui ne brûle pas les étapes

Le **15 juillet**, le dépôt reçoit une actualisation de la préparation au lancement et un guide de bêta contrôlée. Le principe est simple : commencer avec quelques personnes, mesurer les blocages, corriger, puis élargir progressivement.

Le **31 juillet**, une page de construction ludique remplace l'idée d'une ouverture silencieuse. Elle comprend une attente communautaire, une présence WhatsApp, une direction visuelle cinématique et un accès anticipé caché pour les pionniers.

Ce choix raconte bien l'état réel du projet : AfroCodeurs veut donner envie, mais sans prétendre que tout est déjà prêt.

## 1–5 août : ancrer la plateforme sur le continent et stabiliser l'hébergement

Les **1er et 2 août**, une carte de présence africaine et un compteur de visites apparaissent. La carte est affinée pour respecter la géographie réelle du continent, tandis que l'accès anticipé est sécurisé et rendu plus fiable.

Le **3 août**, l'infrastructure change de niveau avec un déploiement VPS isolé : application Docker, PostgreSQL, migrations, volumes persistants, réseaux séparés et endpoint de santé. Un correctif suit immédiatement pour fiabiliser le contrôle de santé sur le port 4190.

Le **5 août**, la contribution d'**Aboudou François Mawutô Zinsou** transforme largement l'expérience visuelle. Sa [pull request #41](https://github.com/codescooper/afrocodeurs/pull/41), ouverte le 7 juillet puis fusionnée le 5 août, apporte :

- un système de composants organisé selon l'atomic design ;
- un mode sombre et une nouvelle typographie ;
- une navigation dédiée au dashboard ;
- de nouvelles présentations pour Explorer, Knowledge, le forum, les communautés, AfroAtlas, les projets, le classement des AfroMakers et les profils ;
- onze captures d'écran de référence.

Cette contribution ne change pas seulement les couleurs. Elle rend l'interface plus cohérente et crée un langage commun pour les futures pages.

## 9–17 août : faire vivre la communauté à l'intérieur du produit

Le **9 août**, un correctif réduit les erreurs HTTP 431 rencontrées pendant l'authentification. Le même jour arrivent les ressources communautaires, les défis hebdomadaires et un moteur de Pixel CTF interactif.

Le **11 août**, plusieurs briques sociales se rejoignent :

- brouillons de défis accessibles ;
- messagerie entre membres ;
- chat global ;
- premières vraies opportunités ;
- journal des nouveautés de la plateforme.

Ce jour-là, **AlmamyDEV** voit également sa [pull request #59](https://github.com/codescooper/afrocodeurs/pull/59) fusionnée. Elle ajoute une rangée d'avatars sur les pages de communauté, une liste complète des membres en fenêtre modale, des infobulles et un travail d'accessibilité. C'est un détail visuel en apparence, mais il rend les communautés plus humaines : on voit enfin les personnes derrière le nombre de membres.

Le **14 août**, le rendu Markdown et les images des articles sont corrigés. Le **17 août**, la roadmap communautaire est livrée et la structure de données s'élargit pour prendre en charge l'audit, les retours de développement, les événements, les commentaires enrichis, l'observatoire des rémunérations, les communautés géographiques et les classements par pays.

## 29 août : une plateforme plus ouverte aux contributions

Le **29 août**, **RoHsk14** apporte une sidebar verticale aux pages publiques avec la [pull request #73](https://github.com/codescooper/afrocodeurs/pull/73), ouverte le 17 août. La navigation devient plus lisible sur ordinateur, le logo est centralisé, les liens actifs sont mieux détectés et les actions de connexion ou de déconnexion trouvent une place stable.

Le même jour :

- le cycle des retours membres est fiabilisé, y compris l'attribution des crédits ;
- le panneau de notifications est empêché de sortir de la fenêtre ;
- les cours, lives et événements peuvent être synchronisés avec Discord.

Cette journée résume une évolution importante : AfroCodeurs n'est plus développé uniquement par son noyau initial. Des contributeurs externes commencent à façonner directement l'expérience commune.

## Les contributions vérifiées dans l'historique Git

| Contributeur | Contribution principale | Date de fusion |
|---|---|---:|
| **Code Scooper / `codescooper`** | Vision produit, socle initial, architecture, modules métier, sécurité, contenu, automatisations, déploiements et coordination de la majorité des évolutions | 8 juin → 29 août 2026 |
| **Aboudou François Mawutô Zinsou** | Refonte UI/UX, atomic design, mode sombre et harmonisation des grands hubs — PR #41 | 5 août 2026 |
| **AlmamyDEV** | Présentation et accessibilité des membres d'une communauté — PR #59 | 11 août 2026 |
| **RoHsk14** | Sidebar verticale et navigation des pages publiques — PR #73 | 29 août 2026 |

L'historique compte **128 commits**. Les deux signatures `codescooper` et `Code Scooper` correspondent au compte qui porte le noyau principal du dépôt. Les trois autres contributions humaines ci-dessus sont celles dont l'auteur et la fusion sont directement vérifiables dans Git et GitHub. Ce bilan ne transforme pas une idée, une discussion ou une aide informelle non documentée en contribution de code.

## Ce qu'AfroCodeurs est devenu au 31 août 2026

```mermaid
flowchart TD
    P[Problèmes réels] --> S[Solutions et AfroAtlas]
    P --> K[Connaissances et ressources]
    P --> J[Projets et roadmaps GitHub]
    M[AfroMakers] --> C[Communautés et entraide]
    C --> F[Forum, chat et messagerie]
    M --> D[Défis et Pixel CTF]
    M --> O[Opportunités et rémunérations]
    E[Événements] --> DI[Discord et rappels]
    R[Réputation et feedback] --> M
```

Le dépôt comprend aujourd'hui :

- **65 pages** ;
- **19 routes API** ;
- **28 domaines fonctionnels** ;
- **48 modèles de données Prisma** ;
- **25 migrations de base de données** ;
- **70 tests automatisés**, tous réussis lors du dernier audit local ;
- un build de production et la dernière CI du commit principal réussis.

Entre le premier commit et la version actuelle, l'écart Git représente **387 fichiers modifiés**, environ **42 198 lignes ajoutées** et **4 487 supprimées**. Ces nombres donnent une idée de l'effort, mais ils ne mesurent pas à eux seuls la qualité ni l'utilité du projet.

## Ce qui fonctionne aujourd'hui

Au **31 août 2026**, `afrocodeurs.org` répond correctement et redirige le public vers la page de construction. L'endpoint de santé renvoie un statut positif pour l'application et PostgreSQL. Le dernier pipeline CI du commit principal est vert, les 70 tests passent et le build de production aboutit.

Les crons automatisent notamment la publication de connaissances, le digest, la synchronisation des roadmaps et les rappels d'événements. Les dernières exécutions observées sont réussies, même si plusieurs indisponibilités temporaires du domaine ont provoqué des échecs le 30 août.

## Ce qui n'est pas encore prêt

Un bilan utile ne doit pas seulement montrer ce qui a été livré.

L'audit actuel des dépendances de production remonte **3 vulnérabilités critiques, 9 élevées et 4 modérées**, notamment dans la chaîne Auth.js et dans Next.js. Ces mises à niveau sont le premier blocage avant d'inviter une bêta externe.

Le parcours complet d'inscription doit également être retesté avec de vraies adresses : anti-robot, création du compte, vérification de l'email, connexion et récupération du mot de passe. Le spinner anti-robot qui a déjà tourné indéfiniment doit devenir un test de non-régression explicite.

Restent aussi à confirmer avant l'ouverture :

- la délivrabilité du domaine email et les boîtes de contact ;
- les informations légales ;
- la rotation et la présence des secrets de production ;
- les sauvegardes et un test réel de restauration ;
- la surveillance des erreurs et des crons ;
- la stratégie à long terme pour les médias ;
- la recette des parcours communautaires essentiels.

## Le verdict honnête

- **Test solo interne : possible**, derrière le portail de construction et avec des données non sensibles.
- **Bêta contrôlée externe : temporairement en attente**, jusqu'à la correction des vulnérabilités critiques et la validation de l'inscription/email.
- **Lancement public : pas encore**, tant que la sécurité, le légal, la supervision et les sauvegardes ne sont pas confirmés.

AfroCodeurs a donc franchi une étape réelle : la question n'est plus « peut-on construire cette plateforme ? ». La réponse existe dans le produit. La question est maintenant « peut-on l'ouvrir sans trahir la confiance des premières personnes qui vont l'utiliser ? ».

## La prochaine étape collective

Le prochain jalon n'est pas d'ajouter dix nouvelles fonctionnalités. Il est de rendre l'existant assez sûr, compréhensible et fiable pour une première vague de quelques testeurs.

La communauté peut déjà contribuer de plusieurs manières :

- relire et tester les parcours sur mobile et connexion limitée ;
- améliorer une ressource ou documenter un problème concret ;
- corriger une friction d'accessibilité ou de navigation ;
- traduire un texte ;
- renforcer les tests ;
- aider sur la sécurité, la sauvegarde ou l'observabilité ;
- proposer un retour reproductible plutôt qu'un simple « ça ne marche pas ».

Le projet a commencé avec un dépôt vide. Il est aujourd'hui assez riche pour être éprouvé par sa propre communauté. La suite dépendra moins du nombre de pages ajoutées que de notre capacité à écouter, corriger et construire ensemble.

**Des problèmes aux solutions, ensemble.**

---

## Version courte pour WhatsApp

🌍 **AfroCodeurs : où en est la plateforme ?**

Depuis le premier commit du 8 juin, AfroCodeurs est passé d'un socle Next.js à une plateforme communautaire avec profils, problèmes, ressources, projets GitHub, communautés, forum, messagerie, défis, opportunités, événements et bien plus.

Quelques chiffres au 31 août : **128 commits, 65 pages, 48 modèles de données et 70 tests réussis**. La plateforme fonctionne aujourd'hui sur un VPS et la base de données répond correctement.

Merci aux contributions de **Code Scooper**, **Aboudou François Mawutô Zinsou**, **AlmamyDEV** et **RoHsk14**, qui ont fait avancer le produit, l'interface et l'expérience communautaire.

Nous restons transparents : la plateforme n'est pas encore ouverte au public. Les prochaines priorités sont la sécurité des dépendances, la validation complète de l'inscription/email, les sauvegardes et la supervision.

La prochaine victoire ne sera pas d'ajouter encore plus de fonctions. Ce sera de rendre l'existant assez fiable pour accueillir une première bêta contrôlée. ✊🏾

## Série de publications proposée

1. **D'où vient AfroCodeurs ?** — le problème que la plateforme cherche à résoudre.
2. **Du 8 juin au 31 août** — la chronologie en huit dates.
3. **Ce que l'on peut déjà faire** — démonstration des parcours concrets.
4. **Les personnes derrière les évolutions** — focus sur les contributions fusionnées.
5. **Ce qui reste difficile** — sécurité, email, sauvegardes et qualité d'exploitation.
6. **Comment participer maintenant** — code, design, test, contenu, traduction et retours.

## Note de vérification

Ce bilan repose sur l'historique Git jusqu'au commit `8bfc7f3`, les pull requests fusionnées, les migrations, la structure applicative, les workflows GitHub Actions et les contrôles de production réalisés le 31 août 2026. Les contributions non présentes dans ces sources ne sont pas attribuées nominativement afin de ne pas inventer l'histoire du projet.
