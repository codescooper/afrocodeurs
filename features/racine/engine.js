// Moteur « Racine » (Défis) : un terminal Linux simulé, piloté par un défi décrit en données.
// Pur : aucun accès au navigateur ni au réseau, le hasard est fourni par l'appelant.
// Un défi n'est jamais du code : rien de ce qu'écrit un créateur n'est exécuté.
import { TooMuch, burn, compile, fuel } from "./motif.js";

export const USER = "ananse";
export const HOME = "/home/ananse";
export const MAX = { nodes: 120, text: 6000, file: 20000, lines: 600, line: 1000, cmd: 400, steps: 8, source: 60000, total: 150000, fuel: 3_000_000 };
const SHOW = 30; // lignes affichées au plus : au-delà, il faut filtrer

const MOTS = ["kente", "djembe", "sahel", "harmattan", "karite", "bissap", "kora", "balafon", "lagune", "savane", "cauri", "attieke", "sankofa", "mangue", "tamarin", "calao"];
const NOMS = ["awa", "kofi", "mariam", "sekou", "fatou", "yao", "aminata", "issa", "nia", "moussa", "adjoa", "ibrahim"];

// ───────────────────────── Aide ─────────────────────────
export const MAN = {
  ls: ["liste le contenu d'un dossier", "ls · ls -a (cachés) · ls -l (droits) · ls /var"],
  cd: ["change de dossier", "cd /var/log · cd .. (remonter) · cd (maison)"],
  pwd: ["affiche le dossier courant", "pwd"],
  cat: ["affiche un fichier", "cat note.txt"],
  head: ["affiche le début", "head -n 5 journal.log"],
  tail: ["affiche la fin", "tail -n 5 journal.log"],
  grep: ["garde les lignes qui contiennent un motif", "grep erreur f.log · -i sans casse · -v inverse · -c compte · -n numéros · -r dossier · -E étendu"],
  find: ["cherche des fichiers", 'find / -name "*.log" · -type f|d · -user root · -perm 777'],
  sort: ["trie les lignes", "sort f · sort -n (nombres) · sort -r (inverse)"],
  uniq: ["fusionne les lignes identiques voisines", "sort f | uniq -c (compte)"],
  wc: ["compte lignes, mots, caractères", "wc -l f"],
  cut: ["découpe des colonnes", 'cut -d " " -f 2 f'],
  awk: ["affiche des colonnes", "awk '{print $2}' f"],
  sed: ["remplace du texte", "sed 's/ancien/nouveau/' f · sed -i … modifie le fichier"],
  tr: ["remplace des caractères", "tr a-z A-Z · tr -d x"],
  rev: ["retourne chaque ligne", "rev f"],
  base64: ["encode ou décode", "base64 -d f"],
  diff: ["compare deux fichiers", "diff ancien nouveau"],
  echo: ["écrit un texte", 'echo "texte" > f (remplace) · >> f (ajoute)'],
  touch: ["crée un fichier vide", "touch f"],
  mkdir: ["crée un dossier", "mkdir -p a/b"],
  rm: ["supprime", "rm f · rm -r dossier"],
  cp: ["copie", "cp source destination"],
  mv: ["déplace ou renomme", "mv source destination"],
  chmod: ["change les droits", "chmod +x script.sh · chmod 600 secret"],
  ps: ["liste les processus", "ps aux"],
  pgrep: ["trouve le numéro d'un processus", "pgrep nom"],
  kill: ["arrête un processus", "kill 1234 · kill -9 1234 (de force)"],
  systemctl: ["pilote les services", "systemctl list-units · status nom · start nom · stop nom"],
  journalctl: ["lit le journal d'un service", "journalctl -u nom"],
  sudo: ["agit en administrateur", "sudo -l (ce qui est permis) · sudo commande"],
  bash: ["lance un script", "./script.sh · bash script.sh"],
  man: ["explique une commande", "man grep"],
  history: ["liste les commandes tapées", "history"],
  whoami: ["affiche votre nom", "whoami"],
};
const FREE = new Set(["help", "man", "pwd", "history", "clear", "whoami", "echo"]);

// ───────────────────────── Lecture prudente d'un défi ─────────────────────────
// PostgreSQL refuse le caractère nul et les demi-caractères Unicode dans du JSON.
const well = (x) => (x.toWellFormed ? x.toWellFormed() : x); // absent des navigateurs d'avant 2023
const CTRL = /[\u0000-\u0008\u000b-\u001f\u007f\ue000\ue001]/g;
const str = (x, n, d = "") => (typeof x === "string" ? well(x.replace(CTRL, "").slice(0, n)) : d);
const int = (x, a, b, d) => (Number.isFinite(+x) && x !== null && x !== "" ? Math.min(b, Math.max(a, Math.round(+x))) : d);
const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n).filter((v) => v && typeof v === "object") : []);
const one = (x, list) => (list.includes(x) ? x : list[0]);
const mode = (x, d) => (/^[0-7]{3}$/.test(x) ? x : d);

export const DECORS = ["indigo", "harmattan", "pluies"];
export const NIVEAUX = ["Facile", "Moyen", "Difficile"];
export const GOALS = ["lire", "egal", "ligne", "present", "absent", "service", "tue", "droits", "lieu"];
export const EFFECTS = ["chmod", "write", "rm", "start", "stop"];

/** Reconstruit un défi champ par champ : tout ce qui n'est pas prévu disparaît. */
export function clean(x) {
  const o = x && typeof x === "object" ? x : {};
  const path = (p) => str(p, 160).trim().replace(/\/+$/, "") || "/";
  return {
    v: 1,
    title: str(o.title, 60).trim(), story: str(o.story, 800), level: one(o.level, NIVEAUX), decor: one(o.decor, DECORS),
    seve: int(o.seve, 5, 200, 40), start: path(o.start || HOME),
    sudo: (Array.isArray(o.sudo) ? o.sudo : []).filter((c) => typeof c === "string" && Object.hasOwn(MAN, c) && c !== "sudo").slice(0, 40),
    vars: arr(o.vars, 8).map((v) => ({ name: str(v.name, 16), kind: one(v.kind, ["code", "nombre", "mot", "prenom", "choix"]), list: str(v.list, 300) })),
    files: arr(o.files, 80).map((f) => {
      const dir = f.dir === true;
      const r = { path: path(f.path), dir, mode: mode(f.mode, dir ? "755" : "644"), owner: one(f.owner, [USER, "root"]) };
      if (dir) return r;
      r.text = str(f.text, MAX.text);
      if (f.noise && typeof f.noise === "object") r.noise = { lines: int(f.noise.lines, 10, 400, 120), pattern: str(f.noise.pattern, 120, "{nom} connexion refusée"), star: str(f.noise.star, 60) };
      if (f.mech && typeof f.mech === "object") r.mech = {
        args: str(f.mech.args, 120), ok: str(f.mech.ok, 300), fail: str(f.mech.fail, 300),
        effects: arr(f.mech.effects, 8).map((e) => ({ do: one(e.do, EFFECTS), path: str(e.path, 160), mode: mode(e.mode, "755"), text: str(e.text, 1000), name: str(e.name, 24) })),
      };
      return r;
    }),
    services: arr(o.services, 8).map((s) => ({ name: str(s.name, 24), at: path(s.at), on: s.on === true, root: s.root === true, needs: arr(s.needs, 5).map((n) => ({ path: path(n.path), line: str(n.line, 200), why: str(n.why, 200) })) })),
    procs: arr(o.procs, 10).map((p) => ({ name: str(p.name, 24), user: one(p.user, [USER, "root"]), at: path(p.at), drain: int(p.drain, 0, 5, 1), stubborn: p.stubborn === true, by: str(p.by, 24) })),
    goals: arr(o.goals, 8).map((g) => ({ kind: one(g.kind, GOALS), label: str(g.label, 140), path: str(g.path, 160), text: str(g.text, 300), name: str(g.name, 24), on: g.on !== false, mode: mode(g.mode, "755") })),
    hints: (Array.isArray(o.hints) ? o.hints : []).filter((h) => typeof h === "string" && h.trim()).slice(0, 5).map((h) => h.slice(0, 300)),
  };
}

