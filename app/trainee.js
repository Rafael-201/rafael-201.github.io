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

function draw(now) {
  pts = pts.filter((p) => now - p.t < LIFE);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (pts.length < 2) { raf = 0; if (pts.length) raf = requestAnimationFrame(draw); return; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const life = 1 - (now - b.t) / LIFE;          // 1 = tout neuf, 0 = éteint
    if (life <= 0) continue;
    const k = life * life;
    // halo doux, puis cœur fin : rose néon qui tire vers le violet en s'éteignant
    ctx.strokeStyle = `rgba(255, 105, 180, ${0.10 * k})`;
    ctx.lineWidth = 9 * life;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = `rgba(${Math.round(190 + 65 * life)}, ${Math.round(140 + 60 * life)}, 255, ${0.55 * k})`;
    ctx.lineWidth = 0.8 + 1.6 * life;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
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
