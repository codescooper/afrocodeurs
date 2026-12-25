// Expressions régulières maison : temps de calcul borné, donc un motif écrit
// par un joueur ne peut pas bloquer le serveur (contrairement à RegExp).
/** Réserve de calcul d'un coup, partagée par tout le moteur (synchrone, donc sans mélange entre joueurs). */
export const fuel = { n: Infinity };
export class TooMuch extends Error {}
export function burn(n) {
  fuel.n -= n;
  if (fuel.n < 0) throw new TooMuch("calcul trop long");
}

export function compile(src, { ext = false, i = false, fixed = false } = {}) {
  if (src.length > 120) throw new Error("motif trop long");
  let p = 0;
  const S = []; // états : {t:"c",f,to} | {t:"s",a,b} | {t:"^"|"$",to} | {t:"ok"}
  const add = (o) => S.push(o) - 1;
  const low = (c) => (i ? c.toLowerCase() : c);
  const chr = (c) => ({ k: "c", f: (x) => low(x) === low(c) });
  if (fixed) return build({ k: "cat", l: [...src].map(chr) });
  // Lit un symbole : {lit} ou {op}. En mode simple, + ? | ( ) sont des caractères ordinaires sauf précédés de \
  function peek() {
    const c = src[p];
    if (c === undefined) return null;
    if (c === "\\") {
      const d = src[p + 1];
      if (d === undefined) throw new Error("barre oblique inverse finale");
      if (!ext && "+?|()".includes(d)) return { op: d, n: 2 };
      return { lit: d, n: 2, esc: true };
    }
    if (".*[^$".includes(c)) return { op: c, n: 1 };
    if (ext && "+?|()".includes(c)) return { op: c, n: 1 };
    return { lit: c, n: 1 };
  }
  function alt() {
    let l = cat();
    for (let t; (t = peek()) && t.op === "|"; ) { p += t.n; l = { k: "alt", a: l, b: cat() }; }
    return l;
  }
  function cat() {
    const l = [];
    for (let t; (t = peek()) && t.op !== "|" && t.op !== ")"; ) {
      let a;
      if (t.op === "*" && l.length === 0) { p += t.n; a = chr("*"); }
      else if (t.op === "*" || t.op === "+" || t.op === "?") throw new Error("répétition sans rien à répéter");
      else a = atom(t);
      for (let r; (r = peek()) && (r.op === "*" || r.op === "+" || r.op === "?"); ) { p += r.n; a = { k: r.op, a }; }
      l.push(a);
    }
    return { k: "cat", l };
  }
  function atom(t) {
    p += t.n;
    if (t.esc) {
      if (t.lit === "d") return { k: "c", f: (x) => x >= "0" && x <= "9" };
      if (t.lit === "w") return { k: "c", f: (x) => /[\p{L}\d_]/u.test(x) };
      if (t.lit === "s") return { k: "c", f: (x) => x === " " || x === "\t" };
      return chr(t.lit);
    }
    if (t.lit !== undefined) return chr(t.lit);
    if (t.op === ".") return { k: "c", f: () => true };
    if (t.op === "^" || t.op === "$") return { k: t.op };
    if (t.op === "(") {
      const a = alt();
      const e = peek();
      if (!e || e.op !== ")") throw new Error("parenthèse non fermée");
      p += e.n;
      return a;
    }
    // classe [...]
    const neg = src[p] === "^"; if (neg) p++;
    const parts = [];
    for (let first = true; first || src[p] !== "]"; first = false) {
      if (src[p] === undefined) throw new Error("crochet non fermé");
      const m = /^\[:(digit|alpha|alnum|upper|lower|space):\]/.exec(src.slice(p));
      if (m) {
        const R = { digit: /\d/, alpha: /\p{L}/u, alnum: /[\p{L}\d]/u, upper: /\p{Lu}/u, lower: /\p{Ll}/u, space: /\s/ }[m[1]];
        parts.push((x) => R.test(x)); p += m[0].length; continue;
      }
      const a = src[p++];
      if (src[p] === "-" && src[p + 1] !== "]" && src[p + 1] !== undefined) { const b = src[p + 1]; p += 2; parts.push((x) => (x >= a && x <= b) || (i && ((low(x) >= low(a) && low(x) <= low(b))))); }
      else parts.push((x) => low(x) === low(a));
    }
    p++;
    return { k: "c", f: (x) => parts.some((g) => g(x)) !== neg };
  }
  const ast = alt();
  if (p < src.length) throw new Error("parenthèse inattendue");
  return build(ast);

  function build(ast) {
    const ok = add({ t: "ok" });
    // construit à rebours : comp(noeud, suite) renvoie l'état d'entrée
    const comp = (n, to) => {
      if (n.k === "c") return add({ t: "c", f: n.f, to });
      if (n.k === "^" || n.k === "$") return add({ t: n.k, to });
      if (n.k === "cat") return n.l.reduceRight((q, x) => comp(x, q), to);
      if (n.k === "alt") return add({ t: "s", a: comp(n.a, to), b: comp(n.b, to) });
      if (n.k === "?") return add({ t: "s", a: comp(n.a, to), b: to });
      const s = add({ t: "s", a: to, b: to });
      const inner = comp(n.a, s);
      S[s].b = inner;
      return n.k === "*" ? s : inner;
    };
    const start = comp(ast, ok);
    function push(set, q, at, len) {
      const st = [q];
      while (st.length) {
        const x = st.pop();
        if (set.has(x)) continue;
        set.add(x);
        burn(1);
        const o = S[x];
        if (o.t === "s") st.push(o.a, o.b);
        else if (o.t === "^" && at === 0) st.push(o.to);
        else if (o.t === "$" && at === len) st.push(o.to);
      }
    }
    return {
      test(line) {
        let cur = new Set();
        for (let at = 0; ; at++) {
          push(cur, start, at, line.length);
          if (cur.has(ok)) return true;
          if (at >= line.length) return false;
          const nx = new Set();
          for (const x of cur) if (S[x].t === "c" && S[x].f(line[at])) push(nx, S[x].to, at + 1, line.length);
          cur = nx;
        }
      },
      // plus longue correspondance à partir de `from`, ou null
      find(line, from = 0) {
        for (let b = from; b <= line.length; b++) {
          let cur = new Set(), end = -1;
          push(cur, start, b, line.length);
          for (let at = b; cur.size; at++) {
            if (cur.has(ok)) end = at;
            if (at >= line.length) break;
            const nx = new Set();
            for (const x of cur) if (S[x].t === "c" && S[x].f(line[at])) push(nx, S[x].to, at + 1, line.length);
            cur = nx;
          }
          if (end >= 0) return [b, end];
        }
        return null;
      },
    };
  }
}