const SEG = /^[\p{L}\d._-]{1,40}$/u;
const VAR = /\{\{([a-z]{1,16})\}\}/g;
export function badPath(p) {
  if (p === "/") return "";
  if (!p.startsWith("/")) return "le chemin doit commencer par /";
  const s = p.slice(1).replace(VAR, "x").split("/");
  if (s.length > 7) return "chemin trop profond (7 niveaux au plus)";
  if (s.some((q) => q === "." || q === ".." || !SEG.test(q))) return "nom refusé : lettres, chiffres, point, tiret et _ seulement";
  return "";
}

/** Erreurs de construction, en clair, avec l'onglet concerné. */
export function problems(level) {
  const e = [], say = (tab, msg) => e.push({ tab, msg });
  if (level.title.length < 3) say("histoire", "Donnez un titre d'au moins 3 lettres.");
  if (!level.story.trim()) say("histoire", "Écrivez l'histoire : le joueur doit savoir pourquoi il est là.");
  const names = level.vars.map((v) => v.name);
  for (const v of level.vars) {
    if (!/^[a-z]{1,16}$/.test(v.name)) say("secrets", `Secret « ${v.name} » : lettres minuscules sans accent seulement.`);
    if (names.indexOf(v.name) !== names.lastIndexOf(v.name)) say("secrets", `Le secret « ${v.name} » existe deux fois.`);
    if (v.kind === "choix" && v.list.split(",").filter((s) => s.trim()).length < 2) say("secrets", `Secret « ${v.name} » : proposez au moins deux valeurs, séparées par des virgules.`);
  }
  for (const [, k] of JSON.stringify(level).matchAll(VAR)) if (!names.includes(k)) say("secrets", `{{${k}}} est utilisé mais ce secret n'existe pas.`);
  const seen = new Set();
  for (const f of level.files) {
    const b = badPath(f.path);
    if (b) say("arbre", `${f.path} : ${b}.`);
    if (seen.has(f.path)) say("arbre", `${f.path} existe deux fois.`);
    seen.add(f.path);
    if (level.files.some((g) => !g.dir && g !== f && f.path.startsWith(g.path + "/"))) say("arbre", `${f.path} est rangé dans un fichier, pas dans un dossier.`);
    if (f.mech && !f.text.trim()) say("arbre", `${f.path} : écrivez le contenu du script. Le joueur peut le lire avec cat.`);
    for (const x of f.mech ? f.mech.effects : []) {
      if ((x.do === "start" || x.do === "stop") ? !level.services.some((s) => s.name === x.name) : badPath(x.path)) say("arbre", `${f.path} : un effet du script vise une cible invalide.`);
    }
  }
  for (const p of [level.start, ...level.services.map((s) => s.at), ...level.procs.map((s) => s.at)]) if (badPath(p)) say("arbre", `${p} : ${badPath(p)}.`);
  if (new Set(level.services.map((s) => s.name)).size !== level.services.length) say("dangers", "Deux services portent le même nom.");
  if (new Set(level.procs.map((s) => s.name)).size !== level.procs.length) say("dangers", "Deux termites portent le même nom.");
  for (const s of [...level.services, ...level.procs]) if (!/^[a-z][a-z0-9-]{1,23}$/.test(s.name)) say("dangers", `« ${s.name} » : le nom doit être en minuscules, sans espace ni accent.`);
  for (const p of level.procs) if (p.by && !level.services.some((s) => s.name === p.by)) say("dangers", `${p.name} est relancé par « ${p.by} », un service qui n'existe pas.`);
  if (!level.goals.length) say("buts", "Ajoutez au moins un but.");
  for (const g of level.goals) {
    if (!g.label.trim()) say("buts", "Chaque but doit avoir une phrase pour le joueur.");
    if (g.kind === "service" && !level.services.some((s) => s.name === g.name)) say("buts", `Le but « ${g.label} » vise un service qui n'existe pas.`);
    if (g.kind === "tue" && !level.procs.some((s) => s.name === g.name)) say("buts", `Le but « ${g.label} » vise un termite qui n'existe pas.`);
    if (!["service", "tue"].includes(g.kind) && badPath(g.path)) say("buts", `Le but « ${g.label} » : ${badPath(g.path)}.`);
    if (["egal", "ligne"].includes(g.kind) && !g.text.trim()) say("buts", `Le but « ${g.label} » : indiquez le texte attendu.`);
  }
  if (JSON.stringify(level).length > MAX.source) say("arbre", "Le défi est trop long : raccourcissez vos fichiers.");
  if (!e.length) {
    try {
      const s = create(level, seeded(1));
      if (Object.keys(s.fs).length > MAX.nodes) say("arbre", "Trop de dossiers et de fichiers.");
      if (!s.fs[s.cwd] || !s.fs[s.cwd].d) say("histoire", "Le dossier de départ n'existe pas.");
      // Avec des secrets, un but peut être atteint d'avance pour certains tirages seulement.
      for (let i = 1; i <= 16; i++) if (checkGoals(create(level, seeded(i))).every(Boolean)) { say("buts", "Tous les buts peuvent être déjà atteints au départ."); break; }
    } catch (x) { say("arbre", x.message); }
  }
  const once = new Set();
  return e.filter((x) => !once.has(x.msg) && once.add(x.msg));
}

/** Hasard reproductible, pour les tests seulement. */
export function seeded(a) {
  return (n) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

// ───────────────────────── Création d'une partie ─────────────────────────
/** @param rnd rnd(n) → entier de 0 à n-1 */
export function create(raw, rnd) {
  const level = clean(raw);
  const pick = (l) => l[rnd(l.length)];
  const fixed = JSON.stringify(level).toLowerCase();
  const vars = {};
  for (const v of level.vars) {
    const draw = {
      code: () => Array.from({ length: 6 }, () => "0123456789abcdef"[rnd(16)]).join(""),
      nombre: () => String(1000 + rnd(9000)),
      mot: () => pick(MOTS), prenom: () => pick(NOMS),
      choix: () => pick(v.list.split(",").map((s) => s.trim().slice(0, 40)).filter(Boolean)) || "x",
    }[v.kind];
    let val = draw();
    // Une valeur déjà écrite ailleurs dans le défi prêterait à confusion.
    for (let i = 0; i < 60 && (Object.values(vars).includes(val) || (v.kind !== "choix" && fixed.includes(val))); i++) val = draw();
    vars[v.name] = val;
  }
  const sub = (x) => typeof x === "string" ? x.replace(VAR, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m))
    : Array.isArray(x) ? x.map(sub) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sub(v)])) : x;
  const L = sub({ ...level, vars: [] });

  const fs = { "/": { d: true, m: "755", o: "root" } };
  const parents = (p) => {
    const s = p.split("/").slice(1, -1);
    s.reduce((a, q) => { const n = a + "/" + q; if (!fs[n]) fs[n] = { d: true, m: "755", o: n.startsWith(HOME) ? USER : "root" }; return n; }, "");
  };
  const dirAt = (p) => { if (p === "/") return; parents(p + "/x"); };
  dirAt(HOME); dirAt(L.start);
  let left = MAX.total * 0.8;
  for (const f of L.files) {
    parents(f.path);
    if (f.path === "/") { fs["/"].m = f.mode; continue; }
    if (f.dir) fs[f.path] = { d: true, m: f.mode, o: f.owner };
    else {
      const n = { c: f.text, m: f.mode, o: f.owner };
      if (f.noise) n.c = noise(f.noise, rnd, f.text);
      n.c = well(n.c.slice(0, Math.min(MAX.file, left)));
      left -= n.c.length;
      if (f.mech) n.x = f.mech;
      fs[f.path] = n;
    }
  }
  for (const s of [...L.services, ...L.procs]) dirAt(s.at);
  let pid = 300 + rnd(400);
  const s = {
    v: 0, title: L.title, story: L.story, decor: L.decor, seve: L.seve, max: L.seve, used: 0, status: "play", cwd: L.start, sudo: L.sudo,
    vars, fs, goals: L.goals, hints: L.hints, given: 0,
    svcs: L.services.map((x) => ({ ...x, seen: false, log: [] })),
    procs: L.procs.map((x) => ({ ...x, pid: (pid += 7 + rnd(180)), dead: false, seen: false })),
    seen: {}, read: {}, sol: [], hist: [],
  };
  see(s, s.cwd);
  return s;
}

