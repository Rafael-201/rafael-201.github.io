// Centre de contrôle — scène d'accueil.
// La pièce (vue large) et un gros plan par objet, décrits dans app/scene.json.
// Survol : l'objet s'allume, le reste s'assombrit. Clic sur un objet : la caméra s'avance et le gros plan
// prend le relais (#panneau, #bureau, #banc). Clic sur une zone d'un gros plan : la caméra plonge, puis le
// sous-site s'ouvre. Calques de lumière et d'ombre préparés par outils/scene_calques.py.

import { h, s, getJSON, longDay, safeUrl } from "/core/v1/hub.js";

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const wide = matchMedia("(min-width: 720px)");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const done = (a) => a.finished.catch(() => {});

const ui = {
  scene: $("contenu"), vues: $("vues"), back: $("back"), titre: $("titre"), date: $("date"),
  etiquette: $("etiquette"), kicker: $("et-kicker"), etTitre: $("et-titre"), lede: $("et-lede"),
  portes: $("portes"), voile: $("voile"),
};
const st = { data: null, vues: {}, cur: null, busy: false, lit: null, mx: 0, my: 0 };

/* ---------- Cadrage ---------- */
// Place la boîte [x, y, w, h] de l'image au centre d'un cadre W × H. « cover » remplit sans vide,
// « contain » montre toute la boîte (pour s'avancer vers un objet).
function fit(v, box, W, H, mode = "cover") {
  const [x, y, w, hh] = box || [0, 0, v.w, v.h];
  const floor = Math.max(W / v.w, H / v.h);
  let s = mode === "cover" ? Math.max(W / w, H / hh) : Math.min(W / w, H / hh);
  s = Math.max(s, floor);
  const tx = Math.min(0, Math.max(W - v.w * s, W / 2 - (x + w / 2) * s));
  const ty = Math.min(0, Math.max(H - v.h * s, H / 2 - (y + hh / 2) * s));
  return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
}
function bbox(forme, pad = 0.12) {
  const xs = forme.map((p) => p[0]), ys = forme.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, hh = Math.max(...ys) - y0;
  return [x0 - w * pad, y0 - hh * pad, w * (1 + 2 * pad), hh * (1 + 2 * pad)];
}
const size = () => ({ W: ui.vues.clientWidth, H: ui.vues.clientHeight });
const parse = (t) => { const m = t.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/); return { tx: +m[1], ty: +m[2], s: +m[3] }; };
// Cadre de la vue large qui pose l'objet (sa forme) exactement là où il apparaît dans le gros plan au repos
function aligned(A, z, B) {
  const { W, H } = size();
  const r = parse(fit(B.v, null, W, H));
  const [ox, oy, ow, oh] = B.v.objet || [0, 0, B.v.w, B.v.h];
  const R = { x: r.tx + ox * r.s, y: r.ty + oy * r.s, w: ow * r.s, h: oh * r.s };
  const [bx, by, bw, bh] = bbox(z.forme, 0);
  const sc = Math.sqrt((R.w / bw) * (R.h / bh));
  const tx = R.x + R.w / 2 - (bx + bw / 2) * sc, ty = R.y + R.h / 2 - (by + bh / 2) * sc;
  return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
}
const rest = (V) => { const { W, H } = size(); return fit(V.v, null, W, H); };

