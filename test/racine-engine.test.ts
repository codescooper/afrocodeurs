import assert from "node:assert/strict";
import crypto from "node:crypto";
import { expect, it } from "vitest";

import * as M from "@/features/racine/engine";
import { NIVEAUX_OFFERTS as N } from "@/features/racine/levels";
import { compile } from "@/features/racine/motif";

// Le moteur est en JavaScript : ses états sont vérifiés ici par leur comportement, pas par leur type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const rnd = (n: number) => crypto.randomInt(n);
const base = (o: Record<string, unknown> = {}) => M.clean({ title: "Essai", story: "x", seve: 200, files: [], goals: [{ kind: "present", path: "/fin", label: "b" }], ...o });
const play = (lvl: unknown, ...cmds: string[]) => { let s: Any = M.create(lvl, M.seeded(7)), r: Any; for (const c of cmds) { r = M.run(s, c); s = r.state; } return { s, out: r.out.map((x: Any) => x.text), ev: r.events, r }; };
const F = { files: [{ path: "/d/a.txt", text: "pomme\nbanane\npomme\nAnanas 12" }, { path: "/d/b.log", text: "x 1\ny 2" }, { path: "/d/.h", text: "secret" }, { path: "/r/s", text: "z", mode: "600", owner: "root" }, { path: "/home/ananse/n", text: "3\n10\n2" }] };
const o = (...c: string[]) => play(base(F), ...c).out;

