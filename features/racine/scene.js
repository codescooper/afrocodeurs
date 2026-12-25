// Le monde : un baobab dessiné à partir de l'arborescence. Ne connaît que la vue du joueur.
const DECOR = {
  indigo: { sky: ["#0a0f2e", "#1c2664", "#57407f"], hill: ["#171d4d", "#10143a"], ground: "#0a0c26", bark: "#4b2e2c", hi: "#8a5640", dark: "#2a181c", leaf: ["#1f5a5e", "#2c7a74", "#17454d"], star: 1, disc: "#fbe7b2", bloom: "#ff9d6c" },
  harmattan: { sky: ["#c9713a", "#e9a95f", "#f8dca3"], hill: ["#c98a50", "#a3653a"], ground: "#6d3f24", bark: "#5b3323", hi: "#a9683c", dark: "#351c14", leaf: ["#7d7a30", "#99933d", "#5f6128"], dust: 1, disc: "#fff3cf", bloom: "#e8443a" },
  pluies: { sky: ["#0c3340", "#1d6468", "#8dbb94"], hill: ["#1b5a58", "#123f43"], ground: "#0b2b2c", bark: "#44302a", hi: "#7f5b45", dark: "#241917", leaf: ["#23783f", "#38a04f", "#195a35"], rain: 1, disc: "#e9f6dd", bloom: "#ffd23f" },
};
const TAU = Math.PI * 2;
const hash = (s, k = 0) => { let h = 2166136261 ^ k; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const up = (p) => p.slice(0, p.lastIndexOf("/")) || "/";
const last = (p) => p.slice(p.lastIndexOf("/") + 1) || "/";
const mix = (a, b, t) => a + (b - a) * t;
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ onPick?: (hit: { path: string, dir: boolean }) => void, still?: boolean, whole?: boolean }} [options]
 */