/** Journal bruité : la valeur « star » y revient plus souvent que les autres. */
function noise(n, rnd, head) {
  const others = NOMS.concat(MOTS).filter((x) => x !== n.star);
  while (others.length > 7) others.splice(rnd(others.length), 1);
  const bag = [];
  const top = Math.ceil(n.lines * 0.24);
  for (let i = 0; i < (n.star ? top : 0); i++) bag.push(n.star);
  while (bag.length < n.lines) bag.push(others[bag.length % others.length]);
  for (let i = bag.length - 1; i > 0; i--) { const j = rnd(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  let t = 6 * 3600;
  const two = (x) => String(x).padStart(2, "0");
  const lines = bag.map((w) => {
    t += 5 + rnd(140);
    const h = `${two(Math.floor(t / 3600) % 24)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
    return n.pattern.replaceAll("{heure}", h).replaceAll("{nom}", w).replaceAll("{n}", String(100 + rnd(900))).slice(0, 200);
  });
  return (head ? head.replace(/\n?$/, "\n") : "") + lines.join("\n");
}

// ───────────────────────── Fichiers et droits ─────────────────────────
const parent = (p) => p.slice(0, p.lastIndexOf("/")) || "/";
const base = (p) => p.slice(p.lastIndexOf("/") + 1) || "/";
const join = (d, n) => (d === "/" ? "/" + n : d + "/" + n);
const kids = (s, d) => Object.keys(s.fs).filter((p) => p !== "/" && parent(p) === d).sort((a, b) => base(a).localeCompare(base(b)));
function norm(cwd, p) {
  const out = [];
  for (const q of (p.startsWith("/") ? p : cwd + "/" + p).split("/")) { if (q === "" || q === ".") continue; if (q === "..") out.pop(); else out.push(q); }
  return "/" + out.join("/");
}
const can = (n, bit, root) => root || (+(n.o === USER ? n.m[0] : n.m[2]) & bit) !== 0;
function see(s, p) { for (let q = p; ; q = parent(q)) { if (!s.seen[q]) s.seen[q] = 1; if (q === "/") break; } }

class Fail extends Error {}
class Usage extends Error {} // erreur de saisie : ne coûte rien
const NO = "Aucun fichier ou dossier de ce nom", DENY = "Permission non accordée";

function walk(c, p, name) { // vérifie le droit de traverser tous les dossiers parents
  const s = c.s;
  let q = "";
  for (const part of p.split("/").slice(1, -1)) {
    const d = s.fs[q || "/"];
    if (d && d.d && !can(d, 1, c.root)) { c.ev.push({ t: "deny", path: q || "/" }); throw new Fail(`${name}: ${DENY}`); }
    q += "/" + part;
    if (!s.fs[q]) throw new Fail(`${name}: ${NO}`);
    if (!s.fs[q].d) throw new Fail(`${name}: N'est pas un dossier`);
  }
  const d = s.fs[parent(p)];
  if (p !== "/" && !can(d, 1, c.root)) { see(s, parent(p)); c.ev.push({ t: "deny", path: parent(p) }); throw new Fail(`${name}: ${DENY}`); }
}
function get(c, arg) {
  burn(500);
  const p = norm(c.s.cwd, arg);
  walk(c, p, arg);
  const n = c.s.fs[p];
  if (!n) throw new Fail(`${arg}: ${NO}`);
  return [p, n];
}
function readFile(c, arg) {
  const [p, n] = get(c, arg);
  see(c.s, p);
  if (n.d) throw new Fail(`${arg}: est un dossier`);
  if (!can(n, 4, c.root)) { c.ev.push({ t: "deny", path: p }); throw new Fail(`${arg}: ${DENY}`); }
  burn(n.c.length);
  c.ev.push({ t: "read", path: p });
  return n.c === "" ? [] : n.c.replace(/\n$/, "").split("\n");
}
function writeFile(c, arg, lines, append) {
  const s = c.s, p = norm(s.cwd, arg);
  walk(c, p, arg);
  if (!badPathReal(p)) throw new Fail(`${arg}: nom refusé`);
  let n = s.fs[p];
  if (n && n.d) throw new Fail(`${arg}: est un dossier`);
  if (n ? !can(n, 2, c.root) : !can(s.fs[parent(p)], 2, c.root)) { c.ev.push({ t: "deny", path: n ? p : parent(p) }); throw new Fail(`${arg}: ${DENY}`); }
  const body = lines.length ? well(lines.join("\n")) + "\n" : "";
  const text = append && n ? (n.c === "" ? "" : n.c.replace(/\n?$/, "\n")) + body : body;
  if (text.length > MAX.file || weight(s) + text.length > MAX.total) throw new Fail(`${arg}: plus de place dans l'arbre`);
  if (n) n.c = text;
  else { room(s); n = s.fs[p] = { c: text, m: "644", o: c.root ? "root" : USER }; }
  see(s, p);
  c.ev.push({ t: "write", path: p });
}
const weight = (s) => Object.values(s.fs).reduce((n, f) => n + (f.d ? 0 : f.c.length), 0);
const badPathReal = (p) => p.split("/").slice(1).every((q) => SEG.test(q)) && p.split("/").length <= 9;
const room = (s) => { if (Object.keys(s.fs).length >= MAX.nodes + 60) throw new Fail("Plus de place dans l'arbre"); };
function removable(c, p, arg) {
  if (p === "/" || c.s.cwd === p || c.s.cwd.startsWith(p + "/")) throw new Fail(`${arg}: dossier en cours d'utilisation`);
  if (!can(c.s.fs[parent(p)], 2, c.root)) { c.ev.push({ t: "deny", path: p }); throw new Fail(`${arg}: ${DENY}`); }
}
function del(s, p) { for (const q of Object.keys(s.fs)) if (q === p || q.startsWith(p + "/")) { delete s.fs[q]; delete s.seen[q]; delete s.read[q]; } }

// ───────────────────────── Options ─────────────────────────
function opts(cmd, args, flags, valued = "") {
  const o = {}, rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") { rest.push(...args.slice(i + 1)); break; }
    if (!/^-./.test(a)) { rest.push(a); continue; }
    for (let j = 1; j < a.length; j++) {
      const f = a[j];
      if (valued.includes(f)) { o[f] = a.slice(j + 1) || args[++i]; if (o[f] === undefined) throw new Usage(`${cmd}: l'option -${f} attend une valeur`); break; }
      if (!flags.includes(f)) throw new Usage(`${cmd}: option « ${a} » inconnue ici. Tapez : man ${cmd}`);
      o[f] = true;
    }
  }
  return [o, rest];
}
/** Texte à traiter : les fichiers donnés, sinon ce qui arrive par le tuyau. */
function input(c, cmd, files) {
  if (files.length) return files.flatMap((f) => readFile(c, f));
  if (c.in) return c.in;
  throw new Usage(`${cmd}: donnez un fichier, ou envoyez du texte avec |`);
}
const need = (ok, msg) => { if (!ok) throw new Usage(msg); };
const num = (x, cmd) => { need(/^\d{1,5}$/.test(x), `${cmd}: « ${x} » n'est pas un nombre`); return +x; };
function motif(p, o, cmd) { try { return compile(p, o); } catch (e) { throw new Usage(`${cmd}: motif invalide (${e.message})`); } }
const rights = (n) => (n.d ? "d" : "-") + [...n.m].map((d) => ((d & 4 ? "r" : "-") + (d & 2 ? "w" : "-") + (d & 1 ? "x" : "-"))).join("");
const glob = (g) => compile("^" + [...g].map((ch) => (ch === "*" ? ".*" : ch === "?" ? "." : /[\p{L}\d]/u.test(ch) ? ch : "\\" + ch)).join("") + "$");
/** Applique fn à chaque argument ; une erreur n'empêche pas les suivants. */
function each(c, list, fn) { const out = []; for (const a of list) { try { for (const l of fn(a) || []) out.push(l); } catch (e) { if (!(e instanceof Fail)) throw e; c.fail(e.message); } } return out; }

function findService(c, name) {
  const v = c.s.svcs.find((x) => x.name === (name || "").replace(/\.service$/, ""));
  if (!v) throw new Fail(`Le service « ${name} » est introuvable`);
  v.seen = true; see(c.s, v.at);
  return v;
}
function startService(c, v) {
  if (v.on) return true;
  for (const n of v.needs) {
    const f = c.s.fs[n.path];
    if (!f || f.d || (n.line && !f.c.split("\n").some((l) => l.trim() === n.line.trim()))) {
      v.log.push(`échec du démarrage : ${n.why || "configuration invalide dans " + n.path}`);
      c.ev.push({ t: "svcfail", name: v.name });
      return false;
    }
  }
  v.on = true; v.log.push("démarré"); c.ev.push({ t: "svc", name: v.name, on: true });
  return true;
}
function stopService(c, v) { if (!v.on) return; v.on = false; v.log.push("arrêté"); c.ev.push({ t: "svc", name: v.name, on: false }); }

// ───────────────────────── Commandes ─────────────────────────
const C = {
  help: () => ["Commandes disponibles. « man nom » donne des exemples, et ne coûte rien.", ...Object.entries(MAN).map(([k, v]) => `  ${k.padEnd(11)} ${v[0]}`)],
  man: (c, a) => { need(a[0], "man: de quelle commande ?"); need(Object.hasOwn(MAN, a[0]), `man: rien sur « ${a[0]} »`); return [`${a[0]} : ${MAN[a[0]][0]}`, ...MAN[a[0]][1].split(" · ").map((x) => "  " + x)]; },
  pwd: (c) => [c.s.cwd],
  whoami: (c) => [c.root ? "root" : USER],
  history: (c) => c.s.hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`),
  clear: (c) => { c.ev.push({ t: "clear" }); return []; },
  echo: (c, a) => [(a[0] === "-n" ? a.slice(1) : a).join(" ")],
  cd(c, a) {
    need(a.length < 2, "cd: un seul dossier à la fois");
    const [p, n] = get(c, a[0] || HOME);
    if (!n.d) throw new Fail(`cd: ${a[0]}: N'est pas un dossier`);
    see(c.s, p);
    if (!can(n, 1, false)) { c.ev.push({ t: "deny", path: p }); throw new Fail(`cd: ${a[0]}: ${DENY}`); }
    c.ev.push({ t: "move", from: c.s.cwd, to: p });
    c.s.cwd = p;
    return [];
  },
  ls(c, args) {
    const [o, rest] = opts("ls", args, "alAh1F");
    const list = rest.length ? rest : ["."];
    const row = (p, n, name) => {
      const mark = n.d && name !== "/" ? "/" : !n.d && /[1357]/.test(n.m) ? "*" : "";
      return o.l ? `${rights(n)} ${n.o.padEnd(6)} ${String(n.d ? 0 : n.c.length).padStart(5)} ${name}${mark}` : name + mark;
    };
    return each(c, list, (a) => {
      const [p, n] = get(c, a);
      see(c.s, p);
      if (!n.d) return [row(p, n, a)];
      if (!can(n, 4, c.root)) { c.ev.push({ t: "deny", path: p }); throw new Fail(`ls: impossible d'ouvrir « ${a} »: ${DENY}`); }
      const k = kids(c.s, p).filter((q) => o.a || o.A || !base(q).startsWith("."));
      k.forEach((q) => see(c.s, q));
      c.s.seen[p] = 2;
      c.ev.push({ t: "reveal", path: p, n: k.length });
      const rows = k.map((q) => row(q, c.s.fs[q], base(q)));
      const inline = !o.l && !o["1"] && !c.piped;
      return [...(list.length > 1 ? [`${a}:`] : []), ...(inline && rows.length ? [rows.join("   ")] : rows)];
    });
  },
  cat(c, a) { const [, r] = opts("cat", a, ""); if (!r.length) return input(c, "cat", r); const out = each(c, r, (f) => readFile(c, f)); if (!c.piped) r.forEach((f) => { const p = norm(c.s.cwd, f); if (c.s.fs[p] && can(c.s.fs[p], 4, c.root)) c.s.read[p] = 1; }); return out; },
  head(c, a) { const [o, r] = opts("head", a.map((x) => x.replace(/^-(\d+)$/, "-n$1")), "", "n"); return input(c, "head", r).slice(0, num(o.n || "10", "head")); },
  tail(c, a) { const [o, r] = opts("tail", a.map((x) => x.replace(/^-(\d+)$/, "-n$1")), "", "n"); const n = num(o.n || "10", "tail"); return n ? input(c, "tail", r).slice(-n) : []; },
  grep(c, a) {
    const [o, r] = opts("grep", a, "invcrRlEFhH", "e");
    const pat = o.e !== undefined ? o.e : r.shift();
    need(pat !== undefined, "grep: quel texte cherchez-vous ?");
    const m = motif(pat, { ext: o.E, i: o.i, fixed: o.F }, "grep");
    const run = (lines, name) => {
      const hit = lines.map((l, i) => [l, i + 1]).filter(([l]) => m.test(l) !== !!o.v);
      if (o.l) return hit.length ? [name] : [];
      const pre = name ? name + ":" : "";
      if (o.c) return [pre + hit.length];
      return hit.map(([l, i]) => pre + (o.n ? i + ":" : "") + l);
    };
    let out;
    if (o.r || o.R) {
      out = each(c, r.length ? r : ["."], (x) => {
        const [p] = get(c, x);
        const fl = tree(c, p).filter((q) => !c.s.fs[q].d);
        return each(c, fl, (q) => { const h = run(readFile(c, q), q); if (!h.length || (o.c && h[0].endsWith(":0"))) return []; return h; });
      });
    } else if (r.length) out = each(c, r, (f) => run(readFile(c, f), (r.length > 1 && !o.h) || o.H || o.l ? f : ""));
    else out = run(input(c, "grep", r), "");
    if (!out.length) c.code = 1;
    return out;
  },
  find(c, a) {
    const at = []; let i = 0;
    while (i < a.length && !a[i].startsWith("-")) at.push(a[i++]);
    const tests = [];
    for (; i < a.length; i += 2) {
      const k = a[i], v = a[i + 1];
      need(["-name", "-iname", "-type", "-user", "-perm"].includes(k), `find: « ${k} » inconnu ici. Tapez : man find`);
      need(v !== undefined, `find: ${k} attend une valeur`);
      if (k === "-name") { const g = glob(v); tests.push((p) => g.test(base(p))); }
      if (k === "-iname") { const g = glob(v.toLowerCase()); tests.push((p) => g.test(base(p).toLowerCase())); }
      if (k === "-type") { need(v === "f" || v === "d", "find: -type f (fichiers) ou d (dossiers)"); tests.push((p, n) => !!n.d === (v === "d")); }
      if (k === "-user") tests.push((p, n) => n.o === v);
      if (k === "-perm") { need(/^[0-7]{3}$/.test(v), "find: -perm attend trois chiffres, par exemple 777"); tests.push((p, n) => n.m === v); }
    }
    return each(c, at.length ? at : ["."], (x) => {
      const [p] = get(c, x);
      const hit = tree(c, p).filter((q) => tests.every((t) => t(q, c.s.fs[q])));
      hit.forEach((q) => see(c.s, q));
      c.ev.push({ t: "reveal", path: p, n: hit.length });
      return hit.map((q) => (x.startsWith("/") ? q : q === p ? x : (x + q.slice(p === "/" ? 0 : p.length)).replace(/\/+/g, "/")));
    });
  },
  sort(c, a) { const [o, r] = opts("sort", a, "nru"); let l = [...input(c, "sort", r)]; const v = (x) => parseFloat(x) || 0; l.sort((x, y) => (o.n ? v(x) - v(y) : 0) || x.localeCompare(y)); if (o.r) l.reverse(); if (o.u) l = [...new Set(l)]; return l; },
  uniq(c, a) { const [o, r] = opts("uniq", a, "cdu"); const g = []; for (const l of input(c, "uniq", r)) { const e = g.at(-1); if (e && e[0] === l) e[1]++; else g.push([l, 1]); } return g.filter((e) => (!o.d || e[1] > 1) && (!o.u || e[1] === 1)).map((e) => (o.c ? String(e[1]).padStart(7) + " " + e[0] : e[0])); },
  wc(c, a) { const [o, r] = opts("wc", a, "lwc"); const l = input(c, "wc", r), all = !o.l && !o.w && !o.c, out = []; if (o.l || all) out.push(l.length); if (o.w || all) out.push(l.join(" ").split(/\s+/).filter(Boolean).length); if (o.c || all) out.push(l.reduce((n, x) => n + x.length + 1, 0)); return [out.join(" ")]; },
  cut(c, a) {
    const [o, r] = opts("cut", a, "", "dfc"); need(o.f || o.c, "cut: indiquez les colonnes avec -f, par exemple -f 2");
    const spans = (o.f || o.c).split(",").map((x) => { const m = /^(\d*)(-?)(\d*)$/.exec(x); need(m && (m[1] || m[3]), `cut: colonnes « ${x} » invalides`); return [+(m[1] || 1), m[2] ? +(m[3] || 1e6) : +m[1]]; });
    const keep = (_, i) => spans.some(([x, y]) => i + 1 >= x && i + 1 <= y), d = o.d ?? "\t";
    need(o.c || d.length === 1, "cut: le séparateur doit être un seul caractère, par exemple -d ' '");
    return input(c, "cut", r).map((l) => (o.c ? [...l].filter(keep).join("") : l.includes(d) ? l.split(d).filter(keep).join(d) : l));
  },
  awk(c, a) {
    const [o, r] = opts("awk", a, "", "F"); const m = /^\s*\{\s*print\s*(.*?)\s*\}\s*$/.exec(r.shift() || "");
    need(m && /^(\$(\d+|NF)(\s*,\s*\$(\d+|NF))*)?$/.test(m[1]), "awk: seule la forme '{print $1, $3}' existe ici");
    const cols = m[1] ? m[1].split(",").map((x) => x.trim().slice(1)) : ["0"];
    return input(c, "awk", r).map((l) => { const w = o.F ? l.split(o.F) : l.trim().split(/\s+/); return cols.map((k) => (k === "0" ? l : k === "NF" ? w.at(-1) : w[k - 1] ?? "")).join(" "); });
  },
  sed(c, a) {
    const [o, r] = opts("sed", a, "inE"); const e = r.shift(); need(e, "sed: quelle transformation ?");
    const pr = /^(\d+)(?:,(\d+))?p$/.exec(e);
    let fn;
    if (pr) { need(o.n, "sed: utilisez -n avec « p »"); fn = (l) => l.slice(+pr[1] - 1, +(pr[2] || pr[1])); }
    else {
      const d = e[1]; need(e[0] === "s" && d && !/[\s\\\p{L}\d]/u.test(d), "sed: la forme est 's/ancien/nouveau/'");
      const p = [""]; for (let i = 2; i < e.length; i++) { if (e[i] === "\\" && e[i + 1] === d) { p[p.length - 1] += e[++i]; } else if (e[i] === "\\" && i + 1 < e.length) p[p.length - 1] += e[i] + e[++i]; else if (e[i] === d) p.push(""); else p[p.length - 1] += e[i]; }
      need(p.length === 3 && /^[gi]*$/.test(p[2]), "sed: la forme est 's/ancien/nouveau/'");
      const m = motif(p[0], { ext: o.E, i: p[2].includes("i") }, "sed"), by = (w) => p[1].replace(/\\(.)|&/g, (z, q) => q ?? w);
      fn = (lines) => lines.map((l) => {
        if (l.length > 500) return l;
        let out = "", at = 0;
        for (let h; at <= l.length && (h = m.find(l, at)); ) { out += l.slice(at, h[0]) + by(l.slice(h[0], h[1])); if (h[1] === h[0]) { out += l[h[1]] ?? ""; at = h[1] + 1; } else at = h[1]; if (!p[2].includes("g")) break; }
        return out + l.slice(at);
      });
    }
    if (o.i) { need(r.length, "sed: -i attend un fichier"); return each(c, r, (f) => { writeFile(c, f, fn(readFile(c, f)), false); return []; }); }
    return fn(input(c, "sed", r));
  },
  tr(c, a) {
    const [o, r] = opts("tr", a, "ds"); const ex = (x = "") => [...x.replace(/(.)-(.)/g, (_, p, q) => { let z = ""; for (let i = p.charCodeAt(0); i <= Math.min(q.charCodeAt(0), p.charCodeAt(0) + 200); i++) z += String.fromCharCode(i); return z; })];
    const A = ex(r[0]), B = ex(r[1]); need(A.length && (o.d || o.s || B.length), "tr: exemple : tr a-z A-Z"); need(c.in, "tr: envoyez du texte avec |");
    return c.in.map((l) => { let z = [...l]; if (o.d) z = z.filter((x) => !A.includes(x)); else if (B.length) z = z.map((x) => { const i = A.indexOf(x); return i < 0 ? x : B[Math.min(i, B.length - 1)]; }); if (o.s) z = z.filter((x, i) => i === 0 || x !== z[i - 1] || !A.includes(x)); return z.join(""); });
  },
  rev: (c, a) => input(c, "rev", a).map((l) => [...l].reverse().join("")),
  base64(c, a) {
    const [o, r] = opts("base64", a, "d"); const t = input(c, "base64", r).join("\n");
    if (!o.d) return [b64(t)];
    try { return unb64(t.replace(/\s/g, "")).split("\n"); } catch { throw new Fail("base64: ce texte n'est pas du base64"); }
  },
  diff(c, a) {
    need(a.length === 2, "diff: donnez deux fichiers"); const x = readFile(c, a[0]), y = readFile(c, a[1]);
    burn(x.length * y.length);
    const T = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < x.length || j < y.length) { if (i < x.length && j < y.length && x[i] === y[j]) { i++; j++; } else if (j >= y.length || (i < x.length && T[i + 1][j] >= T[i][j + 1])) out.push(`${i + 1} < ${x[i++]}`); else out.push(`${j + 1} > ${y[j++]}`); }
    if (out.length) c.code = 1; return out;
  },
  touch: (c, a) => { need(a.length, "touch: quel fichier ?"); return each(c, a, (f) => { const p = norm(c.s.cwd, f); if (!c.s.fs[p]) writeFile(c, f, [], false); }); },
  mkdir(c, a) {
    const [o, r] = opts("mkdir", a, "p"); need(r.length, "mkdir: quel dossier ?");
    return each(c, r, (f) => {
      const p = norm(c.s.cwd, f), todo = [];
      for (let q = p; !c.s.fs[q]; q = parent(q)) todo.unshift(q);
      if (!todo.length) { if (o.p && c.s.fs[p].d) return []; throw new Fail(`mkdir: ${f}: existe déjà`); }
      if (todo.length > 1 && !o.p) throw new Fail(`mkdir: ${f}: ${NO}`);
      for (const q of todo) { walk(c, q, f); if (!badPathReal(q)) throw new Fail(`mkdir: ${f}: nom refusé`); const d = c.s.fs[parent(q)]; if (!d.d) throw new Fail(`mkdir: ${f}: N'est pas un dossier`); if (!can(d, 2, c.root)) { c.ev.push({ t: "deny", path: parent(q) }); throw new Fail(`mkdir: ${f}: ${DENY}`); } room(c.s); c.s.fs[q] = { d: true, m: "755", o: c.root ? "root" : USER }; see(c.s, q); c.ev.push({ t: "write", path: q }); }
    });
  },
  rm(c, a) {
    const [o, r] = opts("rm", a, "rRf"); need(r.length, "rm: que faut-il supprimer ?");
    return each(c, r, (f) => { let p, n; try { [p, n] = get(c, f); } catch (e) { if (o.f && e.message.endsWith(NO)) return []; throw e; } if (n.d && !o.r && !o.R) throw new Fail(`rm: ${f}: est un dossier (ajoutez -r)`); removable(c, p, f); del(c.s, p); c.ev.push({ t: "gone", path: p }); });
  },
  cp: (c, a) => copy(c, "cp", a), mv: (c, a) => copy(c, "mv", a),
  chmod(c, a) {
    const m = a[0], r = a.slice(1); need(m && r.length, "chmod: exemple : chmod +x script.sh");
    const y = /^([ugoa]*)([+-=])([rwx]+)$/.exec(m); need(/^0?[0-7]{3}$/.test(m) || y, `chmod: droits « ${m} » invalides`);
    return each(c, r, (f) => {
      const [p, n] = get(c, f); if (!c.root && n.o !== USER) { c.ev.push({ t: "deny", path: p }); throw new Fail(`chmod: ${f}: Opération non permise (propriétaire : ${n.o})`); }
      if (!y) n.m = m.slice(-3);
      else { const who = y[1] && !y[1].includes("a") ? y[1] : "ugo", bits = [..."rwx"].reduce((b, k, i) => b + (y[3].includes(k) ? 4 >> i : 0), 0); n.m = [...n.m].map((d, i) => (who.includes("ugo"[i]) ? (y[2] === "+" ? d | bits : y[2] === "-" ? d & ~bits : bits) : d)).join(""); }
      see(c.s, p); c.ev.push({ t: "chmod", path: p });
    });
  },
  ps(c) {
    const live = c.s.procs.filter((p) => !p.dead); live.forEach((p) => { p.seen = true; see(c.s, p.at); });
    c.ev.push({ t: "ps" });
    return ["  PID  UTILISATEUR  SÈVE  COMMANDE", "    1  root            0  init", ...live.map((p) => `${String(p.pid).padStart(5)}  ${p.user.padEnd(11)}  ${String(p.drain).padStart(4)}  ${p.name} (dans ${p.at})`)];
  },
  pgrep(c, a) { const r = a.filter((x) => x !== "-f"); need(r.length === 1, "pgrep: donnez un nom"); const l = c.s.procs.filter((p) => !p.dead && p.name.includes(r[0])); l.forEach((p) => { p.seen = true; see(c.s, p.at); }); if (!l.length) c.code = 1; return l.map((p) => String(p.pid)); },
  kill(c, a) {
    let sig = "15"; const r = []; for (let i = 0; i < a.length; i++) { const m = /^-(?:SIG)?(9|15|KILL|TERM|s)$/i.exec(a[i]); if (m) sig = m[1].toLowerCase() === "s" ? (a[++i] || "") : m[1]; else r.push(a[i]); }
    need(r.length, "kill: donnez le numéro du processus (voir ps)"); const hard = /9|KILL/i.test(sig);
    return each(c, r, (x) => {
      need(/^\d+$/.test(x), `kill: « ${x} » n'est pas un numéro de processus`); if (x === "1") throw new Fail("kill: (1): Opération non permise");
      const p = c.s.procs.find((q) => !q.dead && String(q.pid) === x); if (!p) throw new Fail(`kill: (${x}): Aucun processus de ce type`);
      if (p.user === "root" && !c.root) throw new Fail(`kill: (${x}): Opération non permise`);
      p.seen = true;
      if (p.stubborn && !hard) { c.ev.push({ t: "resist", name: p.name }); return []; }
      p.dead = true; c.ev.push({ t: "kill", name: p.name }); return [];
    });
  },
  systemctl(c, a) {
    const [v, n] = a.filter((x) => !x.startsWith("--")); need(v, "systemctl: exemple : systemctl status nom");
    if (v === "list-units" || v === "list") { c.s.svcs.forEach((x) => { x.seen = true; see(c.s, x.at); }); return c.s.svcs.length ? c.s.svcs.map((x) => `${x.on ? "● actif  " : "○ arrêté "} ${x.name}`) : ["Aucun service."]; }
    need(["status", "start", "stop", "restart"].includes(v), `systemctl: action « ${v} » inconnue ici`); need(n, `systemctl: quel service faut-il ${v} ?`);
    const x = findService(c, n);
    if (v === "status") return [`${x.on ? "●" : "○"} ${x.name}.service`, `   État : ${x.on ? "actif" : "arrêté"}`, `   Lieu : ${x.at}`, ...x.log.slice(-3).map((l) => "   " + l)];
    if (x.root && !c.root) throw new Fail(`Échec : il faut être administrateur pour agir sur ${x.name}`);
    if (v === "stop" || v === "restart") stopService(c, x);
    if (v !== "stop" && !startService(c, x)) throw new Fail(`Le démarrage de ${x.name} a échoué. Voir : journalctl -u ${x.name}`);
    return [];
  },
  journalctl(c, a) { const [o, r] = opts("journalctl", a, "x", "u"); const x = findService(c, o.u || r[0] || ""); return x.log.length ? x.log.map((l) => `${x.name}: ${l}`) : ["-- Aucune entrée --"]; },
  bash(c, a) { need(a.length, "bash: quel script ?"); return script(c, a[0], a.slice(1), 4); },
  sudo(c, a) {
    const ok = c.s.sudo;
    if (a[0] === "-l") return ok.length ? [`${USER} peut lancer avec sudo : ${ok.join(", ")}`] : [`${USER} n'a aucun droit sudo sur cette machine.`];
    need(a[0], "sudo: quelle commande ?");
    const real = a[0].includes("/") ? "bash" : a[0] === "sh" ? "bash" : a[0];
    need(Object.hasOwn(C, real) && real !== "sudo", `sudo: ${a[0]} : commande introuvable`);
    if (!ok.includes(real)) throw new Fail(`sudo: ${USER} n'a pas le droit de lancer ${a[0]} (voir sudo -l)`);
    c.root = true;
    try { return a[0].includes("/") ? script(c, a[0], a.slice(1), 1) : C[real](c, a.slice(1)); } finally { c.root = false; }
  },
};
C.sh = C.bash;

