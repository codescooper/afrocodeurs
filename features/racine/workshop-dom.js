// L'atelier : construire un défi sans écrire de code. L'arbre se dessine au fur et à mesure.
// Interface construite à la main plutôt qu'en React : c'est un formulaire généré, aux champs très variables.
import * as M from "./engine.js";
import { NIVEAUX_OFFERTS as examples } from "./levels.js";
import { makeScene } from "./scene.js";

/** Construit un élément. Le texte passe toujours par des nœuds texte : jamais de HTML venu d'un créateur. */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "value" || k === "checked") e[k] = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false && k !== "") e.append(k);
  return e;
}
const bouton = (t, fn, c = "") => h("button", { type: "button", class: c, onclick: fn }, t);

const TABS = [["histoire", "Histoire"], ["arbre", "Arbre"], ["secrets", "Secrets"], ["dangers", "Dangers"], ["buts", "Buts"], ["publier", "Publier"]];
const up = (p) => p.slice(0, p.lastIndexOf("/")) || "/", last = (p) => p.slice(p.lastIndexOf("/") + 1) || "/", join = (d, n) => (d === "/" ? "/" + n : d + "/" + n);
const VIDE = { title: "", story: "", level: "Facile", decor: "indigo", seve: 30, files: [{ path: "/home/ananse/lisez-moi.txt", text: "Bienvenue." }], goals: [] };
const BUTS = { lire: ["Lire un fichier", "Lire "], egal: ["Un fichier contient exactement ce texte", "Écrire la réponse dans "], ligne: ["Un fichier contient cette ligne", "Corriger "], present: ["Un fichier ou dossier existe", "Créer "], absent: ["Un fichier ou dossier a disparu", "Supprimer "], service: ["Un service est démarré ou arrêté", "Remettre en marche "], tue: ["Un termite est arrêté", "Chasser "], droits: ["Un élément a ces droits", "Régler les droits de "], lieu: ["Le joueur est dans ce dossier", "Atteindre "] };
const DROITS = { "644": "644 · lisible par tous", "755": "755 · exécutable, ou dossier ouvert", "600": "600 · réservé au propriétaire", "700": "700 · dossier fermé aux autres", "777": "777 · ouvert à tous", "444": "444 · lecture seule", "000": "000 · fermé à tous" };

/**
 * @param {HTMLElement} root
 * @param {{ level: unknown, proven: boolean, record: number | null, saved: boolean, onSave: (level: unknown) => Promise<{ error?: string, proven?: boolean, record?: number | null }>, onTest: () => Promise<{ error?: string }>, onSubmit: () => Promise<{ error?: string }>, onDelete: () => Promise<{ error?: string }> }} options
 */