/* ---------- Construction des vues ---------- */
function build(id, v) {
  const sec = h("section", { class: "vue", "data-vue": id, "aria-label": v.titre });
  const stage = h("div", { class: "stage" });
  const cam = h("div", { class: "cam" });
  cam.style.width = `${v.w}px`;
  cam.style.height = `${v.h}px`;
  cam.append(h("img", { class: "fond", src: `/app/scene/${v.image}`, alt: "", width: v.w, height: v.h, decoding: "async" }));

  const ombres = h("div", { class: "ombres", "aria-hidden": "true" });
  const nuit = h("div", { class: "nuit", "aria-hidden": "true" });
  const eclats = h("div", { class: "eclats", "aria-hidden": "true" });
  const svg = s("svg", { class: "zones", viewBox: `0 0 ${v.w} ${v.h}`, preserveAspectRatio: "none", role: "group", "aria-label": v.titre });
  for (const z of v.zones) {
    ombres.append(h("img", { src: `/app/scene/${id}-${z.id}-ombre.webp`, alt: "", "data-z": z.id, decoding: "async" }));
    const [x, y, w, hh] = z.cadre;
    const e = h("img", { src: `/app/scene/${id}-${z.id}-eclat.webp`, alt: "", "data-z": z.id, width: w, height: hh, decoding: "async" });
    Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px` });
    eclats.append(e);
    const a = s("a", { class: ["zone", !z.vers && "bientot"], "data-z": z.id, href: (z.vers && safeUrl(z.vers)) || "#",
      "aria-label": z.vers ? z.label : `${z.label} (bientôt)` });
    a.append(s("path", { d: `M ${z.forme.map((p) => p.join(" ")).join(" L ")} Z` }));
    svg.append(a);
  }
  cam.append(ombres, nuit, eclats, svg);
  stage.append(cam);
  sec.append(stage);
  ui.vues.append(sec);
  return { id, v, sec, stage, cam, svg, nuit, zone: (zid) => v.zones.find((z) => z.id === zid) };
}

/* ---------- Lumière : la zone s'allume, le reste s'assombrit ---------- */
function light(V, zid) {
  const prev = V.lit;
  if (prev === zid) return;
  // d'une zone à l'autre : une pénombre passagère évite l'éclaircie entre les deux ombres
  if (prev && zid && !reduced.matches && !V.sec.classList.contains("snap")) {
    V.nuit.animate([{ opacity: 0 }, { opacity: 0.22, offset: 0.5 }, { opacity: 0 }], { duration: 600, easing: "ease-in-out" });
  }
  V.cam.querySelectorAll(".ombres img, .eclats img").forEach((im) => im.classList.toggle("on", im.dataset.z === zid));
  ui.portes.querySelectorAll(".porte").forEach((p) => p.classList.toggle("on", p.dataset.z === zid && V === st.vues[st.cur]));
  V.lit = zid || null;
}
function snapLight(V, zid) {
  V.sec.classList.add("snap");
  light(V, zid);
  void V.sec.offsetWidth;
  V.sec.classList.remove("snap");
}

/* ---------- Étiquette ---------- */
function showLabel(V, zid, x, y) {
  const z = zid && V.zone(zid);
  if (!z || !wide.matches) { ui.etiquette.classList.remove("show"); return; }
  ui.kicker.textContent = z.kicker || "";
  ui.etTitre.textContent = z.label;
  ui.lede.textContent = z.lede || "";
  ui.etiquette.classList.toggle("bientot", !z.vers);
  if (x == null) {
    const r = V.svg.querySelector(`[data-z="${zid}"]`).getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + r.height * 0.3;
  }
  const lw = ui.etiquette.offsetWidth || 320, lh = ui.etiquette.offsetHeight || 130;
  const lx = Math.min(innerWidth - lw - 12, Math.max(12, x + 18));
  const ly = Math.min(innerHeight - lh - 12, Math.max(12, y + 14));
  ui.etiquette.style.translate = `${lx}px ${ly}px`;
  ui.etiquette.classList.add("show");
}

/* ---------- Interface selon la vue ---------- */
function setUI(id) {
  const V = st.vues[id], v = V.v, isRoot = id === st.data.depart;
  ui.back.hidden = isRoot;
  ui.titre.textContent = v.titre;
  ui.date.hidden = !isRoot;
  document.title = isRoot ? "Centre de contrôle" : `${v.titre} · Centre de contrôle`;
  ui.portes.setAttribute("aria-label", isRoot ? "Objets de la pièce" : `Zones : ${v.titre}`);
  ui.portes.replaceChildren(...v.zones.map((z) => {
    const p = h("a", { class: "porte", href: (z.vers && safeUrl(z.vers)) || "#", "data-z": z.id }, [z.label]);
    if (!z.vers) p.append(h("span", { class: "tag" }, "bientôt"));
    return p;
  }));
}

/* ---------- Transitions ---------- */
const parentOf = (id) => st.data.depart; // les gros plans sont tous ouverts depuis la pièce
const sourceZone = (id) => st.vues[parentOf(id)].v.zones.find((z) => z.vers === `#${id}`);

function activate(id, { keepStage = false } = {}) {
  for (const V of Object.values(st.vues)) {
    V.sec.classList.toggle("active", V.id === id);
    V.sec.classList.remove("en-scene");
    V.cam.getAnimations().forEach((a) => a.cancel());
    V.sec.getAnimations().forEach((a) => a.cancel());
    if (!(keepStage && V.id === id)) V.stage.getAnimations().forEach((a) => a.cancel());
    V.cam.style.transform = rest(V);
    V.stage.style.transform = "";
    if (V.id !== id) snapLight(V, null);
  }
  st.cur = id;
  setUI(id);
}

// Pièce → gros plan : la caméra s'avance vers l'objet, le gros plan net prend le relais en fondu.
async function zoomIn(fromId, toId) {
  const A = st.vues[fromId], B = st.vues[toId], z = sourceZone(toId);
  const { W, H } = size();
  light(A, z.id);
  A.stage.style.transform = "";
  // la caméra s'avance jusqu'à poser l'objet là où il sera dans le gros plan, puis le gros plan net prend le relais
  const pushed = done(A.cam.animate([{ transform: A.cam.style.transform || rest(A) }, { transform: aligned(A, z, B) }],
    { duration: 1300, easing: "cubic-bezier(.65,0,.25,1)", fill: "forwards" }));
  await wait(780);
  B.cam.style.transform = rest(B);
  B.stage.style.transform = "";
  snapLight(B, null);
  B.sec.classList.add("en-scene");
  const faded = done(B.sec.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 560, easing: "ease-in-out", fill: "forwards" }));
  await faded;
  await pushed;
  activate(toId);
}