function tree(c, p) { // parcours, sans entrer là où c'est interdit
  const out = [p], n = c.s.fs[p];
  if (n.d) { if (!can(n, 4, c.root) || !can(n, 1, c.root)) { c.fail(`${p}: ${DENY}`); return out; } for (const k of kids(c.s, p)) out.push(...tree(c, k)); }
  return out;
}
function copy(c, cmd, a) {
  const [o, r] = opts(cmd, a, "rRf"); need(r.length === 2, `${cmd}: donnez la source et la destination`);
  const s = c.s, [p, n] = get(c, r[0]); let q = norm(s.cwd, r[1]);
  if (s.fs[q] && s.fs[q].d) q = join(q, base(p));
  if (q === p) throw new Fail(`${cmd}: source et destination identiques`);
  if (q.startsWith(p + "/")) throw new Fail(`${cmd}: impossible de placer un dossier dans lui-même`);
  if (n.d && cmd === "cp" && !o.r && !o.R) throw new Fail(`cp: ${r[0]}: est un dossier (ajoutez -r)`);
  if (n.d && s.fs[q]) throw new Fail(`${cmd}: ${r[1]}: existe déjà`);
  if (cmd === "mv") removable(c, p, r[0]);
  const from = n.d ? tree(c, p) : [p];
  if (cmd === "cp") for (const x of from) if (!s.fs[x].d && !can(s.fs[x], 4, c.root)) { c.ev.push({ t: "deny", path: x }); throw new Fail(`cp: ${x}: ${DENY}`); }
  walk(c, q, r[1]);
  const old = s.fs[q];
  if (old ? old.d || !can(old, 2, c.root) : !can(s.fs[parent(q)], 2, c.root)) { c.ev.push({ t: "deny", path: parent(q) }); throw new Fail(`${cmd}: ${r[1]}: ${DENY}`); }
  if (!badPathReal(q)) throw new Fail(`${cmd}: ${r[1]}: nom refusé`);
  if (Object.keys(s.fs).length + from.length > MAX.nodes + 60) throw new Fail("Plus de place dans l'arbre");
  if (cmd === "cp" && weight(s) + from.reduce((k, x) => k + (s.fs[x].d ? 0 : s.fs[x].c.length), 0) > MAX.total) throw new Fail("Plus de place dans l'arbre");
  // mv garde le propriétaire ; cp fait un fichier à soi
  const all = cmd === "mv" ? Object.keys(s.fs).filter((x) => x === p || x.startsWith(p + "/")) : from;
  const made = all.map((x) => [q + x.slice(p.length), { ...s.fs[x], ...(cmd === "cp" ? { o: c.root ? "root" : USER } : {}) }]);
  if (cmd === "mv") { del(s, p); c.ev.push({ t: "gone", path: p }); }
  for (const [k, v] of made) s.fs[k] = v;
  see(s, q); c.ev.push({ t: "write", path: q });
  return [];
}
function script(c, arg, args, bit) {
  const [p, n] = get(c, arg); see(c.s, p);
  if (n.d) throw new Fail(`${arg}: est un dossier`);
  if (!can(n, bit, c.root) || (bit === 1 && c.root && !/[1357]/.test(n.m))) { c.ev.push({ t: "deny", path: p }); throw new Fail(`${arg}: ${DENY}${bit === 1 ? " (pas exécutable)" : ""}`); }
  const x = n.x; if (!x) throw new Fail(`${arg}: ce fichier n'est pas un programme`);
  if (args.join(" ").trim() !== x.args.trim()) { c.ev.push({ t: "mech", path: p, ok: false }); throw new Fail(x.fail || (args.length ? "Refusé." : "Usage : il manque un argument.")); }
  c.ev.push({ t: "mech", path: p, ok: true });
  const s = c.s;
  for (const e of x.effects) {
    const t = e.path, f = s.fs[t];
    if (e.do === "chmod" && f) { f.m = e.mode; c.ev.push({ t: "chmod", path: t }); }
    if (e.do === "rm" && f && t !== "/" && s.cwd !== t && !s.cwd.startsWith(t + "/")) { del(s, t); c.ev.push({ t: "gone", path: t }); }
    if (e.do === "write" && weight(s) + e.text.length <= MAX.total && !(f && f.d) && s.fs[parent(t)] && s.fs[parent(t)].d) { if (f) f.c = e.text; else s.fs[t] = { c: e.text, m: "644", o: USER }; if (s.seen[parent(t)]) see(s, t); c.ev.push({ t: "write", path: t }); }
    if (e.do === "start" || e.do === "stop") { const v = s.svcs.find((q) => q.name === e.name); if (v) { v.seen = true; see(s, v.at); if (e.do === "stop") stopService(c, v); else if (!startService(c, v)) c.fail(`${v.name} n'a pas démarré. Voir : journalctl -u ${v.name}`); } }
  }
  return (x.ok || "Fait.").split("\n");
}
function b64(t) { let z = ""; for (const x of new TextEncoder().encode(t)) z += String.fromCharCode(x); return btoa(z); }
function unb64(t) { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(t), (x) => x.charCodeAt(0))); }

