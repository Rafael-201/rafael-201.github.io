// Centre de contrôle — traînée lumineuse derrière la souris, sur la vue large (la pièce) seulement.
// Discrète : un fin trait néon qui s'efface en moins d'une seconde. Rien au toucher, ni si l'on réduit les animations.

const LIFE = 700;      // durée de vie d'un point de la traînée, en ms
const MAX_POINTS = 70;

const scene = document.getElementById("contenu");
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const cv = document.createElement("canvas");
cv.className = "trainee";
cv.setAttribute("aria-hidden", "true");
scene.append(cv);
const ctx = cv.getContext("2d");

let pts = [];
let raf = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(innerWidth * dpr);
  cv.height = Math.round(innerHeight * dpr);
}
resize();
addEventListener("resize", resize);

// La traînée ne vit que sur la pièce, au repos (pas pendant un déplacement de caméra ni sur un gros plan).
function onHome() {
  const v = scene.querySelector(".vue.active");
  return !!v && v.dataset.vue === "piece" && !scene.classList.contains("en-route");
}

// Le trait est dessiné en couleurs opaques (plus sombres à mesure qu'il s'éteint) sur un calque
// fusionné en « screen » avec la scène : là où deux morceaux se touchent, ils se recouvrent sans
// s'additionner, donc aucun point brillant aux jointures. Les points sont reliés par des courbes
// (milieux + points de contrôle) pour un trait lisse.
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const rgb = (r, g, b, f) => `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;

function pieces(now) {
  // Chaque morceau va du milieu précédent au milieu suivant en passant par un point de la souris.
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const from = i === 0 ? pts[0] : mid(pts[i - 1], pts[i]);
    const to = i === n - 2 ? pts[n - 1] : mid(pts[i], pts[i + 1]);
    const ctrl = i === 0 ? null : pts[i];
    const life = 1 - (now - pts[i + 1].t) / LIFE; // 1 = tout neuf, 0 = éteint
    if (life > 0) out.push({ from, to, ctrl, life });
  }
  return out;
}

function stroke(p, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(p.from.x, p.from.y);
  if (p.ctrl) ctx.quadraticCurveTo(p.ctrl.x, p.ctrl.y, p.to.x, p.to.y);
  else ctx.lineTo(p.to.x, p.to.y);
  ctx.stroke();
}

function draw(now) {
  pts = pts.filter((p) => now - p.t < LIFE);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (pts.length < 2) { raf = 0; if (pts.length) raf = requestAnimationFrame(draw); return; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const list = pieces(now);
  // halo doux d'abord, puis le cœur fin par-dessus : rose néon qui tire vers le violet en s'éteignant
  for (const p of list) { const k = p.life * p.life; stroke(p, 9 * p.life, rgb(255, 105, 180, 0.12 * k)); }
  for (const p of list) { const k = p.life * p.life; stroke(p, 0.8 + 1.6 * p.life, rgb(190 + 65 * p.life, 140 + 60 * p.life, 255, 0.6 * k)); }
  raf = requestAnimationFrame(draw);
}

function add(x, y, t) {
  const last = pts[pts.length - 1];
  if (last && Math.hypot(x - last.x, y - last.y) < 2) return;
  pts.push({ x, y, t });
  if (pts.length > MAX_POINTS) pts.shift();
}

addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || !fine.matches || reduced.matches) return;
  if (!onHome()) { pts = []; return; }
  const now = performance.now();
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  if (list.length) list.forEach((c) => add(c.clientX, c.clientY, now));
  else add(e.clientX, e.clientY, now);
  if (!raf) raf = requestAnimationFrame(draw);
}, { passive: true });

// En partant vers un gros plan ou un sous-site, la traînée s'efface aussitôt.
scene.addEventListener("click", () => { pts = []; });
addEventListener("hashchange", () => { pts = []; });
