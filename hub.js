// Hub — utilitaires communs v1 (module ES, sans dépendance).
// Règle de sécurité : aucune donnée externe n'est injectée en HTML. Tout passe par h() et textContent.

export const TZ = "Europe/Zurich";
const LOCALE = "fr-CH";

// ---------- Stockage local (préférences de confort uniquement) ----------
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* stockage indisponible */ } },
};

// ---------- Thème ----------
export function currentTheme() { return document.documentElement.dataset.theme === "light" ? "light" : "dark"; }
export function setTheme(theme) {
  const t = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  store.set("hub.theme", t);
  document.dispatchEvent(new CustomEvent("hub:theme", { detail: t }));
}

// ---------- Construction sûre du DOM ----------
const SVG_NS = "http://www.w3.org/2000/svg";
const URL_ATTRS = new Set(["href", "src", "xlink:href", "action", "formaction"]);

function applyAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) throw new Error("Attribut d'événement interdit : " + k); // jamais de gestionnaire en attribut
    if (k === "style") throw new Error("Attribut style interdit : utiliser une classe ou el.style");
    if (URL_ATTRS.has(k)) { const safe = safeUrl(v); if (!safe) continue; el.setAttribute(k, safe); continue; }
    if (k === "class") el.setAttribute("class", Array.isArray(v) ? v.filter(Boolean).join(" ") : v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
}
function append(el, children) {
  for (const c of [].concat(children ?? [])) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
/** Élément HTML : h("a", {href, class}, ["texte", autreNoeud]) — le texte est toujours inséré comme texte. */
export function h(tag, attrs, children) { const el = document.createElement(tag); applyAttrs(el, attrs); append(el, children); return el; }
/** Élément SVG, même règles. */
export function s(tag, attrs, children) { const el = document.createElementNS(SVG_NS, tag); applyAttrs(el, attrs); append(el, children); return el; }

/** N'accepte que http(s) ou un chemin relatif au site. Tout le reste (javascript:, data:, //autre-site) est rejeté. */
export function safeUrl(raw) {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (v.startsWith("#")) return v;
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch (e) { return null; }
}

/** Lien sortant : nouvel onglet, sans transmettre l'adresse du hub ni l'accès à window.opener. */
export function extLink(href, children, cls) {
  return h("a", { href, class: cls, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer" }, children);
}

// ---------- Chargement des données ----------
/** Lit un JSON du même site, avec délai maximal. Renvoie null en cas d'échec (jamais d'exception). */
export async function getJSON(path, { timeout = 8000 } = {}) {
  const url = safeUrl(path);
  if (!url || !url.startsWith("/")) return null; // le hub ne lit que son propre domaine
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { cache: "no-cache", signal: ctrl.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally { clearTimeout(timer); }
}

// ---------- Fraîcheur ----------
export const FRESH_LABEL = { fresh: "à jour", late: "en retard", stale: "périmé", down: "indisponible", planned: "prévu" };
const RANK = { fresh: 0, planned: 0, late: 1, stale: 2, down: 3 };

/** fresh ≤ max_age_h < late ≤ 2 × max_age_h < stale ; down si pas de date lisible. */
export function freshness(generatedAt, maxAgeH, now = Date.now()) {
  const t = Date.parse(generatedAt);
  if (!Number.isFinite(t)) return { state: "down", ageH: null };
  const ageH = Math.max(0, (now - t) / 36e5);
  const max = Number(maxAgeH) > 0 ? Number(maxAgeH) : 26;
  return { state: ageH <= max ? "fresh" : ageH <= 2 * max ? "late" : "stale", ageH };
}
export function worst(states) { return states.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "fresh"); }

// ---------- Formats (heure de Genève) ----------
const nf = (d) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const nf2 = nf(2);
export function num(v, digits = 2) { return Number.isFinite(v) ? (digits === 2 ? nf2 : nf(digits)).format(v) : "—"; }
export function pct(v) {
  if (!Number.isFinite(v)) return "—";
  return (v > 0 ? "+" : v < 0 ? "−" : "") + nf2.format(Math.abs(v)) + " %";
}
export function trend(v) { return !Number.isFinite(v) || v === 0 ? "flat" : v > 0 ? "up" : "down"; }

const fTime = new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const fDay = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fShort = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "short" });
const fDayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export function time(iso) { const d = new Date(iso); return isNaN(d) ? "—" : fTime.format(d); }
export function longDay(d = new Date()) { const t = fDay.format(d); return t.charAt(0).toUpperCase() + t.slice(1); }
/** « 07:17 » si c'est aujourd'hui à Genève, sinon « 7 déc. 07:17 ». */
export function stamp(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  return fDayKey.format(d) === fDayKey.format(new Date()) ? fTime.format(d) : `${fShort.format(d)} ${fTime.format(d)}`;
}
export function ago(hours) {
  if (!Number.isFinite(hours)) return "—";
  if (hours < 1) return `il y a ${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `il y a ${Math.round(hours)} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}