// ───────────────────────── Analyse d'une ligne ─────────────────────────
const G1 = "\uE000", G2 = "\uE001"; // * et ? non protégés par des guillemets
export function parse(line) {
  const tok = []; let cur = null;
  const push = () => { if (cur !== null) tok.push({ w: cur }); cur = null; };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === G1 || ch === G2) continue;
    if (ch === "'" || ch === '"') {
      cur ??= ""; let j = i + 1;
      for (; j < line.length && line[j] !== ch; j++) { if (ch === '"' && line[j] === "\\" && '"\\$'.includes(line[j + 1] ?? "z")) j++; else if (ch === '"' && line.startsWith("$HOME", j)) { cur += HOME; j += 4; continue; } cur += line[j]; }
      if (j >= line.length) throw new Usage("Guillemet non fermé.");
      i = j; continue;
    }
    if (ch === "\\") { cur = (cur ?? "") + (line[++i] ?? ""); continue; }
    if (/\s/.test(ch)) { push(); continue; }
    if (ch === "#" && cur === null) break;
    if (cur === null && line.startsWith("2>/dev/null", i)) { tok.push({ quiet: true }); i += 10; continue; }
    const two = line.slice(i, i + 2);
    if (["&&", "||", ">>"].includes(two)) { push(); tok.push({ op: two }); i++; continue; }
    if ("|;>".includes(ch)) { push(); tok.push({ op: ch }); continue; }
    if (ch === "<" || ch === "&" || ch === "`" || two === "$(") throw new Usage(`« ${two === "$(" ? two : ch} » n'existe pas dans ce terminal.`);
    if (ch === "$" && line.startsWith("$HOME", i)) { cur = (cur ?? "") + HOME; i += 4; continue; }
    if (ch === "~" && cur === null && /^~(\/|\s|$)/.test(line.slice(i))) { cur = HOME; continue; }
    cur = (cur ?? "") + (ch === "*" ? G1 : ch === "?" ? G2 : ch);
  }
  push();
  const steps = []; let pipe = [], cmd = { argv: [] }, link = ";";
  const endCmd = (why) => { if (!cmd.argv.length) throw new Usage(`Il manque une commande ${why}.`); pipe.push(cmd); cmd = { argv: [] }; };
  const endPipe = (op) => { endCmd(`avant « ${op} »`); steps.push({ link, pipe }); pipe = []; link = op; };
  for (let i = 0; i < tok.length; i++) {
    const t = tok[i];
    if (t.w !== undefined) cmd.argv.push(t.w);
    else if (t.quiet) cmd.quiet = true;
    else if (t.op === "|") endCmd("avant « | »");
    else if (t.op[0] === ">") { const f = tok[++i]; if (!f || f.w === undefined) throw new Usage(`Il manque un fichier après « ${t.op} ».`); cmd.to = f.w; cmd.append = t.op === ">>"; }
    else endPipe(t.op);
  }
  if (cmd.argv.length || pipe.length) { endCmd("après « | »"); steps.push({ link, pipe }); }
  else if (link === "&&" || link === "||") throw new Usage(`Il manque une commande après « ${link} ».`);
  if (steps.length > MAX.steps) throw new Usage(`Pas plus de ${MAX.steps} commandes par ligne.`);
  return steps;
}
const plain = (w) => w.replaceAll(G1, "*").replaceAll(G2, "?");
function expand(c, w) {
  if (!w.includes(G1) && !w.includes(G2)) return [w];
  const abs = w.startsWith("/"); let cur = [abs ? "/" : c.s.cwd];
  for (const part of w.split("/").filter(Boolean)) {
    const wild = part.includes(G1) || part.includes(G2), g = wild && glob(plain(part)), nx = [];
    for (const d of cur) {
      if (!wild) { const q = norm(d, part); if (c.s.fs[q]) nx.push(q); continue; }
      const n = c.s.fs[d]; if (!n || !n.d || !can(n, 4, c.root) || !can(n, 1, c.root)) continue;
      nx.push(...kids(c.s, d).filter((q) => (part.startsWith(".") || !base(q).startsWith(".")) && g.test(base(q))));
    }
    cur = nx;
  }
  if (!cur.length) return [plain(w)];
  const pre = c.s.cwd === "/" ? "/" : c.s.cwd + "/";
  return cur.map((q) => (!abs && q.startsWith(pre) ? q.slice(pre.length) : q));
}

