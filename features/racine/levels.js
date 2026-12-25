// Défis d'initiation. Le dépôt est public, donc leur solution se devine en lisant ce fichier :
// ils ne rapportent pas de réputation. Ceux des membres restent en base.
const f = (path, text, more = {}) => ({ path, text, ...more });
export const NIVEAUX_OFFERTS = [
  { id: "grenier", record: 5, level: {
    title: "Le grenier de grand-mère", level: "Facile", decor: "harmattan", seve: 24, start: "/home/ananse",
    story: "Grand-mère a fermé le grenier du baobab et elle a oublié le mot de passe. Elle se souvient seulement de l'avoir caché tout près d'ici. Ouvrez le grenier et lisez sa recette.",
    vars: [{ name: "mot", kind: "mot" }],
    files: [
      f("/home/ananse/lisez-moi.txt", "Mon petit,\nLa porte du grenier s'ouvre avec porte.sh suivi du mot de passe.\nLe mot est dans un fichier caché. Son nom commence par un point.\nPS : j'ai peut-être oublié de rendre porte.sh exécutable."),
      f("/home/ananse/.memoire", "Pour ne pas oublier.\nmot de passe : {{mot}}"),
      f("/home/ananse/porte.sh", "#!/bin/bash\n# Usage : ./porte.sh <mot de passe>\n# Ouvre /grenier si le mot est le bon.", { mech: { args: "{{mot}}", ok: "Clac ! La porte du grenier s'ouvre.", fail: "La porte grince, mais reste fermée. Mauvais mot de passe.", effects: [{ do: "chmod", path: "/grenier", mode: "755" }] } }),
      f("/home/ananse/jardin/gombo.txt", "À cueillir avant midi."), f("/home/ananse/jardin/piment.txt", "Doucement avec celui-là."),
      { path: "/grenier", dir: true, mode: "700", owner: "root" },
      f("/grenier/recette.txt", "Sauce graine\n1. Piler les graines de palme.\n2. Laisser mijoter longtemps.\n3. Partager.", { owner: "root" }), f("/grenier/masque.txt", "Un masque très ancien.", { owner: "root" }),
    ],
    goals: [{ kind: "droits", path: "/grenier", mode: "755", label: "Ouvrir la porte du grenier" }, { kind: "lire", path: "/grenier/recette.txt", label: "Lire la recette de grand-mère" }],
    hints: ["« ls -a » montre aussi les fichiers cachés.", "« bash porte.sh mot » lance un script même s'il n'est pas exécutable."],
  } },
  { id: "termites", record: 6, level: {
    title: "Termites dans le tronc", level: "Moyen", decor: "pluies", seve: 34, start: "/home/ananse",
    story: "Le baobab perd sa sève : des programmes le rongent à chaque commande. Trouvez-les vite. Certains résistent, et l'un d'eux revient toujours. Cherchez ce qui le relance.",
    vars: [{ name: "nid", kind: "code" }],
    files: [
      f("/home/ananse/carnet.txt", "Un processus qui ignore « kill » s'arrête avec « kill -9 ».\nUn processus qui revient est souvent relancé par un service.\n« sudo -l » dit ce que j'ai le droit de faire en administrateur."),
      { path: "/opt/nid", dir: true, mode: "755", owner: "ananse" },
      f("/opt/nid/plan.txt", "Galerie {{nid}}. La reine dort ici. Tant que le nid est actif, elle renaît."),
      f("/opt/nid/oeufs/couvee-{{nid}}.bin", "...", { owner: "ananse" }), { path: "/opt/nid/oeufs", dir: true, mode: "755", owner: "ananse" },
      f("/var/cache/ecorce.txt", "Écorce grignotée."), f("/var/cache/miettes.txt", "Des miettes. Encore des miettes."), f("/etc/hotes.txt", "baobab"),
    ],
    sudo: ["systemctl"],
    services: [{ name: "nid", at: "/opt/nid", on: true, root: true, needs: [] }, { name: "ruche", at: "/home/ananse", on: true, root: true, needs: [] }],
    procs: [{ name: "soldat", user: "ananse", at: "/var/cache", drain: 1, stubborn: true, by: "" }, { name: "reine", user: "ananse", at: "/opt/nid", drain: 2, stubborn: false, by: "nid" }],
    goals: [{ kind: "tue", name: "soldat", label: "Chasser le soldat" }, { kind: "tue", name: "reine", label: "Chasser la reine pour de bon" }, { kind: "absent", path: "/opt/nid/oeufs", label: "Détruire le dossier des œufs" }],
    hints: ["« ps aux » montre qui consomme la sève.", "Arrêtez le nid avant la reine : sudo systemctl stop …"],
  } },
  { id: "griot", record: 8, level: {
    title: "Le griot sans voix", level: "Difficile", decor: "indigo", seve: 32, start: "/home/ananse",
    story: "Le service « griot » ne parle plus. Un intrus a saturé la palabre en frappant à la porte plus que tous les autres. Trouvez son nom dans le journal, inscrivez-le sur la liste des interdits, puis rendez sa voix au griot.",
    vars: [{ name: "intrus", kind: "mot" }, { name: "port", kind: "nombre" }],
    files: [
      f("/home/ananse/mission.txt", "Le journal est dans /var/log. Il est trop long pour être lu à l'œil.\nLa liste des interdits : /etc/griot/interdits.txt, un nom par ligne.\nSi le griot refuse de démarrer, son propre journal dit pourquoi."),
      f("/var/log/palabre.log", "", { owner: "root", noise: { lines: 240, pattern: "{heure} porte {n} refus {nom}", star: "{{intrus}}" } }),
      f("/etc/griot/interdits.txt", "", { owner: "ananse" }),
      f("/etc/griot/griot.conf", "# Réglages du griot\nport={{port}}\nvoix=muette\nlangue=toutes", { owner: "root" }),
      f("/etc/griot/griot.conf.ancien", "# Réglages du griot\nport={{port}}\nvoix=haute\nlangue=toutes", { owner: "root" }),
      f("/var/log/ancien.log", "Rien à signaler.", { owner: "root" }), f("/srv/contes/ananse.txt", "Ananse voulait enfermer toute la sagesse dans une calebasse."),
    ],
    sudo: ["sed", "cp", "systemctl"],
    services: [{ name: "griot", at: "/etc/griot", on: false, root: true, needs: [{ path: "/etc/griot/interdits.txt", line: "{{intrus}}", why: "l'intrus n'est pas dans interdits.txt" }, { path: "/etc/griot/griot.conf", line: "voix=haute", why: "la voix est coupée dans griot.conf" }] }],
    procs: [{ name: "criquet", user: "ananse", at: "/var/log", drain: 1, stubborn: false, by: "" }],
    goals: [{ kind: "egal", path: "/etc/griot/interdits.txt", text: "{{intrus}}", label: "Inscrire l'intrus, et lui seul, sur la liste" }, { kind: "service", name: "griot", on: true, label: "Rendre sa voix au griot" }],
    hints: ["Pour compter : … | sort | uniq -c | sort -n", "Comparez griot.conf et griot.conf.ancien avec diff."],
  } },
];
