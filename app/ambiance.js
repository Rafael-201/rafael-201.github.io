// Ambiance de l'accueil : image de nuit en fond (app/fond-nuit.webp), néons qui respirent,
// légère traînée lumineuse derrière la souris, reflet qui suit le curseur sur les tuiles.
// Tout se désactive avec « réduire les animations » ; traînée et reflets seulement avec une souris.

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

function backdrop() {
  const scene = document.createElement("div");
  scene.className = "amb-scene";
  const photo = document.createElement("div");
  photo.className = "amb-photo";
  scene.append(photo);

  const root = document.createElement("div");
  root.className = "amb";
  root.setAttribute("aria-hidden", "true");
  root.append(scene);
  for (const cls of ["amb-neon", "amb-fog amb-fog-1", "amb-fog amb-fog-2", "amb-veil"]) {
    const d = document.createElement("div"); d.className = cls; root.append(d);
  }
  document.body.prepend(root);

  // L'image apparaît en fondu une fois chargée.
  const img = new Image();
  img.onload = () => photo.classList.add("is-ready");
  img.src = "/app/fond-nuit.webp";

  // Parallaxe douce : le décor glisse de quelques pixels à l'opposé de la souris.
  if (!finePointer.matches) return;
  let tx = 0, ty = 0, queued = false;
  addEventListener("pointermove", (e) => {
    if (reduceMotion.matches || e.pointerType !== "mouse") return;
    tx = (e.clientX / innerWidth - 0.5) * -16;
    ty = (e.clientY / innerHeight - 0.5) * -9;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scene.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`; });
  }, { passive: true });
}

// Traînée lumineuse : chaque point vit un peu moins d'une seconde, puis s'efface.
function trail() {
  if (!finePointer.matches) return;
  const LIFE = 850;
  const c = document.createElement("canvas");
  c.className = "amb-trail";
  c.setAttribute("aria-hidden", "true");
  document.body.append(c);
  const ctx = c.getContext("2d");
  let pts = [], raf = 0;

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(innerWidth * dpr);
    c.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener("resize", size);

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  function draw(now) {
    pts = pts.filter((p) => now - p.t < LIFE);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const rgb = "232, 150, 255", peak = 0.34;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let i = 1; i < pts.length - 1; i++) {
      const life = 1 - (now - pts[i].t) / LIFE;
      const a = mid(pts[i - 1], pts[i]), b = mid(pts[i], pts[i + 1]);
      for (const [wMul, aMul] of [[5, 0.18], [1, 1]]) { // halo large puis trait fin
        ctx.strokeStyle = `rgba(${rgb}, ${(peak * aMul * life * life).toFixed(3)})`;
        ctx.lineWidth = (0.6 + 2.4 * life) * wMul;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, b.x, b.y);
        ctx.stroke();
      }
    }
    raf = pts.length ? requestAnimationFrame(draw) : 0;
  }

  addEventListener("pointermove", (e) => {
    if (reduceMotion.matches || e.pointerType !== "mouse") return;
    pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (!raf) raf = requestAnimationFrame(draw);
  }, { passive: true });
}

// Reflet qui suit le curseur à l'intérieur de chaque tuile (position en %, insensible au zoom de survol).
function tileGlow() {
  if (!finePointer.matches) return;
  for (const tile of document.querySelectorAll(".bento.home .tile")) {
    tile.addEventListener("pointermove", (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      tile.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    }, { passive: true });
  }
}

export function startAmbiance() {
  backdrop();
  trail();
  tileGlow();
}