// ───────────────────────── Un coup ─────────────────────────
/** Joue une ligne. Renvoie un nouvel état, l'affichage et les évènements à animer. */
export function run(prev, line) {
  const out = [], ev = [];
  const refuse = (m) => ({ state: prev, out: [{ k: "err", text: m }], events: [{ t: "typo" }] });
  if (typeof line !== "string" || prev.status !== "play") return { state: prev, out, events: ev };
  line = well(line.replace(CTRL, " ")).trim();
  if (!line) return { state: prev, out, events: ev };
  if (line.length > MAX.cmd) return refuse("Ligne trop longue.");
  let steps;
  try {
    steps = parse(line);
    for (const st of steps) for (const k of st.pipe) { const n = plain(k.argv[0]); if (!n.includes("/") && !Object.hasOwn(C, n)) throw new Usage(`${n} : commande introuvable. « help » liste les commandes.`); }
  } catch (e) { if (e instanceof Usage) return refuse(e.message); throw e; }
  fuel.n = MAX.fuel;
  const s = structuredClone(prev);
  s.v++;
  const tpl = template(prev, line);
  let ok = true, spent = 0;
  for (const st of steps) {
    if ((st.link === "&&" && !ok) || (st.link === "||" && ok)) continue;
    const c = { s, ev, root: false, in: null, code: 0, piped: false, fail(m) { this.code = 1; if (this.cmd && !m.startsWith(this.cmd + ":") && !/^(Le |Échec|Plus )/.test(m)) m = `${this.cmd}: ${m}`; if (!this.quiet) out.push({ k: "err", text: m }); } };
    const free = st.pipe.every((k) => FREE.has(k.argv[0]) && !k.to);
    let usage = false;
    for (let i = 0; i < st.pipe.length; i++) {
      const k = st.pipe[i], last = i === st.pipe.length - 1;
      c.quiet = !!k.quiet; c.code = 0; c.piped = !last || !!k.to; c.root = false;
      let res = [];
      try {
        const [name, ...args] = k.argv.flatMap((w) => expand(c, w));
        c.cmd = name.includes("/") ? "" : name;
        res = name.includes("/") ? script(c, name, args, 1) : C[name](c, args);
      } catch (e) {
        if (e instanceof Usage) { out.push({ k: "err", text: e.message }); ev.push({ t: "typo" }); usage = true; c.code = 2; break; }
        if (e instanceof TooMuch) return refuse("Cette commande demande trop de calcul. Visez moins de fichiers à la fois.");
        if (!(e instanceof Fail)) throw e;
        c.fail(e.message);
      }
      res = res.slice(0, MAX.lines).map((l) => well(l.replace(CTRL, "").slice(0, MAX.line)));
      if (k.to !== undefined) { try { writeFile(c, plain(k.to), res, k.append); } catch (e) { if (!(e instanceof Fail)) throw e; c.fail(e.message); } res = []; }
      if (last) show(out, res, free ? 60 : SHOW); else c.in = res;
    }
    ok = c.code === 0;
    if (!free && !usage) { spent++; tick(s, out, ev); }
    if (checkGoals(s).every(Boolean)) { s.status = "won"; break; }
    if (s.seve <= 0) { s.status = "lost"; break; }
  }
  s.hist.push(line); if (s.hist.length > 200) s.hist.shift();
  if (spent) s.sol.push(tpl); // aide et fautes ne changent rien : inutile de les rejouer
  if (s.status === "won") ev.push({ t: "won" });
  if (s.status === "lost") { ev.push({ t: "lost" }); out.push({ k: "bad", text: "La sève est épuisée. L'arbre s'éteint." }); }
  return { state: s, out, events: ev };
}
function show(out, lines, SHOW) {
  for (const l of lines.slice(0, SHOW)) out.push({ k: "out", text: l });
  if (lines.length > SHOW) out.push({ k: "info", text: `… ${lines.length - SHOW} lignes de plus. Filtrez avec grep, head, tail, sort ou uniq.` });
}
/** Le temps passe : l'effort du joueur, puis les termites. */
function tick(s, out, ev) {
  for (const p of s.procs) {
    if (!p.dead || !p.by) continue;
    const v = s.svcs.find((x) => x.name === p.by);
    if (v && v.on) { p.dead = false; p.pid += 3 + (s.v % 7); ev.push({ t: "respawn", name: p.name }); out.push({ k: "bad", text: `${p.name} est revenu : le service ${v.name} le relance.` }); v.seen = true; }
  }
  const eat = s.procs.reduce((n, p) => n + (p.dead ? 0 : p.drain), 0);
  s.used++; s.seve = Math.max(0, s.seve - 1 - eat);
  if (eat) ev.push({ t: "gnaw", n: eat });
}