// Gros plan → pièce : le gros plan s'efface pendant que la caméra recule depuis l'objet.
// Retour : exactement la plongée à l'envers. La pièce est d'abord préparée sous le gros plan, déjà
// cadrée sur l'objet et décodée (sinon : image noire et saccades au premier affichage) ; puis le gros
// plan s'efface pendant que la caméra recule sur la même durée, avec la courbe inverse de l'aller.
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
async function zoomOut(fromId, toId) {
  const A = st.vues[fromId], B = st.vues[toId], z = sourceZone(fromId);
  const close = aligned(B, z, A);
  A.sec.style.zIndex = "2";
  B.cam.getAnimations().forEach((x) => x.cancel());
  B.cam.style.transform = close;
  B.stage.style.transform = "";
  snapLight(B, z.id);
  B.sec.style.opacity = "1";
  B.sec.classList.add("en-scene");
  const imgs = [B.cam.querySelector(".fond"), ...B.cam.querySelectorAll(`[data-z="${z.id}"]`)].filter((im) => im.decode);
  await Promise.race([Promise.all(imgs.map((im) => im.decode().catch(() => {}))), wait(600)]);
  await nextFrame(); await nextFrame();

  const pulled = done(B.cam.animate([{ transform: close }, { transform: rest(B) }],
    { duration: 1300, easing: "cubic-bezier(.75,0,.35,1)", fill: "forwards" }));
  const faded = done(A.sec.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, easing: "ease-in-out", fill: "forwards" }));
  const relight = setTimeout(() => light(B, null), 720);
  await faded;
  A.sec.style.zIndex = "";
  await pulled;
  clearTimeout(relight);
  B.sec.style.opacity = "";
  activate(toId);
}
async function travel(toId) {
  const fromId = st.cur;
  if (!toId || toId === fromId || st.busy) { if (toId && toId !== fromId) activate(toId); return; }
  hideLabel();
  if (reduced.matches) { activate(toId); return; }
  st.busy = true;
  ui.scene.classList.add("en-route");
  try {
    if (fromId === st.data.depart && sourceZone(toId)) await zoomIn(fromId, toId);
    else if (toId === st.data.depart && sourceZone(fromId)) await zoomOut(fromId, toId);
    else activate(toId);
  } finally {
    st.busy = false;
    ui.scene.classList.remove("en-route");
    ui.scene.focus({ preventScroll: true });
  }
}

// Ouvrir un sous-site : la caméra plonge dans la zone, voile noir, puis navigation.
async function enter(V, z) {
  if (st.busy) return;
  const url = safeUrl(z.vers);
  if (!url) return;
  if (reduced.matches) { location.href = url; return; }
  st.busy = true;
  ui.scene.classList.add("en-route");
  hideLabel();
  light(V, z.id);
  const { W, H } = size();
  V.cam.animate([{ transform: V.cam.style.transform }, { transform: fit(V.v, bbox(z.forme, 0.04), W, H, "contain") }],
    { duration: 950, easing: "cubic-bezier(.7,0,.25,1)", fill: "forwards" });
  await wait(480);
  await done(ui.voile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: "ease-in", fill: "forwards" }));
  location.href = url;
}

// Retour par le bouton « précédent » du navigateur sur une page gardée en mémoire : on remet la scène en place
addEventListener("pageshow", (e) => {
  if (!e.persisted || !st.data) return;
  ui.voile.getAnimations().forEach((a) => a.cancel());
  st.busy = false;
  ui.scene.classList.remove("en-route");
  activate(st.cur);
});

/* ---------- Interactions ---------- */
const viewFromHash = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  return st.vues[id] ? id : st.data.depart;
};
function hideLabel() { ui.etiquette.classList.remove("show"); }

let leaveTimer = 0;
function hoverZone(zid, x, y) {
  const V = st.vues[st.cur];
  clearTimeout(leaveTimer);
  if (V.lit !== zid) {
    if (!V.lit) light(V, zid);
    else leaveTimer = setTimeout(() => { if (!st.busy) light(V, zid); }, 120);
  }
  showLabel(V, zid, x, y);
  ui.scene.classList.add("touche");
}
function leaveZone() {
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => { if (!st.busy) { light(st.vues[st.cur], null); hideLabel(); } }, 320);
}

