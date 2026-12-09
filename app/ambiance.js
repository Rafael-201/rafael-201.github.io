// Ambiance de l'accueil : image de nuit en fond (ville pâle dessinée en thème clair),
// légère traînée lumineuse derrière la souris, reflet qui suit le curseur sur les tuiles.
// Tout se désactive avec « réduire les animations » ; traînée et reflets seulement avec une souris.

import { currentTheme } from "/core/v1/hub.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

// Générateur pseudo-aléatoire à graine fixe : la ville garde la même silhouette d'une visite à l'autre.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

const PALETTES = {
  dark: {
    sky: ["#06050d", "#150a28", "#3b1048"],
    glows: [["rgba(255, 60, 190, 0.55)", 0.72, 0.64, 0.6], ["rgba(110, 80, 255, 0.4)", 0.16, 0.72, 0.5]],
    layers: ["#2c1944", "#1b0f2e", "#0c0716"],
    haze: "rgba(120, 26, 112, 1)",
    windows: ["#ff6ad5", "#b892ff", "#78dcff", "#ffbd7a", "#ffe9f6"],
    windowAlpha: [0.3, 0.62, 0.85],
    neon: ["#ff3fb4", "#a070ff", "#4fd2ff", "#ff7a59"],
    neonAlpha: 0.9,
    beacon: "#ff4d6d",
    ground: "rgba(80, 16, 80, 0.55)",
  },
  light: {
    sky: ["#f4f2fb", "#ece5f7", "#f6dcec"],
    glows: [["rgba(255, 150, 205, 0.40)", 0.72, 0.64, 0.6], ["rgba(150, 135, 255, 0.28)", 0.16, 0.72, 0.5]],
    layers: ["#ddd9ee", "#cbc7e2", "#b5b3d3"],
    haze: "rgba(246, 234, 246, 1)",
    windows: ["#ffffff", "#fff4fb"],
    windowAlpha: [0.25, 0.4, 0.5],
    neon: ["#e9579f", "#7f63e0", "#3aa6d8"],
    neonAlpha: 0.35,
    beacon: "#e9579f",
    ground: "rgba(246, 230, 242, 0.7)",
  },
};

// Trois plans de profondeur : lointain, intermédiaire, proche.
const LAYERS = [
  { top: 0.26, low: 0.74, w: [14, 44], gap: [0, 5], lit: 0.1, win: [2, 2, 5, 6], neon: 0, haze: 0.5, beacon: 0.18, seed: 11 },
  { top: 0.4, low: 0.84, w: [26, 80], gap: [2, 14], lit: 0.13, win: [2, 3, 6, 8], neon: 0.3, haze: 0.3, beacon: 0.08, seed: 23 },
  { top: 0.58, low: 0.95, w: [52, 150], gap: [6, 30], lit: 0.16, win: [3, 4, 8, 11], neon: 0.32, haze: 0, beacon: 0, seed: 37 },
];

function radial(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawCity(canvas) {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const pal = PALETTES[currentTheme()];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.max(0.6, Math.min(1.4, W / 1440));

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(0.55, pal.sky[1]);
  sky.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (const [c, x, y, r] of pal.glows) radial(ctx, W * x, H * y, Math.max(W, H) * r, c);

  LAYERS.forEach((L, i) => {
    const r = rng(L.seed);
    let x = -20 * k;
    while (x < W + 20) {
      const bw = (L.w[0] + r() * (L.w[1] - L.w[0])) * k;
      const y = H * (L.top + Math.pow(r(), 0.8) * (L.low - L.top));
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.layers[i];
      ctx.fillRect(x, y, bw, H - y);

      let roof = y;
      if (r() < 0.3) { // toit en gradins
        const sw = bw * (0.4 + r() * 0.3), sh = (8 + r() * 30) * k;
        ctx.fillRect(x + (bw - sw) / 2, y - sh, sw, sh);
        roof = y - sh;
      }
      if (r() < L.beacon) { // antenne et feu de balisage
        const ah = (18 + r() * 40) * k;
        ctx.fillRect(x + bw / 2 - 0.5, roof - ah, 1, ah);
        ctx.shadowColor = pal.beacon; ctx.shadowBlur = 8 * k;
        ctx.fillStyle = pal.beacon;
        ctx.beginPath(); ctx.arc(x + bw / 2, roof - ah, 1.4 * k, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Fenêtres
      const [ww, wh, sx, sy] = L.win.map((v) => v * k);
      const lit = L.lit * (0.3 + r() * 1.4);
      const tone = pick(r, pal.windows);
      ctx.globalAlpha = pal.windowAlpha[i];
      for (let wy = y + sy; wy < H - sy; wy += sy) {
        for (let wx = x + sx * 0.6; wx < x + bw - ww - sx * 0.4; wx += sx) {
          if (r() < lit) { ctx.fillStyle = r() < 0.8 ? tone : pick(r, pal.windows); ctx.fillRect(wx, wy, ww, wh); }
        }
      }

      // Enseigne lumineuse verticale, sans texte
      if (r() < L.neon) {
        const c = pick(r, pal.neon);
        const nx = x + bw * (0.2 + r() * 0.6), ny = y + (10 + r() * 60) * k, nh = (30 + r() * 110) * k;
        ctx.globalAlpha = pal.neonAlpha;
        ctx.shadowColor = c; ctx.shadowBlur = 16 * k;
        ctx.fillStyle = c;
        ctx.fillRect(nx, ny, 3 * k, nh);
        ctx.shadowBlur = 0;
      }
      x += bw + (L.gap[0] + r() * (L.gap[1] - L.gap[0])) * k;
    }

    // Brume entre les plans
    if (L.haze) {
      const g = ctx.createLinearGradient(0, H * L.top, 0, H);
      g.addColorStop(0, "rgba(0, 0, 0, 0)");
      g.addColorStop(1, pal.haze);
      ctx.globalAlpha = L.haze;
      ctx.fillStyle = g;
      ctx.fillRect(0, H * L.top, W, H);
    }
  });

  // Brouillard au sol
  ctx.globalAlpha = 1;
  const fog = ctx.createLinearGradient(0, H * 0.78, 0, H);
  fog.addColorStop(0, "rgba(0, 0, 0, 0)");
  fog.addColorStop(1, pal.ground);
  ctx.fillStyle = fog;
  ctx.fillRect(0, H * 0.78, W, H * 0.22);
}

function backdrop() {
  // Thème sombre : l'image de fond (app/fond-nuit.webp). Thème clair : la ville pâle dessinée.
  const scene = document.createElement("div");
  scene.className = "amb-scene";
  const city = document.createElement("canvas");
  city.className = "amb-city";
  const photo = document.createElement("div");
  photo.className = "amb-photo";
  scene.append(city, photo);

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

  const paint = () => { if (currentTheme() === "light") drawCity(city); city.classList.add("is-ready"); };
  requestAnimationFrame(paint);
  let t = 0;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(paint, 150); });
  document.addEventListener("hub:theme", paint);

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
    const dark = currentTheme() === "dark";
    const rgb = dark ? "232, 150, 255" : "47, 95, 214";
    const peak = dark ? 0.34 : 0.22;
    ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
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