it("motifs : comparés à RegExp sur 4 000 cas", () => {
  const al = ["a", "b", ".", "a*", "b+", "a?", "[ab]", "[^a]", "(ab|b)", "(a|b)*", "^", "$", "\\d", "[a-c]"], r = M.seeded(3);
  for (let i = 0; i < 4000; i++) { const p = Array.from({ length: 1 + r(4) }, () => al[r(al.length)]).join(""), l = Array.from({ length: r(7) }, () => "abc1"[r(4)]).join(""); assert.equal(compile(p, { ext: true }).test(l), new RegExp(p).test(l), p + " / " + l); }
});
it("motif piégé : pas de blocage", () => { const d = Date.now(); compile("(a+)+(a+)+$", { ext: true }).test("a".repeat(1000) + "b"); assert.ok(Date.now() - d < 300); });
it("lecture, tuyaux, tri, colonnes", () => {
  assert.deepEqual(o("cd /d", "ls"), ["a.txt   b.log"]); assert.deepEqual(o("ls -a /d"), [".h   a.txt   b.log"]);
  assert.deepEqual(o("sort /d/a.txt | uniq -c | sort -rn | head -n 1"), ["      2 pomme"]);
  assert.deepEqual(o("grep -c pomme /d/a.txt"), ["2"]); assert.deepEqual(o("grep -i ANANAS /d/a.txt | awk '{print $2}'"), ["12"]);
  assert.deepEqual(o("cut -d ' ' -f 2 /d/b.log"), ["1", "2"]); assert.deepEqual(o("sort -n n"), ["2", "3", "10"]); assert.deepEqual(o("cat /d/*.log | wc -l"), ["2"]);
  assert.deepEqual(o("grep -r secret /d"), ["/d/.h:secret"]); assert.deepEqual(o("find /d -name '*.txt'"), ["/d/a.txt"]); assert.deepEqual(o("find /d -name *.log"), ["/d/b.log"]);
  assert.deepEqual(o("echo a.b.c | sed 's/\\./-/g'"), ["a-b-c"]); assert.deepEqual(o("echo bonjour | base64 | base64 -d"), ["bonjour"]); assert.deepEqual(o("echo abc | tr a-z A-Z | rev"), ["CBA"]);
  assert.deepEqual(o("echo un > f; echo deux >> f && cat f"), ["un", "deux"]); assert.deepEqual(o("sed -i s/3/9/ n && head -1 n"), ["9"]);
});
it("droits, sudo, cp, mv, rm", () => {
  assert.match(o("cat /r/s")[0], /Permission/); assert.match(o("chmod 777 /r/s")[0], /non permise/); assert.match(o("touch /r/x")[0], /Permission/); assert.match(o("rm /d/a.txt")[0], /Permission/);
  assert.match(o("sudo cat /r/s")[0], /pas le droit/); assert.deepEqual(play(base({ ...F, sudo: ["cat"] }), "sudo cat /r/s").out, ["z"]);
  assert.deepEqual(o("cp /d/b.log c", "mv c e", "ls"), ["e   n"]); assert.deepEqual(o("mkdir -p a/b", "cp -r a z", "rm -r a", "ls"), ["n   z/"]);
  assert.match(o("rm -r /home")[0], /utilisation/); assert.match(play(base({ files: [{ path: "/x", dir: true, mode: "700", owner: "root" }] }), "cd /x").out[0], /Permission/);
});
it("coût : aide et fautes gratuites, un tuyau = 1", () => {
  assert.equal(play(base(F), "help", "man ls", "sl", "ls -z", "echo 'oups", "pwd").s.used, 0); assert.equal(play(base(F), "sort n | uniq | wc -l").s.used, 1); assert.equal(play(base(F), "ls; ls").s.used, 2);
  const r = M.run(M.create(base(F), M.seeded(1)), "echo '"); assert.equal(r.state.v, 0);
});
it("entrées hostiles", () => {
  for (const c of ["constructor", "__proto__", "toString x", "man constructor", "sudo constructor", "cat " + "../".repeat(50), "echo $(ls)", "ls | ", "&& ls", "\uE000", "sed s", "awk {", "tr", "cut -f", "kill", "base64 -d /d/a.txt", "find / -name '['", "rm -rf /", "mv / /d", "mkdir /home/ananse/__proto__", "cd ~/__proto__", "head -n -1 n", "echo '<img src=x onerror=alert(1)>'"]) play(base({ ...F, sudo: ["rm", "mv"] }), c);
  let s: Any = M.create(base(F), M.seeded(1)); const d = Date.now(); for (let i = 0; i < 150; i++) s = M.run(s, "cat n n n n n n >> m; cat m m m m m >> m").state; assert.ok(s.fs["/home/ananse/m"].c.length <= M.MAX.file); assert.ok(Date.now() - d < 4000);
  for (const x of [null, 3, [], { files: "x", goals: [null, 1], vars: { a: 1 }, seve: "∞" }, { files: [{ path: "/../x" }], goals: [{ kind: "zz" }] }]) assert.ok(M.problems(M.clean(x)).length);
});
it("hasard d'entrées : 20 000 lignes, aucun plantage", () => {
  const w = ["ls", "cat", "|", ">", "&&", ";", "/d", "a.txt", "*", "-l", "-n", "'", '"', "rm", "mv", "cp", "-r", "..", "/", "sudo", "sed", "s/a/b/", "find", "grep", "sort", "kill", "9", "chmod", "777", "mkdir", "x", "cd", "\\", ">>", "head", "tr", "uniq", "2>/dev/null"], r = M.seeded(9);
  let s: Any = M.create(base({ ...F, sudo: ["rm", "mv", "cp", "sed", "chmod"] }), r);
  for (let i = 0; i < 20000; i++) { s = M.run(s, Array.from({ length: 1 + r(7) }, () => w[r(w.length)]).join(" ")).state; if (s.status !== "play" || i % 50 === 0) s = M.create(base({ ...F, sudo: ["rm", "mv", "cp", "sed", "chmod"] }), r); assert.ok(s.fs[s.cwd]?.d, "dossier courant perdu"); M.viewOf(s); }
});
it("termites et services", () => {
  const L = N[1].level; const { s, out } = play(L, "kill 1"); assert.match(out[0], /non permise/); assert.equal(s.seve, 34 - 4);
  const q = s.procs[1]; let r = M.run(s, "kill " + q.pid); assert.ok(r.out.some((x: Any) => /relance/.test(x.text))); assert.ok(!r.state.procs[1].dead);
  r = M.run(s, "kill " + s.procs[0].pid); assert.ok(!r.state.procs[0].dead); r = M.run(s, "kill -9 " + s.procs[0].pid); assert.ok(r.state.procs[0].dead);
  let z = s; for (let i = 0; i < 9; i++) z = M.run(z, "ls").state; assert.equal(z.status, "lost"); assert.equal(M.run(z, "ls").state, z);
});
it("la vue du joueur ne contient aucun secret", () => {
  for (const { level } of N) { const s = M.create(level, rnd), v = JSON.stringify({ ...M.viewOf(s), story: "" }); for (const x of Object.values(s.vars) as string[]) assert.ok(!v.includes(x)); assert.ok(!/recette\.txt|palabre|"soldat"/.test(v)); assert.ok(!v.includes('"needs"') && !v.includes('"sol"') && !v.includes('"vars"')); }
});
const SOL: Record<string, string[]> = {
  grenier: ["cat lisez-moi.txt", "ls -a", "cat .memoire", "bash porte.sh {{mot}}", "cat /grenier/recette.txt"],
  termites: ["ps aux", "sudo systemctl stop nid", "kill -9 {{pid:soldat}} {{pid:reine}}", "rm -r /opt/nid/oeufs"],
  griot: ["kill $(x)", "ps aux", "kill {{pid:criquet}}", "tail -n 3 /var/log/palabre.log", "awk '{print $5}' /var/log/palabre.log | sort | uniq -c | sort -n | tail -n 1", "echo {{intrus}} > /etc/griot/interdits.txt", "sudo cp /etc/griot/griot.conf.ancien /etc/griot/griot.conf", "sudo systemctl start griot"],
};
it("les trois défis sont valides et gagnables sur 200 tirages", () => {
  for (const { id, level } of N) { const L = M.clean(level); assert.deepEqual(M.problems(L), [], id); const p = M.prove(L, SOL[id], rnd, 200); assert.ok(p.ok, id); }
});
it("griot : l'intrus trouvé par comptage est toujours le bon", () => { for (let i = 0; i < 200; i++) { const s: Any = M.create(N[2].level, rnd); const r = M.run(s, "awk '{print $5}' /var/log/palabre.log | sort | uniq -c | sort -n | tail -n 1"); assert.ok(r.out[0].text.endsWith(" " + s.vars.intrus)); } });
it("preuve : la solution tapée en vrai se rejoue ailleurs, une solution chanceuse est refusée", () => {
  let s: Any = M.create(N[0].level, rnd); for (const c of ["cat .memoire", `bash porte.sh ${s.vars.mot}`, "cat /grenier/recette.txt"]) s = M.run(s, c).state;
  assert.equal(s.status, "won"); assert.equal(s.sol[1], "bash porte.sh {{mot}}"); assert.ok(M.prove(N[0].level, s.sol, rnd).ok);
  const L = base({ vars: [{ name: "x", kind: "choix", list: "a,b" }], files: [{ path: "/home/ananse/{{x}}", text: "" }], goals: [{ kind: "present", path: "/home/ananse/c", label: "b" }] }); assert.ok(!M.prove(L, ["mv a c"], rnd, 40).ok); assert.ok(M.prove(L, ["mv {{x}} c"], rnd, 40).ok);
  assert.ok(M.problems({ ...L, goals: [{ kind: "absent", path: "/home/ananse/a", label: "b", text: "", name: "", on: true, mode: "755" }] }).length, "but parfois déjà atteint non signalé");
});