export function checkGoals(s) {
  return s.goals.map((g) => {
    const f = s.fs[g.path];
    switch (g.kind) {
      case "lire": return !!s.read[g.path];
      case "egal": return !!f && !f.d && f.c.trim() === g.text.trim();
      case "ligne": return !!f && !f.d && f.c.split("\n").some((l) => l.trim() === g.text.trim());
      case "present": return !!f;
      case "absent": return !f;
      case "service": { const v = s.svcs.find((x) => x.name === g.name); return !!v && v.on === g.on; }
      case "tue": return s.procs.some((x) => x.name === g.name && x.dead);
      case "droits": return !!f && f.m === g.mode;
      case "lieu": return s.cwd === g.path;
    }
    return false;
  });
}

export const HINT_COST = 3;
export function hint(prev) {
  if (prev.status !== "play" || prev.given >= prev.hints.length) return { state: prev, out: [], events: [] };
  const s = structuredClone(prev);
  s.v++; s.used += HINT_COST; s.seve = Math.max(0, s.seve - HINT_COST);
  const ev = [];
  if (s.seve <= 0) { s.status = "lost"; ev.push({ t: "lost" }); }
  return { state: s, out: [{ k: "hint", text: s.hints[s.given++] }], events: ev };
}

/** Tout ce que le joueur a le droit de savoir, et rien d'autre. */
export function viewOf(s) {
  const done = checkGoals(s);
  return {
    v: s.v, title: s.title, story: s.story, decor: s.decor, cwd: s.cwd, seve: s.seve, max: s.max, used: s.used, status: s.status,
    eat: s.procs.reduce((n, p) => n + (p.dead ? 0 : p.drain), 0),
    goals: s.goals.map((g, i) => ({ label: g.label, done: done[i] })),
    hints: { left: s.hints.length - s.given, given: s.hints.slice(0, s.given) },
    nodes: Object.keys(s.seen).filter((p) => s.fs[p]).map((p) => {
      const n = s.fs[p];
      return { path: p, dir: !!n.d, listed: s.seen[p] === 2, read: !!s.read[p], root: n.o === "root", run: !n.d && /[1357]/.test(n.m), locked: n.d ? !can(n, 1, false) : !can(n, 4, false) };
    }),
    svcs: s.svcs.filter((x) => x.seen || s.seen[x.at] === 2 || s.cwd === x.at).map((x) => ({ name: x.name, at: x.at, on: x.on })),
    procs: s.procs.filter((x) => x.seen && !x.dead).map((x) => ({ name: x.name, at: x.at, pid: x.pid, drain: x.drain })),
  };
}

