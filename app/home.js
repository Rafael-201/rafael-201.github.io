// Accueil du hub : trois tuiles Bento — La Veille, Diagnostic macro, À venir.
// Lit uniquement les fichiers légers publiés par La Veille (même domaine).

import { h, s, getJSON, freshness, FRESH_LABEL, longDay, stamp, ago, currentTheme, setTheme } from "/core/v1/hub.js";
import { startAmbiance } from "/app/ambiance.js";

const CATS = [
  { id: "finance", label: "Finance" },
  { id: "science", label: "Science" },
  { id: "spatial", label: "Spatial" },
  { id: "hotellerie", label: "Hôtellerie" },
];
const MACRO_ROWS = ["Régime du cycle", "Inflation", "Croissance", "Politique monétaire", "Conditions financières"];

const $ = (id) => document.getElementById(id);
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v : "");
const arrow = () => s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: "M7 17 17 7M9 7h8v8" }));

function themeButton() {
  const btn = $("theme-btn");
  const sync = () => {
    const dark = currentTheme() === "dark";
    btn.textContent = dark ? "Thème clair" : "Thème sombre";
    btn.setAttribute("aria-label", dark ? "Passer au thème clair" : "Passer au thème sombre");
  };
  btn.addEventListener("click", () => { setTheme(currentTheme() === "dark" ? "light" : "dark"); sync(); });
  sync();
}

function ring(label, { dashed = false } = {}) {
  return h("div", { class: "ring" }, [
    s("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, s("circle", { cx: 50, cy: 50, r: 42, class: ["ring-bg", dashed && "dashed"] })),
    h("div", { class: "ring-center" }, h("span", { class: "ring-num num" }, label)),
  ]);
}

// ---------- La Veille ----------
function tileVeille(summ) {
  const rub = isObj(summ?.rubriques) ? summ.rubriques : {};
  const items = CATS.filter((c) => isObj(rub[c.id]) && str(rub[c.id].titre));
  const f = summ ? freshness(summ.generated_at, 26) : { state: "down", ageH: null };
  const nPts = items.reduce((n, c) => n + (Array.isArray(rub[c.id].points) ? rub[c.id].points.length : 0), 0);

  $("t-veille").replaceChildren(
    h("div", { class: "tile-head" }, [
      h("div", { class: "tile-title" }, [
        h("span", { class: "tile-kicker" }, "Application"),
        h("h2", { id: "h-veille" }, "La Veille"),
      ]),
      h("span", { class: "grow" }),
      h("span", { class: "pill", title: `Briefing : ${FRESH_LABEL[f.state]}${f.ageH != null ? " · " + ago(f.ageH) : ""}` },
        [h("span", { class: ["dot", f.state] }), "Briefing", h("b", { class: "num" }, summ ? stamp(summ.generated_at) : "—")]),
      h("a", { class: "tile-link", href: "/Veille/", "aria-label": "Ouvrir La Veille", title: "Ouvrir La Veille" }, arrow()),
    ]),
    items.length
      ? h("ol", { class: "brief" }, items.map((c) => {
          const pts = Array.isArray(rub[c.id].points) ? rub[c.id].points.length : 0;
          return h("li", { class: "brief-item", "data-cat": c.id }, [
            h("div", { class: "brief-top" }, [h("span", { class: "cat-dot" }), h("span", { class: "cat" }, c.label), h("span", { class: "grow" }), h("span", { class: "badge" }, `${pts} points`)]),
            h("p", { class: "brief-text" }, str(rub[c.id].titre)),
            h("a", { class: "brief-more", href: `/Veille/#${c.id}` }, "Lire la rubrique →"),
          ]);
        }))
      : h("p", { class: "empty" }, "Le briefing du jour n'est pas encore disponible."),
    h("div", { class: "tile-foot row" }, [
      h("span", {}, items.length ? `${nPts} points rédigés à partir des articles des dernières 30 heures` : ""),
      h("span", { class: "grow" }),
      h("a", { class: "cta", href: "/Veille/" }, "Ouvrir La Veille →"),
    ]),
  );
}

// ---------- Diagnostic macro ----------
function tileMacro() {
  $("t-macro").replaceChildren(
    h("div", { class: "tile-head" }, [
      h("div", { class: "tile-title" }, [
        h("span", { class: "tile-kicker" }, "Application"),
        h("h2", { id: "h-macro" }, "Diagnostic macro"),
      ]),
      h("span", { class: "grow" }),
      h("span", { class: "badge accent" }, "En préparation"),
    ]),
    h("div", { class: "macro-body" }, [
      ring("—", { dashed: true }),
      h("dl", { class: "macro-list" }, MACRO_ROWS.flatMap((r) => [h("dt", {}, r), h("dd", { class: "num muted" }, "—")])),
    ]),
    h("p", { class: "tile-foot" }, "Les indicateurs s'afficheront ici dès que Macro Lab publiera ses données."),
  );
}

// ---------- À venir ----------
function tileNext() {
  $("t-next").replaceChildren(
    h("div", { class: "next-body" }, [
      h("span", { class: "next-plus", "aria-hidden": "true" }, s("svg", { viewBox: "0 0 24 24" }, s("path", { d: "M12 5v14M5 12h14" }))),
      h("h2", { id: "h-next" }, "À venir…"),
      h("p", { class: "muted" }, "Prochaine application"),
    ]),
  );
}

async function main() {
  $("today").textContent = `${longDay()} · Genève`;
  startAmbiance();
  themeButton();
  tileMacro();
  tileNext();
  tileVeille(await getJSON("/Veille/summaries.json"));
  $("bento").setAttribute("aria-busy", "false");
}

main();