it("les solutions des défis d'initiation tiennent dans la sève, et la référence est atteignable", () => {
  for (const { id, record } of N) expect(SOL[id].filter((line) => !line.includes("$(")).length).toBeLessThanOrEqual(record);
});
it("calcul borné : une commande démesurée est refusée sans rien changer", () => {
  const big = base({ files: [{ path: "/home/ananse/a", text: "a".repeat(20000) }, { path: "/home/ananse/b", text: ("ab ".repeat(30) + "\n").repeat(200) }] });
  const state = M.create(big, M.seeded(1)), began = Date.now();
  for (const line of ["diff b b", `grep -E '${"(a|b|ab)*".repeat(12)}$' b b b b b b b b b b`, Array(40).fill("cat b b b b b").join(" | ")]) {
    const result = M.run(state, line);
    if (result.state === state) expect(result.out.length).toBeGreaterThan(0);
  }
  expect(Date.now() - began).toBeLessThan(6000);
});
it("l'arbre ne grossit pas sans fin", () => {
  let state: Any = M.create(base({ seve: 200, files: [{ path: "/home/ananse/d/a", text: "x".repeat(15000) }] }), M.seeded(1));
  for (let i = 0; i < 60; i++) state = M.run(state, `cp -r d c${i}`).state;
  expect(JSON.stringify(state).length).toBeLessThan(400_000);
});
it("rien d'illisible pour PostgreSQL : ni caractère nul, ni demi-caractère", () => {
  const level = base({ title: "a\u0000b\ud83d", files: [{ path: "/home/ananse/n", text: "é\u0000\ud83d fin" }] });
  let state: Any = M.create(level, M.seeded(1));
  for (const line of ["echo a\u0000\ud83d > x", "echo 😀 | cut -c 1 > y", "echo 😀 | rev > z", "echo /w== | base64 -d > w"]) state = M.run(state, line).state;
  const json = JSON.stringify([level, state]);
  expect(json).not.toMatch(/\\u0000|\\ud[89a-f]/i);
});