// ───────────────────────── Preuve de l'auteur ─────────────────────────
/** Remplace les valeurs tirées au sort par leur nom : la solution devient rejouable. */
function template(s, line) {
  const subs = [...Object.entries(s.vars).map(([k, v]) => [v, `{{${k}}}`]), ...s.procs.filter((p) => !p.dead).map((p) => [String(p.pid), `{{pid:${p.name}}}`])].sort((a, b) => b[0].length - a[0].length);
  let out = "";
  for (let i = 0; i < line.length; ) {
    const h = subs.find(([v]) => v && line.startsWith(v, i) && !/[\p{L}\d]/u.test(line[i - 1] ?? " ") && !/[\p{L}\d]/u.test(line[i + v.length] ?? " "));
    if (h) { out += h[1]; i += h[0].length; } else out += line[i++];
  }
  return out;
}
/** Rejoue la solution de l'auteur sur d'autres tirages. Renvoie { ok, record, wins, tries }. */
export function prove(level, sol, rnd, tries = 20) {
  let wins = 0, record = 0;
  const limit = Date.now() + 2000;
  for (let i = 0; i < tries && Date.now() < limit; i++) {
    let s = create(level, rnd);
    for (const l of sol) {
      s = run(s, l.replace(/\{\{pid:([a-z0-9-]+)\}\}/g, (m, k) => { const p = s.procs.find((q) => q.name === k); return p ? p.pid : m; }).replace(VAR, (m, k) => s.vars[k] ?? m)).state;
      if (s.status !== "play") break;
    }
    if (s.status === "won") { wins++; record = Math.max(record, s.used); }
  }
  return { ok: wins === tries, wins, tries, record };
}
export const stars = (used, record) => (used <= record ? 3 : used <= Math.ceil(record * 1.6) ? 2 : 1);