function activateZone(e, el) {
  const V = st.vues[st.cur], z = V.zone(el.dataset.z);
  if (!z) return;
  if (!z.vers) { // pas encore de sous-site : on le dit, sans partir
    e.preventDefault();
    light(V, z.id);
    showLabel(V, z.id, e.clientX || undefined, e.clientY || undefined);
    ui.etiquette.animate([{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], { duration: 420, easing: "ease-out" });
    return;
  }
  if (z.vers.startsWith("#")) return; // gros plan : géré par le changement d'adresse
  e.preventDefault();
  enter(V, z);
}

function bindInteractions() {
  ui.vues.addEventListener("pointerover", (e) => {
    const a = e.target.closest(".zone");
    if (a && !st.busy && a.closest(".vue").dataset.vue === st.cur) hoverZone(a.dataset.z, e.clientX, e.clientY);
  });
  ui.vues.addEventListener("pointermove", (e) => {
    const a = e.target.closest(".zone");
    if (a && !st.busy) showLabel(st.vues[st.cur], a.dataset.z, e.clientX, e.clientY);
  });
  ui.vues.addEventListener("pointerout", (e) => {
    if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".zone"))) leaveZone();
  });
  ui.vues.addEventListener("focusin", (e) => { const a = e.target.closest(".zone"); if (a) hoverZone(a.dataset.z); });
  ui.vues.addEventListener("focusout", leaveZone);
  ui.vues.addEventListener("click", (e) => { const a = e.target.closest(".zone"); if (a) activateZone(e, a); });

  ui.portes.addEventListener("pointerover", (e) => { const p = e.target.closest(".porte"); if (p && !st.busy && wide.matches) { clearTimeout(leaveTimer); light(st.vues[st.cur], p.dataset.z); } });
  ui.portes.addEventListener("pointerout", (e) => { if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".porte"))) leaveZone(); });
  ui.portes.addEventListener("click", (e) => { const p = e.target.closest(".porte"); if (p) activateZone(e, p); });

  ui.back.addEventListener("click", (e) => {
    e.preventDefault();
    if (st.busy) return;
    history.pushState(null, "", location.pathname);
    travel(st.data.depart);
  });
  addEventListener("hashchange", () => travel(viewFromHash()));
  addEventListener("popstate", () => { if (!location.hash) travel(st.data.depart); });

  // Parallaxe douce : la vue glisse de quelques pixels à l'opposé de la souris
  addEventListener("pointermove", (e) => {
    if (!finePointer.matches || reduced.matches || st.busy || !wide.matches) return;
    const V = st.vues[st.cur];
    V.stage.style.transform = `translate3d(${((e.clientX / innerWidth - 0.5) * -14).toFixed(1)}px, ${((e.clientY / innerHeight - 0.5) * -8).toFixed(1)}px, 0)`;
  }, { passive: true });

  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (!st.busy) activate(st.cur); }, 120); });
}

/* ---------- Démarrage ---------- */
async function main() {
  ui.date.textContent = longDay();
  st.data = await getJSON("/app/scene.json");
  if (!st.data || !st.data.vues) { ui.titre.textContent = "Centre de contrôle (scène indisponible)"; return; }
  for (const [id, v] of Object.entries(st.data.vues)) st.vues[id] = build(id, v);
  bindInteractions();
  const first = viewFromHash();
  activate(first);
  ui.scene.setAttribute("aria-busy", "false");
  if (!reduced.matches) {
    st.vues[first].sec.animate([{ opacity: 0, filter: "brightness(.4)" }, { opacity: 1, filter: "none" }], { duration: 1400, easing: "ease-out" });
    st.vues[first].stage.animate([{ transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 2200, easing: "cubic-bezier(.2,.7,.1,1)" });
  }
  // précharger les gros plans une fois la pièce affichée
  setTimeout(() => Object.values(st.data.vues).forEach((v) => { const im = new Image(); im.src = `/app/scene/${v.image}`; }), 800);
}

/* Effet fantôme : le titre, la date et les noms des sites pâlissent tous en même temps. Chaque animation
   est calée sur la même horloge (celle de la page), y compris pour les noms recréés en changeant de vue
   ou relancés après un survol : sans ça, chacun repartait de son côté et l'effet se propageait en chaîne. */
document.addEventListener("animationstart", (e) => {
  if (e.animationName !== "fantome" || !e.target.getAnimations) return;
  e.target.getAnimations().forEach((a) => { if (a.animationName === "fantome") a.startTime = 0; });
});

main();