export function makeScene(canvas, { onPick, still = false, whole = false } = {}) {
  const g = canvas.getContext("2d"), css = getComputedStyle(canvas), off = new AbortController();
  const FONT = css.fontFamily, CODE = css.getPropertyValue("--font-geist-mono").trim() || "ui-monospace, Consolas, monospace";
  const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, D = 1, pal = DECOR.indigo, view = null, rooms = new Map(), items = new Map(), t = 0, prevT = 0, raf = 0, dead = false;
  let cam = null, pan = { x: 0, y: 0 }, all = whole, bits = [], rings = [], flash = null, bloom = 0, dim = 0, sap = 1, shake = 0;
  let inset = { l: 0, t: 0, r: 0, b: 0 };
  const hero = { x: 0, y: 0, path: null, k: 0, look: 0, visit: null, run: 0 };

  // ── Disposition : chaque dossier reçoit la largeur dont ses branches ont besoin ──
  function layout() {
    const dirs = view.nodes.filter((n) => n.dir), kids = new Map(dirs.map((d) => [d.path, []])), files = new Map(dirs.map((d) => [d.path, []]));
    for (const n of view.nodes) if (n.path !== "/") (n.dir ? kids : files).get(up(n.path))?.push(n);
    for (const l of [...kids.values(), ...files.values()]) l.sort((a, b) => a.path.localeCompare(b.path));
    const size = (p) => { const n = Math.min(9, files.get(p).length), cols = n > 4 ? 3 : Math.max(1, Math.min(n, n === 4 ? 2 : 3)), rows = Math.ceil(n / cols); return { cols, rows, rx: Math.max(92, cols * 48 + 36), ry: Math.max(74, rows * 33 + 52) }; };
    const wide = (p) => Math.max(size(p).rx * 2 + 64, kids.get(p).reduce((s, k) => s + wide(k.path), 0));
    const next = new Map(); items = new Map();
    const place = (n, x, depth) => {
      const s = size(n.path), y = -depth * 300 - hash(n.path, 5) * 46 * (depth > 0), old = rooms.get(n.path), par = next.get(up(n.path));
      const r = { ...s, n, tx: x, ty: y, x: old ? old.x : par && !calm ? par.x : x, y: old ? old.y : par && !calm ? par.y : y, grow: old ? old.grow : calm ? 1 : 0, leafy: !kids.get(n.path).length, depth, mass: 1 };
      next.set(n.path, r);
      const f = files.get(n.path); r.more = Math.max(0, f.length - 9); r.any = f.length > 0;
      f.slice(0, 9).forEach((q, i) => { const row = Math.floor(i / s.cols), inRow = Math.min(s.cols, Math.min(9, f.length) - row * s.cols); items.set(q.path, { n: q, room: r, dx: ((i % s.cols) - (inRow - 1) / 2) * 96, dy: s.ry - 40 - (s.rows - 1 - row) * 62 }); });
      const total = kids.get(n.path).reduce((q, k) => q + wide(k.path), 0); let at = x - total / 2;
      for (const k of kids.get(n.path)) { const w = wide(k.path); r.mass += place(k, at + w / 2, depth + 1); at += w; }
      return r.mass;
    };
    const root = dirs.find((d) => d.path === "/"); if (root) place(root, 0, 0);
    rooms = next;
  }
  const curve = (a, b) => { const x0 = a.x + (b.x - a.x) * 0.12, y0 = a.y - a.ry * 0.55, x1 = b.x, y1 = b.y + b.ry * 0.6, m = (y0 + y1) / 2; return (k) => { const u = 1 - k; return [u * u * u * x0 + 3 * u * u * k * mix(x0, x1, 0.15) + 3 * u * k * k * x1 + k * k * k * x1, u * u * u * y0 + 3 * u * u * k * m + 3 * u * k * k * mix(m, y1, 0.3) + k * k * k * y1]; }; };
  const seat = (r) => [r.x - r.rx * 0.5, r.y - r.ry * 0.42];

  // ── Dessin ──
  function sky() {
    const s = g.createLinearGradient(0, 0, 0, H); pal.sky.forEach((c, i) => s.addColorStop(i / 2, c)); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const cx = cam ? cam.x : 0, cy = cam ? cam.y : 0;
    if (pal.star) for (let i = 0; i < 90; i++) { const x = (((hash("s", i) * W * 1.2 - cx * 0.02) % W) + W) % W, y = hash("t", i) * H * 0.75; g.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)); g.fillStyle = "#fff6df"; const q = hash("u", i) > 0.88 ? 2.4 : 1.2; g.fillRect(x, y, q, q); }
    g.globalAlpha = 1;
    const mx = W * 0.8 - cx * 0.03, my = H * 0.2 - cy * 0.03, mr = Math.min(W, H) * 0.09;
    const halo = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4); halo.addColorStop(0, pal.disc + "66"); halo.addColorStop(1, pal.disc + "00"); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.fillStyle = pal.disc; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    // collines et cases au loin
    pal.hill.forEach((c, i) => { const base = H * (0.8 + i * 0.09) - cy * (0.03 + i * 0.03), off = cx * (0.05 + i * 0.05); g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, base - Math.sin((x + off) * 0.004 + i * 2) * 26 - Math.sin((x + off) * 0.011 + i) * 9); g.lineTo(W, H); g.fill();
      if (i === 0) for (let k = 0; k < 6; k++) { const x = ((((hash("h", k) * W * 1.3 - off) % (W + 120)) + W + 120) % (W + 120)) - 60, y = base - Math.sin((x + off) * 0.004) * 26 - Math.sin((x + off) * 0.011) * 9; g.fillStyle = c; g.fillRect(x - 13, y - 20, 26, 24); g.beginPath(); g.moveTo(x - 21, y - 17); g.lineTo(x, y - 40); g.lineTo(x + 21, y - 17); g.fill(); g.fillStyle = "#ffc95a"; g.fillRect(x - 3, y - 10, 6, 9); } });
  }
  function bough(f, w0, w1, fill, edge) {
    const L = [], R = []; for (let i = 0; i <= 18; i++) { const k = i / 18, [x, y] = f(k), [x2, y2] = f(Math.min(1, k + 0.02)), [x3, y3] = f(Math.max(0, k - 0.02)), a = Math.atan2(y2 - y3, x2 - x3) + Math.PI / 2, w = mix(w0, w1, Math.pow(k, 0.7)) * (1 + 0.05 * Math.sin(i * 1.9)); L.push([x + Math.cos(a) * w, y + Math.sin(a) * w]); R.unshift([x - Math.cos(a) * w, y - Math.sin(a) * w]); }
    g.fillStyle = fill; g.beginPath(); [...L, ...R].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
    g.strokeStyle = edge; g.lineWidth = Math.max(2, w1 * 0.22); g.lineCap = "round"; g.beginPath(); L.forEach((p, i) => { const q = R[R.length - 1 - i], z = [mix(p[0], q[0], 0.16), mix(p[1], q[1], 0.16)]; i ? g.lineTo(...z) : g.moveTo(...z); }); g.stroke();
  }
  function vein(f, w) { // la sève monte dans les branches
    g.save(); g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 16; i++) { const p = f(i / 16); i ? g.lineTo(...p) : g.moveTo(...p); }
    g.strokeStyle = `rgba(255,190,70,${0.1 + 0.25 * sap})`; g.lineWidth = w * 1.8; g.stroke(); g.strokeStyle = `rgba(255,214,120,${0.15 + 0.8 * sap})`; g.lineWidth = Math.max(1.5, w * 0.55 * (0.4 + sap * 0.6)); g.setLineDash([26, 18]); g.lineDashOffset = -t * (14 + 40 * sap); g.stroke(); g.restore();
  }
  function trunk(r) {
    const y0 = r.y, y1 = 330, w = Math.min(r.rx + 14, Math.max(88, 70 + r.mass * 12));
    g.fillStyle = pal.ground; g.beginPath(); g.moveTo(-6000, y1 + 1200); g.lineTo(-6000, y1); g.quadraticCurveTo(0, y1 - 74, 6000, y1); g.lineTo(6000, y1 + 1200); g.fill();
    g.fillStyle = pal.bark; g.beginPath(); g.moveTo(r.x - w, y0); g.bezierCurveTo(r.x - w * 1.1, y0 + 180, r.x - w * 1.3, y1 - 60, r.x - w * 2.5, y1 + 18); g.quadraticCurveTo(r.x - w * 1.2, y1 - 8, r.x - w * 0.8, y1 + 30); g.quadraticCurveTo(r.x - w * 0.2, y1 - 12, r.x + w * 0.35, y1 + 34); g.quadraticCurveTo(r.x + w * 1.1, y1 - 6, r.x + w * 2.4, y1 + 14); g.bezierCurveTo(r.x + w * 1.3, y1 - 60, r.x + w * 1.1, y0 + 180, r.x + w, y0); g.fill();
    // motifs bogolan gravés dans l'écorce
    g.strokeStyle = pal.hi; g.lineWidth = 4; g.lineCap = "round"; g.globalAlpha = 0.65;
    for (let k = 0; k < 3; k++) { const y = y0 + r.ry + 58 + k * 44, n = 5; for (let i = -n; i <= n; i++) { const x = r.x + (i * w) / (n + 1.2); g.beginPath(); if (k === 1) { g.arc(x, y, 6, 0, TAU); } else { g.moveTo(x - 9, y + 8); g.lineTo(x, y - 8); g.lineTo(x + 9, y + 8); } g.stroke(); } }
    g.globalAlpha = 1;
  }
  function foliage(r) {
    const n = 9; for (let i = 0; i < n; i++) { const a = -Math.PI * (0.02 + (0.96 * i) / (n - 1)), q = 1 + 0.16 * hash(r.n.path, i), sw = calm ? 0 : Math.sin(t * 0.8 + i + r.x) * 4, x = r.x + Math.cos(a) * r.rx * 1.12 * q + sw, y = r.y + Math.sin(a) * r.ry * 1.18 * q - 8, s = (34 + 24 * hash(r.n.path, i + 40)) * r.grow; g.fillStyle = pal.leaf[i % 3]; g.beginPath(); g.ellipse(x, y, s * 1.15, s * 0.82, a, 0, TAU); g.fill(); }
  }
  function flowers(r) { if (bloom <= 0) return; for (let i = 0; i < 11; i++) { const a = -Math.PI * (0.02 + (0.96 * i) / 10), k = Math.min(1, Math.max(0, bloom * 2.2 - hash(r.n.path, i + 9))), x = r.x + Math.cos(a) * r.rx * 1.2, y = r.y + Math.sin(a) * r.ry * 1.28; g.fillStyle = pal.bloom; for (let p = 0; p < 5; p++) { g.beginPath(); g.ellipse(x + Math.cos((p * TAU) / 5 + i) * 8 * k, y + Math.sin((p * TAU) / 5 + i) * 8 * k, 7 * k, 5 * k, (p * TAU) / 5 + i, 0, TAU); g.fill(); } g.fillStyle = "#fff4cf"; g.beginPath(); g.arc(x, y, 4 * k, 0, TAU); g.fill(); } }
  function blob(r, m) { g.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU, q = 1 + 0.035 * Math.sin(a * 3 + hash(r.n.path) * 6) + 0.02 * Math.sin(a * 5), x = r.x + Math.cos(a) * (r.rx + m) * q * r.grow, y = r.y + Math.sin(a) * (r.ry + m) * q * r.grow; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
  function room(r) {
    const here = view.cwd === r.n.path, known = here || r.n.listed, off = r.n.locked;
    g.fillStyle = pal.bark; blob(r, 24); g.fill(); g.strokeStyle = pal.hi; g.lineWidth = 5; blob(r, 14); g.stroke();
    const f = g.createRadialGradient(r.x, r.y + r.ry * 0.5, 10, r.x, r.y, r.rx * 1.15); const c = off ? ["#3a1d22", "#160b10"] : here ? ["#ffcf6b", "#7c3f1c"] : known ? ["#c98a3e", "#4c2716"] : ["#4a2d24", "#1c1013"];
    f.addColorStop(0, c[0]); f.addColorStop(1, c[1]); g.fillStyle = f; blob(r, 0); g.fill();
    g.save(); blob(r, 0); g.clip(); g.fillStyle = "rgba(20,8,8,.32)"; g.fillRect(r.x - r.rx * 1.2, r.y + r.ry - 13, r.rx * 2.4, 40); g.restore();
    if (off) { g.strokeStyle = "#a3323a"; g.lineWidth = 5; g.lineCap = "round"; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(r.x + i * r.rx * 0.36 - 18, r.y - r.ry * 0.8); g.quadraticCurveTo(r.x + i * r.rx * 0.36 + 26, r.y, r.x + i * r.rx * 0.36 - 12, r.y + r.ry * 0.8); g.stroke(); for (let k = -1; k <= 1; k++) { const x = r.x + i * r.rx * 0.36 + 5, y = r.y + k * r.ry * 0.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 11, y - 8); g.stroke(); } } }
    else if (!known && !r.any) { g.fillStyle = "rgba(255,224,170,.55)"; g.font = `700 40px ${FONT}`; g.textAlign = "center"; g.fillText("?", r.x, r.y + 14); }
    const name = r.n.path === "/" ? "/ racine" : cut(last(r.n.path), 18); g.font = `700 19px ${FONT}`; const w = g.measureText(name).width + 28, y = r.y + r.ry * r.grow + 12;
    g.fillStyle = here ? "#f5b800" : pal.dark; g.strokeStyle = here ? "#fff0b8" : pal.hi; g.lineWidth = 3; g.beginPath(); g.roundRect(r.x - w / 2, y, w, 32, 7); g.fill(); g.stroke(); g.fillStyle = here ? "#1b1206" : "#ffeccb"; g.textAlign = "center"; g.fillText(name, r.x, y + 22);
    if (r.more) { g.font = `700 14px ${FONT}`; g.fillStyle = "#fff0cf"; g.fillText(`+ ${r.more}`, r.x + r.rx * 0.72, r.y - r.ry * 0.35); }
  }
  function item(o) {
    const { n, room: r } = o, x = r.x + o.dx, y = r.y + o.dy; o.x = x; o.y = y; if (r.grow < 0.9) return;
    const hid = last(n.path).startsWith("."), p = o.pop > 0 ? 1 + Math.sin(o.pop * Math.PI) * 0.35 : 1;
    g.save(); g.translate(x, y - 14); g.scale(p, p); if (hid) g.globalAlpha = 0.8;
    if (n.read) { const h = g.createRadialGradient(0, 0, 4, 0, 0, 38); h.addColorStop(0, "rgba(255,244,190,.85)"); h.addColorStop(1, "rgba(255,230,140,0)"); g.fillStyle = h; g.fillRect(-40, -40, 80, 80); }
    g.lineWidth = 2.5; g.strokeStyle = "#2a120c";
    if (n.run) { // djembé : un fichier qui s'exécute
      g.fillStyle = "#b5442c"; g.beginPath(); g.moveTo(-16, -15); g.quadraticCurveTo(-15, 2, -6, 5); g.lineTo(-11, 16); g.lineTo(11, 16); g.lineTo(6, 5); g.quadraticCurveTo(15, 2, 16, -15); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fdeccb"; g.beginPath(); g.ellipse(0, -15, 16, 5.5, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = "#ffd46b"; g.lineWidth = 2; g.beginPath(); g.moveTo(-14, -9); g.lineTo(-7, 2); g.lineTo(0, -8); g.lineTo(7, 2); g.lineTo(14, -9); g.stroke();
    } else { // calebasse
      g.fillStyle = n.locked ? "#7d6f72" : hid ? "#9fc4e8" : n.root ? "#c9803a" : "#e8ad45"; g.beginPath(); g.arc(0, 3, 14.5, -1.13, Math.PI + 1.13); g.quadraticCurveTo(-3, -11, -6.2, -14); g.arc(0, -17.5, 7.2, Math.PI - 0.52, 0.52); g.quadraticCurveTo(3, -11, 6.2, -10); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(1, -30, 6, -31); g.stroke();
      g.strokeStyle = "rgba(60,22,10,.6)"; g.lineWidth = 2; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * 5 - 2.5, 7); g.lineTo(i * 5, 1); g.lineTo(i * 5 + 2.5, 7); } g.stroke(); g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(-6, 2, 2.5, 5, 0.5, 0, TAU); g.fill();
      if (n.locked) { g.strokeStyle = "#d0434b"; g.lineWidth = 3; g.beginPath(); g.moveTo(-17, -6); g.lineTo(17, 12); g.moveTo(17, -6); g.lineTo(-17, 12); g.stroke(); }
    }
    g.restore();
    const s = cut(last(n.path), 12); g.font = `500 11.5px ${CODE}`; g.textAlign = "center"; const w = g.measureText(s).width + 8; g.fillStyle = "rgba(24,10,8,.78)"; g.beginPath(); g.roundRect(x - w / 2, y + 5, w, 16, 4); g.fill(); g.fillStyle = "#fff3da"; g.fillText(s, x, y + 17);
  }
  function lantern(s, i) {
    const r = rooms.get(s.at); if (!r) return; const x = r.x + r.rx * (0.62 - i * 0.5), y = r.y - r.ry * 0.36 + (calm ? 0 : Math.sin(t * 1.6 + i) * 2); s.x = x; s.y = y;
    if (s.on) { const h = g.createRadialGradient(x, y, 3, x, y, 62); h.addColorStop(0, "rgba(120,255,170,.75)"); h.addColorStop(1, "rgba(60,220,130,0)"); g.fillStyle = h; g.fillRect(x - 64, y - 64, 128, 128); }
    g.strokeStyle = "#1d0f0d"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x, y - 16); g.stroke(); g.fillStyle = s.on ? "#4ff09a" : "#4d4446"; g.beginPath(); g.roundRect(x - 11, y - 15, 22, 28, 7); g.fill(); g.stroke(); g.fillStyle = "#1d0f0d"; g.fillRect(x - 13, y - 19, 26, 5); g.fillRect(x - 13, y + 12, 26, 5);
    g.font = `700 11.5px ${CODE}`; g.textAlign = "center"; const w = g.measureText(s.name).width + 10; g.fillStyle = s.on ? "#0c3b22" : "#2b2224"; g.beginPath(); g.roundRect(x - w / 2, y + 20, w, 17, 4); g.fill(); g.fillStyle = s.on ? "#a9ffcd" : "#cbbfc0"; g.fillText(s.name, x, y + 32);
  }
  function termite(p, i) {
    const r = rooms.get(p.at); if (!r) return; const a = -0.6 + i * 1.3 + (calm ? 0 : t * 0.35), x = r.x + Math.cos(a) * (r.rx + 18), y = r.y + Math.sin(a) * (r.ry + 18); p.x = x; p.y = y; const s = 1 + p.drain * 0.18;
    g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.scale(s, s); g.strokeStyle = "#3c0f10"; g.lineWidth = 2.5; for (let k = -1; k <= 1; k++) for (const d of [-1, 1]) { g.beginPath(); g.moveTo(k * 7, 0); g.lineTo(k * 9 + (calm ? 0 : Math.sin(t * 14 + k * 2 + d) * 4), d * 14); g.stroke(); }
    g.fillStyle = "#ff6a4d"; g.beginPath(); g.ellipse(-12, 0, 12, 8.5, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#e14a3a"; g.beginPath(); g.ellipse(4, 0, 7, 6, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#b52c2c"; g.beginPath(); g.arc(14, 0, 7, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(19, -4); g.quadraticCurveTo(28, -5, 25, 1); g.moveTo(19, 4); g.quadraticCurveTo(28, 5, 25, -1); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(15, -3, 2, 0, TAU); g.arc(15, 3, 2, 0, TAU); g.fill(); g.restore();
    const l = `${p.pid} ${p.name}`; g.font = `700 12px ${CODE}`; g.textAlign = "center"; const w = g.measureText(l).width + 12; g.fillStyle = "#5a1115"; g.beginPath(); g.roundRect(x - w / 2, y - 40, w, 18, 5); g.fill(); g.fillStyle = "#ffd9cf"; g.fillText(l, x, y - 27);
  }
  function ananse(r) {
    let x = hero.x, y = hero.y; const moving = hero.path || hero.visit, b = calm ? 0 : Math.sin(t * 2.2) * 3; if (!moving && r) { g.strokeStyle = "rgba(255,248,225,.75)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, r.y - r.ry * 0.86); g.lineTo(x, y + b - 14); g.stroke(); } y += b;
    g.save(); g.translate(x, y); g.scale(hero.look < 0 ? -1.12 : 1.12, 1.12); g.lineCap = "round"; g.lineJoin = "round";
    for (const pass of [["#fff0c4", 6], ["#241238", 3.4]]) { g.strokeStyle = pass[0]; g.lineWidth = pass[1]; for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const st = moving && !calm ? Math.sin(t * 22 + i * 1.6 + d) * 5 : 0, kx = d * [17, 24, 24, 17][i], ky = [-27, -17, -6, 3][i], fx = d * [25, 36, 35, 23][i] + st, fy = [-15, -2, 11, 20][i]; g.beginPath(); g.moveTo(d * 5, -6); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke(); } }
    g.strokeStyle = "#fff0c4"; g.lineWidth = 2.5; g.fillStyle = "#241238"; g.beginPath(); g.ellipse(-4, -9, 14, 12.5, -0.15, 0, TAU); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.ellipse(-4, -9, 12.6, 11, -0.15, 0, TAU); g.clip(); [["#f5b800", -14], ["#22c55e", -9], ["#e2483d", -4]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(x, -24, 3.2, 30); }); g.fillStyle = "#f5b800"; g.fillRect(-20, -11, 32, 2.6); g.restore();
    g.fillStyle = "#33194d"; g.beginPath(); g.arc(9, 0, 9.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(7, -2, 4, 0, TAU); g.arc(14, -2, 3.6, 0, TAU); g.fill(); const wink = !calm && t % 4.3 < 0.12; g.fillStyle = "#150a1f"; g.beginPath(); if (wink) { g.fillRect(3, -3, 14, 2); } else { g.arc(8.2, -1.6, 2, 0, TAU); g.arc(15, -1.6, 1.9, 0, TAU); g.fill(); } g.restore();
  }

  // ── Boucle ──
  function frame(now) {
    if (dead) return; const dt = Math.min(0.12, (now - prevT) / 1000 || 0); prevT = now; if (!calm) t += dt;
    if (view && W) { step(calm ? 1 : dt); paint(); }
    if (!calm) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (calm) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } };
  function step(dt) {
    const e = calm ? 1 : 1 - Math.pow(0.002, dt); for (const r of rooms.values()) { r.x = mix(r.x, r.tx, e); r.y = mix(r.y, r.ty, e); r.grow = Math.min(1, r.grow + dt * 2.6); }
    for (const o of items.values()) if (o.pop > 0) o.pop = Math.max(0, o.pop - dt * 2.4);
    sap = mix(sap, view.seve / view.max, calm ? 1 : dt * 3); shake = Math.max(0, shake - dt * 3); if (flash && (flash.k -= dt * 1.8) <= 0) flash = null;
    bloom = view.status === "won" ? Math.min(1, bloom + dt * 0.7) : 0; dim = mix(dim, view.status === "lost" ? 1 : 0, calm ? 1 : dt * 2);
    const r = rooms.get(view.cwd);
    if (r) {
      const [sx, sy] = seat(r), ox = hero.x;
      if (hero.path && !calm) { hero.k += dt / hero.long; const n = hero.path.length - 1, q = Math.min(1, hero.k) * n, i = Math.min(n - 1, Math.floor(q)), a = hero.path[i](), b = hero.path[i + 1](); hero.x = mix(a[0], b[0], q - i); hero.y = mix(a[1], b[1], q - i); if (hero.k >= 1) hero.path = null; }
      else if (hero.visit && !calm) { const v = hero.visit; v.k += dt * 1.7; const z = Math.sin(Math.min(1, v.k) * Math.PI); hero.x = mix(sx, v.x, z); hero.y = mix(sy, v.y - 34, z); if (v.k >= 1) hero.visit = null; }
      else { hero.x = calm ? sx : mix(hero.x, sx, e); hero.y = calm ? sy : mix(hero.y, sy, e); }
      if (Math.abs(hero.x - ox) > 0.6) hero.look = hero.x - ox;
    }
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.k -= dt / b.life; } bits = bits.filter((b) => b.k > 0); for (const q of rings) q.k -= dt * 1.5; rings = rings.filter((q) => q.k > 0);
    // caméra
    const w = Math.max(80, W - inset.l - inset.r), h = Math.max(80, H - inset.t - inset.b); let aim;
    if (all || !r) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = 150; for (const q of rooms.values()) { x0 = Math.min(x0, q.tx - q.rx - 60); x1 = Math.max(x1, q.tx + q.rx + 60); y0 = Math.min(y0, q.ty - q.ry - 80); } aim = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(1.1, w / (x1 - x0), h / (y1 - y0)) }; }
    else aim = { x: r.tx, y: r.ty - 40, z: Math.max(0.42, Math.min(1.15, w / (r.rx * 2 + 300), h / (r.ry * 2 + Math.min(260, h * 0.45)))) };
    aim.x += pan.x; aim.y += pan.y; if (!cam || calm) cam = aim; else { const c = 1 - Math.pow(0.02, dt); cam.x = mix(cam.x, aim.x, c); cam.y = mix(cam.y, aim.y, c); cam.z = mix(cam.z, aim.z, c); }
  }
  const origin = () => [inset.l + (W - inset.l - inset.r) / 2, inset.t + (H - inset.t - inset.b) / 2];
  function paint() {
    g.setTransform(D, 0, 0, D, 0, 0); sky(); const [ox, oy] = origin(), sh = shake > 0 ? Math.sin(t * 70) * shake * 7 : 0;
    g.translate(ox + sh, oy); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
    const list = [...rooms.values()], root = rooms.get("/"); if (root) trunk(root);
    for (const r of list) if (r.leafy && r.depth) foliage(r);
    for (const r of list) if (r.depth) { const p = rooms.get(up(r.n.path)), f = curve(p, r), w = 15 + Math.min(34, r.mass * 5); bough(f, w * 1.5, w, pal.bark, pal.hi); vein(f, 5); }
    for (const r of list) { if (r.leafy && r.depth) flowers(r); room(r); }
    for (const o of items.values()) item(o);
    const nth = new Map(), idx = (at) => { const i = nth.get(at) || 0; nth.set(at, i + 1); return i; }; view.svcs.forEach((s) => lantern(s, idx(s.at))); nth.clear(); view.procs.forEach((p) => termite(p, idx(p.at)));
    for (const q of rings) { g.globalAlpha = q.k; g.strokeStyle = q.c; g.lineWidth = 5; g.beginPath(); g.ellipse(q.x, q.y, q.rx * (1.25 - q.k * 0.5), q.ry * (1.25 - q.k * 0.5), 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
    if (!whole) ananse(rooms.get(view.cwd));
    for (const b of bits) { g.globalAlpha = Math.min(1, b.k * 1.6); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.s * (0.4 + b.k * 0.6), 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.setTransform(D, 0, 0, D, 0, 0);
    if (pal.rain && !calm) { g.strokeStyle = "rgba(210,240,235,.28)"; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < 70; i++) { const y = ((hash("r", i) + t * (0.9 + hash("v", i) * 0.5)) % 1) * (H + 40) - 20, x = hash("q", i) * (W + 60) - y * 0.12; g.moveTo(x, y); g.lineTo(x - 3, y + 17); } g.stroke(); }
    if (pal.dust) { g.fillStyle = "rgba(255,238,196,.5)"; for (let i = 0; i < 40; i++) { const x = ((hash("d", i) + t * (0.02 + 0.03 * hash("e", i))) % 1) * W, y = hash("f", i) * H + Math.sin(t + i) * 8; g.beginPath(); g.arc(x, y, 1 + hash("g", i) * 1.8, 0, TAU); g.fill(); } }
    if (dim > 0.01) { g.fillStyle = `rgba(12,8,14,${dim * 0.62})`; g.fillRect(0, 0, W, H); } if (flash) { g.fillStyle = flash.c; g.globalAlpha = Math.max(0, flash.k) * 0.28; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }

  // ── Évènements du moteur ──
  const burst = (x, y, c, n = 22, sp = 210, gr = 260) => { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: gr, k: 1, life: 0.6 + Math.random() * 0.6, s: 3 + Math.random() * 4, c: Array.isArray(c) ? c[i % c.length] : c }); } };
  const spot = (p) => { const o = items.get(p); if (o) return [o.room.x + o.dx, o.room.y + o.dy]; const r = rooms.get(p) || rooms.get(up(p)); return r ? [r.x, r.y] : null; };
  const ring = (p, c) => { const o = items.get(p), r = rooms.get(p); if (calm) return; if (o) rings.push({ x: o.room.x + o.dx, y: o.room.y + o.dy - 10, rx: 40, ry: 40, k: 1, c }); else if (r) rings.push({ x: r.x, y: r.y, rx: r.rx + 30, ry: r.ry + 30, k: 1, c }); };
  const visit = (p) => { const o = items.get(p); if (o) { o.pop = 1; if (o.room.n.path === view.cwd) hero.visit = { x: o.room.x + o.dx, y: o.room.y + o.dy, k: 0 }; } };
  function travel(from, to) {
    const A = [], B = []; let a = from, b = to; const anc = new Set(); for (let q = from; ; q = up(q)) { anc.add(q); if (q === "/") break; } while (!anc.has(b)) { B.unshift(b); b = up(b); } while (a !== b) { A.push(a); a = up(a); }
    const pts = [() => seat(rooms.get(from) || rooms.get("/"))]; const via = (p, rev) => { if (!rooms.has(p) || !rooms.has(up(p))) return; for (let i = 0; i <= 8; i++) { const k = rev ? 1 - i / 8 : i / 8; pts.push(() => curve(rooms.get(up(p)), rooms.get(p))(k)); } };
    A.forEach((p) => via(p, true)); B.forEach((p) => via(p, false)); pts.push(() => seat(rooms.get(to))); hero.path = pts; hero.k = 0; hero.visit = null; hero.long = Math.min(1.5, 0.45 + (A.length + B.length) * 0.32);
  }
  function play(events) {
    const gone = events.filter((e) => e.t === "gone").map((e) => [e, spot(e.path)]), kills = events.filter((e) => e.t === "kill").map((e) => view.procs.find((p) => p.name === e.name));
    return () => { // à appeler après set() : certaines cibles viennent d'apparaître, d'autres de disparaître
      for (const [, s] of gone) if (s) burst(...s, ["#cbbba6", "#8a7564"], 18, 130, -40);
      for (const p of kills) if (p) { burst(p.x, p.y, ["#ff6a4d", "#ffd23f", "#b52c2c"], 34, 280); shake = 0.7; }
      const moves = events.filter((e) => e.t === "move"); if (moves.length) { pan = { x: 0, y: 0 }; const a = moves[0].from, b = moves.at(-1).to; if (a !== b && !calm && rooms.has(b)) travel(rooms.has(a) ? a : "/", b); }
      for (const e of events) { const s = e.path ? spot(e.path) : null;
        if (e.t === "read" || e.t === "write") { visit(e.path); if (e.t === "write" && s) { ring(e.path, "#fff0b8"); burst(...s, ["#ffd23f", "#fff4cf"], 10, 120); } }
        if (e.t === "reveal") ring(e.path, "#ffe08a"); if (e.t === "deny") { ring(e.path, "#ff5a52"); shake = 0.5; }
        if (e.t === "chmod") { ring(e.path, "#7af0ae"); if (s) burst(...s, ["#7af0ae", "#fff"], 14, 160); } if (e.t === "mech") { visit(e.path); if (s) burst(...s, e.ok ? ["#ffd23f", "#7af0ae"] : ["#ff5a52"], e.ok ? 30 : 8, 220); if (!e.ok) shake = 0.4; }
        if (e.t === "svc" || e.t === "svcfail") { const v = view.svcs.find((q) => q.name === e.name), r = v && rooms.get(v.at); if (r) burst(r.x + r.rx * 0.6, r.y - r.ry * 0.36, e.t === "svcfail" ? ["#ff5a52"] : e.on ? ["#7af0ae", "#fff"] : ["#8d8587"], 20, 170); if (e.t === "svcfail") shake = 0.4; }
        if (e.t === "respawn" || e.t === "resist") { flash = { c: "#ff4a3d", k: 1 }; shake = 0.6; } if (e.t === "gnaw") { const r = rooms.get("/"); if (r) burst(r.x, r.y + r.ry + 40, ["#d9a066", "#8f5a34"], 5 * e.n, 110); }
        if (e.t === "won") { flash = { c: "#ffe08a", k: 1 }; for (const r of rooms.values()) burst(r.x, r.y, ["#ffd23f", pal.bloom, "#7af0ae", "#fff"], 26, 330, 120); } if (e.t === "lost") shake = 1; }
      kick();
    };
  }
  // ── Interaction ──
  const toWorld = (ev) => { const b = canvas.getBoundingClientRect(), [ox, oy] = origin(); return [(ev.clientX - b.left - ox) / cam.z + cam.x, (ev.clientY - b.top - oy) / cam.z + cam.y]; };
  function hit(ev) { if (!view || !cam) return null; const [x, y] = toWorld(ev); for (const [p, o] of items) if (Math.abs(x - o.x) < 34 && y > o.y - 40 && y < o.y + 24) return { path: p, dir: false }; for (const r of rooms.values()) if (Math.abs(x - r.x) < r.rx + 10 && y > r.y - r.ry - 10 && y < r.y + r.ry + 46) return { path: r.n.path, dir: true }; return null; }
  let drag = null;
  if (!still) {
    canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, far: false }; canvas.setPointerCapture(e.pointerId); }, { signal: off.signal });
    canvas.addEventListener("pointermove", (e) => { if (!drag) { canvas.style.cursor = hit(e) ? "pointer" : "grab"; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.far = true; if (drag.far) { const cl = (v) => Math.max(-2500, Math.min(2500, v)); pan = { x: cl(drag.px - dx / cam.z), y: cl(drag.py - dy / cam.z) }; kick(); } }, { signal: off.signal });
    canvas.addEventListener("pointerup", (e) => { const d = drag; drag = null; if (d && !d.far) { const h = hit(e); if (h && onPick) onPick(h); } }, { signal: off.signal }); canvas.addEventListener("pointercancel", () => { drag = null; }, { signal: off.signal });
  }
  const size = () => { const b = canvas.getBoundingClientRect(); W = b.width; H = b.height; D = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); cam = null; kick(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); raf = requestAnimationFrame(frame);
  return {
    set(v, decor) { const first = !view; view = v; if (decor) pal = DECOR[decor] || DECOR.indigo; layout(); if (first) { const r = rooms.get(v.cwd); if (r) { for (const q of rooms.values()) { q.x = q.tx; q.y = q.ty; q.grow = 1; } [hero.x, hero.y] = seat(r); } sap = v.seve / v.max; } kick(); },
    play, reset() { view = null; rooms = new Map(); cam = null; pan = { x: 0, y: 0 }; bits = []; rings = []; bloom = 0; dim = 0; hero.path = hero.visit = null; },
    inset(i) { inset = i; kick(); }, whole(b) { all = b; pan = { x: 0, y: 0 }; kick(); }, isWhole: () => all, center() { pan = { x: 0, y: 0 }; kick(); }, pulse: (p) => { ring(p, "#fff0b8"); kick(); },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); off.abort(); },
  };
}