export function mountWorkshop(root, { level: initial, proven: isProven, record, saved, onSave, onTest, onSubmit, onDelete }) {
  root.replaceChildren(
    h("div", { class: "outils" }, h("div", { class: "onglets", role: "tablist", "aria-label": "Étapes" }), h("div", { class: "panneau", role: "tabpanel" })),
    h("div", { class: "scene" }, h("canvas", { role: "img", "aria-label": "Aperçu de votre arbre" }), h("div", { class: "barre" }, h("select", { "aria-label": "Repartir d'un modèle", "data-r": "modele" }), h("button", { type: "button", "data-r": "annuler" }, "Annuler"), h("button", { type: "button", "data-r": "garder" }, "Enregistrer"), h("button", { type: "button", "data-r": "essayer", class: "or" }, "Tester")), h("div", { class: "note", role: "status" })));
  const q = (s) => root.querySelector(s), tabs = q(".onglets"), side = q(".panneau");
  let d = M.clean(initial ?? VIDE), proven = isProven, dirty = false, busy = false, lastTry = null, stored = saved;
  let tab = "histoire", sel = M.HOME, timer = 0, noteTimer = 0;
  const undo = [], level = () => M.clean(d);
  const guardLeave = (e) => { if (dirty) e.preventDefault(); };
  addEventListener("beforeunload", guardLeave);
  async function work(fn) { // une seule demande au serveur à la fois
    if (busy) return null; busy = true; root.setAttribute("aria-busy", "true");
    try { const x = await fn(); if (x && x.error) note(x.error); return x; } catch { note("Connexion perdue. Réessayez."); return null; } finally { busy = false; root.removeAttribute("aria-busy"); }
  }
  async function save() {
    const sent = JSON.stringify(d), x = await work(() => onSave(level())); if (!x || x.error) return false;
    stored = true; dirty = JSON.stringify(d) !== sent; proven = !dirty && !!x.proven; record = x.record ?? null; badges(); return true;
  }

  function touch(redraw = false) { // après chaque modification
    clearTimeout(timer); dirty = true; proven = false; timer = setTimeout(() => { preview(); badges(); }, redraw ? 0 : 160); if (redraw) panel();
  }
  const keep = () => { undo.push(JSON.stringify(d)); if (undo.length > 40) undo.shift(); };
  function preview() {
    let s; try { s = M.create({ ...level(), vars: [] }, M.seeded(1)); } catch { return; }
    for (const p of Object.keys(s.fs)) s.seen[p] = 2; [...s.procs, ...s.svcs].forEach((x) => { x.seen = true; });
    const v = M.viewOf(s); for (const n of v.nodes) n.locked = n.dir ? n.root && !(+s.fs[n.path].m[2] & 1) : n.root && !(+s.fs[n.path].m[2] & 4);
    if (!s.fs[v.cwd]?.d) return; scene.set(v, d.decor);
  }
  function badges() { const p = M.problems(level()); for (const b of tabs.querySelectorAll("button")) { const n = p.filter((x) => x.tab === b.dataset.tab).length; b.dataset.n = n || ""; b.setAttribute("aria-label", b.textContent + (n ? `, ${n} à corriger` : "")); } q("[data-r=garder]").textContent = dirty || !stored ? "Enregistrer" : "Enregistré"; if (tab === "publier") panel(); }

  // ── Champs ──
  let uid = 0;
  function F(label, o, k, { type = "text", options, help, redraw, list, rows = 4, max, min, set } = {}) {
    const id = "f" + ++uid, change = (v) => { if (set) set(v); else o[k] = v; touch(redraw); }; let i;
    if (type === "check") return h("label", { class: "coche" }, h("input", { type: "checkbox", checked: o[k], onchange: (e) => { keep(); change(e.target.checked); } }), label);
    if (type === "select") i = h("select", { id, onchange: (e) => { keep(); change(e.target.value); } }, ...Object.entries(options).map(([v, t]) => { const x = h("option", { value: v }, t); x.selected = String(o[k]) === v; return x; }));
    else if (type === "area") i = h("textarea", { id, rows, maxlength: max, spellcheck: "false", value: o[k], onfocus: keep, oninput: (e) => change(e.target.value) });
    else i = h("input", { id, type, maxlength: max, min, max: type === "number" ? max : null, value: o[k], list, autocomplete: "off", spellcheck: "false", onfocus: keep, ...(set || type === "number" ? { onchange: (e) => change(type === "number" ? Math.max(min, Math.min(max, Math.round(+e.target.value) || min)) : e.target.value.trim()) } : { oninput: (e) => change(e.target.value) }) });
    return h("div", { class: "champ" }, h("label", { for: id }, label), i, help ? h("small", {}, help) : null);
  }
  const mod = (fn) => () => { keep(); fn(); touch(true); };
  const box = (title, del, ...kids) => h("fieldset", {}, h("legend", {}, title), ...kids, del ? bouton("Retirer", mod(del), "lien") : null);
  const names = (l) => Object.fromEntries([["", "— choisir —"], ...l.map((x) => [x.name, x.name])]);
  const paths = () => { const s = new Set(["/", M.HOME]); for (const f of d.files) for (let p = f.path; p.startsWith("/") && p !== "/"; p = up(p)) s.add(p); for (const x of [...d.services, ...d.procs]) for (let p = x.at; p.startsWith("/") && p !== "/"; p = up(p)) s.add(p); s.add("/home"); return [...s].sort(); };
  const isDir = (p) => { const f = d.files.find((x) => x.path === p); return f ? f.dir : true; };
  const free = (n, l) => { let x = n; for (let i = 2; l.includes(x); i++) x = n + i; return x; };
  function move(a, b) { // renommer partout où le chemin est cité
    const r = (p) => (p === a ? b : p.startsWith(a + "/") ? b + p.slice(a.length) : p); d.files.forEach((f) => { f.path = r(f.path); if (f.mech) f.mech.effects.forEach((e) => { e.path = r(e.path); }); }); [...d.services, ...d.procs].forEach((x) => { x.at = r(x.at); }); d.services.forEach((s) => s.needs.forEach((n) => { n.path = r(n.path); })); d.goals.forEach((g) => { g.path = r(g.path); }); d.start = r(d.start); sel = r(sel);
  }
  const secretHint = () => (d.vars.length ? `Secrets utilisables : ${d.vars.map((v) => `{{${v.name}}}`).join(" ")}` : "Astuce : créez un secret (onglet Secrets) pour que la réponse change à chaque partie.");

  // ── Onglets ──
  const P = {
    histoire: () => [
      F("Titre", d, "title", { max: 60 }), F("Histoire racontée au joueur", d, "story", { type: "area", rows: 6, max: 800 }),
      h("div", { class: "deux" }, F("Difficulté", d, "level", { type: "select", options: Object.fromEntries(M.NIVEAUX.map((x) => [x, x])) }), F("Décor", d, "decor", { type: "select", options: { indigo: "Nuit indigo", harmattan: "Harmattan", pluies: "Saison des pluies" } })),
      h("div", { class: "deux" }, F("Sève au départ", d, "seve", { type: "number", min: 5, max: 200, help: "Une commande coûte 1." }), F("Dossier de départ", d, "start", { list: "chemins" })),
      h("h3", {}, "Indices"), ...d.hints.map((_, i) => h("div", { class: "ligne" }, F(`Indice ${i + 1}`, d.hints, i, { max: 300 }), bouton("Retirer", mod(() => d.hints.splice(i, 1)), "lien"))), d.hints.length < 5 ? bouton("Ajouter un indice", mod(() => d.hints.push("Un indice"))) : null,
    ],
    arbre: () => {
      const f = d.files.find((x) => x.path === sel), dir = isDir(sel) ? sel : up(sel), out = [];
      const add = (isdir) => mod(() => { const all = paths(), p = join(dir, free(isdir ? "dossier" : "note", all.filter((q) => up(q) === dir).map(last))); d.files.push(M.clean({ files: [isdir ? { path: p, dir: true, owner: M.USER } : { path: p, text: "Texte du fichier." }] }).files[0]); sel = p; });
      out.push(h("p", { class: "aide" }, "Touchez un creux ou une calebasse dans l'arbre pour le modifier."), h("div", { class: "rang" }, bouton(`Fichier dans ${last(dir)}`, add(false), "or"), bouton(`Dossier dans ${last(dir)}`, add(true))));
      out.push(h("div", { class: "arbre", role: "listbox", "aria-label": "Fichiers et dossiers" }, ...paths().map((p) => h("button", { type: "button", role: "option", "aria-selected": String(p === sel), style: `padding-left:${10 + (p === "/" ? 0 : p.split("/").length - 1) * 16}px`, onclick: () => { sel = p; panel(); scene.pulse(p); } }, p === "/" ? "/ (racine)" : last(p) + (isDir(p) ? "/" : "")))));
      if (!f) { out.push(h("p", { class: "aide" }, `${sel} est un dossier ordinaire.`), sel !== "/" ? bouton("Régler ses droits", mod(() => d.files.push({ path: sel, dir: true, mode: "755", owner: sel.startsWith(M.HOME) ? M.USER : "root" }))) : null); return out; }
      const o = { name: last(f.path), kind: f.mech ? "mech" : f.noise ? "noise" : "text" };
      const inner = [F("Nom", o, "name", { set: (v) => { const b = join(up(f.path), v); if (!v || v.includes("/") || M.badPath(b) || (b !== f.path && paths().includes(b))) { note("Nom refusé : il existe déjà ou contient un caractère interdit."); touch(true); return; } move(f.path, b); }, redraw: true, help: f.dir ? null : "Un nom qui commence par un point est caché." }),
        h("div", { class: "deux" }, F("Droits", f, "mode", { type: "select", options: { ...(DROITS[f.mode] ? {} : { [f.mode]: f.mode }), ...DROITS } }), F("Propriétaire", f, "owner", { type: "select", options: { ananse: "ananse (le joueur)", root: "root" } }))];
      if (!f.dir) {
        inner.push(F("Type", o, "kind", { type: "select", options: { text: "Texte", noise: "Long journal à fouiller", mech: "Script qui agit sur l'arbre" }, redraw: true, set: (v) => { delete f.mech; delete f.noise; if (v === "noise") f.noise = { lines: 120, pattern: "{heure} porte {n} refus {nom}", star: "" }; if (v === "mech") { f.mech = { args: "", ok: "Ça marche !", fail: "Refusé.", effects: [] }; f.mode = "755"; if (!f.text.startsWith("#!")) f.text = "#!/bin/bash\n# Usage : ./script <mot>"; } } }));
        inner.push(F(f.mech ? "Contenu visible du script" : f.noise ? "En-tête (facultatif)" : "Contenu", f, "text", { type: "area", rows: f.noise ? 2 : 6, max: M.MAX.text, help: secretHint() }));
        if (f.noise) inner.push(F("Modèle de ligne", f.noise, "pattern", { max: 120, help: "{heure}, {n} et {nom} varient à chaque ligne." }), h("div", { class: "deux" }, F("Nom le plus fréquent", f.noise, "star", { max: 60, help: "Souvent un secret, comme {{intrus}}." }), F("Nombre de lignes", f.noise, "lines", { type: "number", min: 10, max: 400 })));
        if (f.mech) { const x = f.mech; inner.push(F("Argument attendu", x, "args", { max: 120, help: "Vide : le script marche sans argument." }), F("Message de réussite", x, "ok", { max: 300 }), F("Message d'échec", x, "fail", { max: 300 }), h("h4", {}, "Ce que le script déclenche"),
          ...x.effects.map((e, i) => box(`Effet ${i + 1}`, () => x.effects.splice(i, 1), F("Action", e, "do", { type: "select", redraw: true, options: { chmod: "Changer des droits", write: "Écrire un fichier", rm: "Supprimer", start: "Démarrer un service", stop: "Arrêter un service" } }), e.do === "start" || e.do === "stop" ? F("Service", e, "name", { type: "select", options: names(d.services) }) : F("Cible", e, "path", { list: "chemins" }), e.do === "chmod" ? F("Nouveaux droits", e, "mode", { type: "select", options: DROITS }) : null, e.do === "write" ? F("Texte", e, "text", { type: "area", rows: 3, max: 1000 }) : null)),
          x.effects.length < 8 ? bouton("Ajouter un effet", mod(() => x.effects.push({ do: "chmod", path: "", mode: "755", text: "", name: "" }))) : null); }
      }
      out.push(box(f.path, () => { d.files = d.files.filter((x) => x !== f && !(f.dir && x.path.startsWith(f.path + "/"))); sel = up(f.path); }, ...inner)); return out;
    },
    secrets: () => [h("p", { class: "aide" }, "Un secret est une valeur tirée au sort à chaque partie. Écrivez {{nom}} dans un fichier, un argument ou un but. Copier la réponse d'un autre joueur ne sert alors à rien."),
      ...d.vars.map((v, i) => box(`{{${v.name}}}`, () => d.vars.splice(i, 1), F("Nom", v, "name", { max: 16, redraw: true, set: (n) => { const a = `{{${v.name}}}`, k = i; if (!/^[a-z]{1,16}$/.test(n) || d.vars.some((x, j) => j !== k && x.name === n)) { note("Le nom doit être unique, en minuscules sans accent."); return; } d.vars[k].name = n; d = JSON.parse(JSON.stringify(d).replaceAll(a, `{{${n}}}`)); } }), F("Valeur", v, "kind", { type: "select", redraw: true, options: { mot: "Un mot (kente, sahel…)", prenom: "Un prénom", code: "Un code (3fa91c)", nombre: "Un nombre à 4 chiffres", choix: "Au choix dans ma liste" } }), v.kind === "choix" ? F("Valeurs séparées par des virgules", v, "list", { max: 300 }) : null)),
      d.vars.length < 8 ? bouton("Ajouter un secret", mod(() => { const n = ["secret", "mot", "code", "nom", "clef", "port", "lieu", "signe"].find((x) => !d.vars.some((v) => v.name === x)); d.vars.push({ name: n, kind: "mot", list: "" }); }), "or") : null],
    dangers: () => [h("h3", {}, "Termites"), h("p", { class: "aide" }, "Des processus qui rongent la sève tant que le joueur ne les arrête pas avec kill."),
      ...d.procs.map((p, i) => box(p.name, () => d.procs.splice(i, 1), F("Nom", p, "name", { max: 24 }), h("div", { class: "deux" }, F("Sève rongée par commande", p, "drain", { type: "number", min: 0, max: 5 }), F("Appartient à", p, "user", { type: "select", options: { ananse: "ananse", root: "root (exige sudo)" } })), F("Dossier rongé", p, "at", { list: "chemins" }), F("Relancé par le service", p, "by", { type: "select", options: { ...names(d.services), "": "Aucun" } }), F("Résiste à kill, cède à kill -9", p, "stubborn", { type: "check" }))),
      d.procs.length < 10 ? bouton("Ajouter un termite", mod(() => d.procs.push({ name: free("termite", d.procs.map((p) => p.name)), user: "ananse", at: isDir(sel) ? sel : up(sel), drain: 1, stubborn: false, by: "" }))) : null,
      h("h3", {}, "Services"), h("p", { class: "aide" }, "Des lanternes que systemctl allume ou éteint. Un service peut refuser de démarrer tant qu'un fichier n'est pas corrigé."),
      ...d.services.map((s, i) => box(s.name, () => d.services.splice(i, 1), F("Nom", s, "name", { max: 24 }), F("Dossier", s, "at", { list: "chemins" }), F("Allumé au départ", s, "on", { type: "check" }), F("Exige sudo", s, "root", { type: "check" }), ...s.needs.map((n, j) => box(`Condition ${j + 1}`, () => s.needs.splice(j, 1), F("Fichier", n, "path", { list: "chemins" }), F("Ligne exacte attendue", n, "line", { max: 200 }), F("Message du journal si elle manque", n, "why", { max: 200 }))), s.needs.length < 5 ? bouton("Ajouter une condition", mod(() => s.needs.push({ path: "", line: "", why: "" }))) : null)),
      d.services.length < 8 ? bouton("Ajouter un service", mod(() => d.services.push({ name: free("service", d.services.map((p) => p.name)), at: isDir(sel) ? sel : up(sel), on: false, root: false, needs: [] }))) : null,
      h("h3", {}, "Commandes permises avec sudo"), h("div", { class: "coches" }, ...["systemctl", "kill", "cat", "ls", "cp", "mv", "rm", "chmod", "sed", "bash", "find", "grep"].map((c) => h("label", { class: "coche" }, h("input", { type: "checkbox", checked: d.sudo.includes(c), onchange: (e) => { keep(); d.sudo = d.sudo.filter((x) => x !== c); if (e.target.checked) d.sudo.push(c); touch(); } }), c)))],
    buts: () => [h("p", { class: "aide" }, "Le joueur gagne quand tous les buts sont vrais en même temps. Peu importe la méthode : seul le résultat compte."),
      ...d.goals.map((g, i) => box(`But ${i + 1}`, () => d.goals.splice(i, 1), F("Condition", g, "kind", { type: "select", redraw: true, options: Object.fromEntries(M.GOALS.map((k) => [k, BUTS[k][0]])), set: (v) => { if (!g.label || Object.values(BUTS).some((b) => b[1].trim() === g.label.trim())) g.label = BUTS[v][1]; g.kind = v; } }),
        g.kind === "service" ? h("div", { class: "deux" }, F("Service", g, "name", { type: "select", options: names(d.services) }), F("État voulu", { on: g.on ? "1" : "0" }, "on", { type: "select", options: { 1: "Allumé", 0: "Éteint" }, set: (v) => { g.on = v === "1"; } })) : g.kind === "tue" ? F("Termite", g, "name", { type: "select", options: names(d.procs) }) : F("Chemin", g, "path", { list: "chemins" }),
        g.kind === "egal" || g.kind === "ligne" ? F("Texte attendu", g, "text", { max: 300, help: secretHint() }) : null, g.kind === "droits" ? F("Droits voulus", g, "mode", { type: "select", options: DROITS }) : null, F("Phrase montrée au joueur", g, "label", { max: 140 }))),
      d.goals.length < 8 ? bouton("Ajouter un but", mod(() => d.goals.push({ kind: "lire", label: BUTS.lire[1], path: isDir(sel) ? "" : sel, text: "", name: "", on: true, mode: "755" })), "or") : null],
    publier: () => {
      const p = M.problems(level()); if (p.length) return [h("h3", {}, `${p.length} point${p.length > 1 ? "s" : ""} à corriger`), h("ul", { class: "fautes" }, ...p.map((x) => h("li", {}, x.msg + " ", bouton("Corriger", () => { tab = x.tab; panel(); }, "lien"))))];
      const remove = stored ? bouton("Supprimer ce défi", async () => { if (confirm("Supprimer définitivement ce défi ?")) { const x = await work(onDelete); if (x && !x.error) dirty = false; } }, "lien") : null;
      if (!proven) return [h("h3", {}, "Gagnez votre propre défi"), h("p", {}, "Un défi se propose seulement si son créateur l'a réussi. Le jeu rejoue ensuite votre solution avec 20 autres tirages, pour vérifier que personne ne sera bloqué."), lastTry && !lastTry.ok ? h("p", { class: "mal" }, `Dernier essai : votre solution n'a réussi que ${lastTry.wins} fois sur ${lastTry.tries}.`) : null, bouton("Tester mon défi", test, "or"), remove];
      return [h("h3", {}, "Défi validé"), h("p", {}, `Référence à battre : ${record} commandes.`), h("p", { class: "aide" }, "La modération le relit avant de l'ouvrir à tous. Vous serez prévenu de sa décision. Un défi publié rapporte 25 points de réputation."), bouton("Proposer mon défi", () => work(onSubmit), "or"), remove];
    },
  };
  async function test() { const p = M.problems(level()); if (p.length) { tab = "publier"; panel(); return; } if ((dirty || !stored) && !(await save())) return; await work(onTest); }
  function note(t) { q(".note").textContent = t; clearTimeout(noteTimer); noteTimer = setTimeout(() => { q(".note").textContent = ""; }, 6000); }
  function panel() {
    const box = side, top = box.scrollTop, same = box.dataset.tab === tab, id = same && document.activeElement && box.contains(document.activeElement) ? [...box.querySelectorAll("input,select,textarea,button")].indexOf(document.activeElement) : -1;
    tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    box.replaceChildren(h("datalist", { id: "chemins" }, ...paths().map((p) => h("option", { value: p }))), ...P[tab]().filter(Boolean)); box.dataset.tab = tab; box.scrollTop = same ? top : 0;
    if (id >= 0) box.querySelectorAll("input,select,textarea,button")[id]?.focus({ preventScroll: true });
  }
  function load(l) { keep(); d = M.clean(l); sel = d.start; tab = "histoire"; scene.reset(); touch(true); }

  tabs.replaceChildren(...TABS.map(([k, t]) => h("button", { type: "button", role: "tab", "data-tab": k, onclick: () => { tab = k; panel(); } }, t)));
  q("[data-r=essayer]").addEventListener("click", test);
  q("[data-r=garder]").addEventListener("click", async () => { if ((dirty || !stored) && (await save())) note("Brouillon enregistré."); });
  q("[data-r=annuler]").addEventListener("click", () => { const now = JSON.stringify(d); let x; do x = undo.pop(); while (x === now); if (x === undefined) return note("Rien à annuler."); d = JSON.parse(x); touch(true); });
  q("[data-r=modele]").replaceChildren(h("option", { value: "" }, "Repartir de…"), h("option", { value: "vide" }, "Un arbre vide"), ...examples.map((x) => h("option", { value: x.id }, `L'exemple « ${x.level.title} »`)));
  q("[data-r=modele]").addEventListener("change", (e) => { const v = e.target.value; e.target.value = ""; if (!v) return; load(v === "vide" ? VIDE : examples.find((x) => x.id === v).level); note("Le défi affiché est remplacé. « Annuler » le rétablit."); });
  const scene = makeScene(q("canvas"), { whole: true, onPick: ({ path }) => { sel = path; tab = "arbre"; panel(); scene.pulse(path); } });
  scene.inset({ l: 0, r: 0, t: 64, b: 12 }); panel(); preview(); badges();
  return {
    /** Résultat d'un essai rendu par le serveur. */
    proof(p) { lastTry = p; proven = p.ok && !dirty; if (p.ok) record = p.record; tab = "publier"; panel(); },
    /** Départ volontaire (défi proposé ou supprimé) : plus rien à retenir. */
    release() { dirty = false; },
    destroy() { clearTimeout(timer); clearTimeout(noteTimer); removeEventListener("beforeunload", guardLeave); scene.stop(); root.replaceChildren(); },
  };
}
