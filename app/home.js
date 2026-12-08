// Accueil du hub : tableau de bord Bento.
// Phase 1 : lit uniquement les fichiers légers publiés par La Veille (même domaine). Macro Lab : emplacement prévu.

import { h, s, extLink, getJSON, freshness, worst, FRESH_LABEL, num, pct, trend, time, longDay, stamp, ago, TZ } from "/core/v1/hub.js";

const CATS = [
  { id: "finance", label: "Finance" },
  { id: "science", label: "Science" },
  { id: "spatial", label: "Spatial" },
  { id: "hotellerie", label: "Hôtellerie" },
];
// Indices du graphique (dans cet ordre) ; la liste complète reste dans la tuile Indices.
const CHART = ["S&P 500", "Nasdaq", "Euro Stoxx 50", "CAC 40", "DAX", "SMI", "Nikkei 225", "Hang Seng", "Shanghai Composite"];
const SHORT = { "S&P 500": "S&P", "Nasdaq": "NDQ", "Euro Stoxx 50": "SX5E", "CAC 40": "CAC", "DAX": "DAX", "SMI": "SMI", "Nikkei 225": "NKY", "Hang Seng": "HSI", "Shanghai Composite": "SHCOMP" };
const MACRO_ROWS = ["Régime du cycle", "Inflation", "Croissance", "Politique monétaire", "Conditions financières"];

const $ = (id) => document.getElementById(id);
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v : "");

function head(id, title, meta, linkHref, linkLabel) {
  return h("div", { class: "tile-head" }, [
    h("h2", { id }, title),
    meta ? h("span", { class: "tile-meta" }, meta) : null,
    h("span", { class: "grow" }),
    linkHref ? h("a", { class: "tile-link", href: linkHref, "aria-label": linkLabel, title: linkLabel },
      s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: "M7 17 17 7M9 7h8v8" }))) : null,
  ]);
}

function ring(value, total, label, { dashed = false } = {}) {
  const r = 42, c = 2 * Math.PI * r, share = total > 0 ? Math.min(1, value / total) : 0;
  const arc = s("circle", { cx: 50, cy: 50, r, class: "ring-val", "stroke-dasharray": `${(c * share).toFixed(1)} ${c.toFixed(1)}`, transform: "rotate(-90 50 50)" });
  return h("div", { class: "ring" }, [
    s("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, [s("circle", { cx: 50, cy: 50, r, class: ["ring-bg", dashed && "dashed"] }), dashed ? null : arc]),
    h("div", { class: "ring-center" }, [h("span", { class: "ring-num num" }, label), h("span", { class: "ring-sub" }, total ? `sur ${total}` : "")]),
  ]);
}

// ---------- Tuiles ----------
function tileStatus(rows) {
  const ok = rows.filter((r) => r.state === "fresh").length;
  const el = $("t-status");
  el.replaceChildren(
    head("h-status", "État des données", "modules actifs"),
    h("div", { class: "status-body" }, [
      ring(ok, rows.length, `${ok}`),
      h("ul", { class: "status-list" }, rows.map((r) => h("li", {}, [
        h("span", { class: ["dot", r.state] }),
        h("span", { class: "grow" }, r.label),
        h("span", { class: "muted num" }, r.at ? stamp(r.at) : "—"),
      ]))),
    ]),
    h("p", { class: "tile-foot" }, "À jour : moins de 26 h · en retard : moins de 52 h"),
  );
}

function tileMarkets(markets) {
  const el = $("t-markets");
  const list = Array.isArray(markets?.indices) ? markets.indices : [];
  const data = CHART.map((n) => list.find((i) => i && i.name === n)).filter((i) => i && Number.isFinite(i.month_pct));
  if (!data.length) { el.replaceChildren(head("h-markets", "Marchés · 1 mois"), h("p", { class: "empty" }, "Données de marché indisponibles.")); return; }
  const max = Math.max(1, ...data.map((i) => Math.abs(i.month_pct)));
  const bars = h("div", { class: "bars", role: "img", "aria-label": "Variation sur un mois : " + data.map((i) => `${i.name} ${pct(i.month_pct)}`).join(", ") },
    data.map((i) => {
      const up = i.month_pct >= 0;
      const fill = h("span", { class: ["bar-fill", up ? "pos" : "neg"] });
      fill.style.height = `${Math.max(2, (Math.abs(i.month_pct) / max) * 100)}%`;
      return h("div", { class: "bar", title: `${i.name} : ${pct(i.month_pct)} sur un mois` }, [
        h("span", { class: ["bar-val num", up ? "up" : "down"] }, pct(i.month_pct).replace(" %", "")),
        h("div", { class: "bar-track" }, [h("div", { class: "bar-half top" }, up ? fill : null), h("div", { class: "bar-half bottom" }, up ? null : fill)]),
        h("span", { class: "bar-lab" }, SHORT[i.name] || i.name),
      ]);
    }));
  el.replaceChildren(head("h-markets", "Marchés · 1 mois", `clôture ${stamp(markets.generated_at)}`, "/Veille/#finance", "Ouvrir la rubrique Finance de La Veille"), bars,
    h("p", { class: "tile-foot" }, "Variation en % sur un mois · Yahoo Finance via La Veille"));
}

function tileClock(launches) {
  const el = $("t-clock");
  const clock = h("span", { class: "clock num" }, "--:--");
  const tick = () => { clock.textContent = new Intl.DateTimeFormat("fr-CH", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date()); };
  tick(); setInterval(tick, 20000);
  const now = Date.now();
  const next = (Array.isArray(launches?.launches) ? launches.launches : [])
    .filter((l) => l && Date.parse(l.net) > now).sort((a, b) => Date.parse(a.net) - Date.parse(b.net))[0];
  let launch = h("p", { class: "empty" }, "Aucun lancement à venir connu.");
  if (next) {
    const hrs = (Date.parse(next.net) - now) / 36e5;
    const when = hrs < 24 ? `dans ${Math.max(1, Math.round(hrs))} h` : `dans ${Math.floor(hrs / 24)} j ${Math.round(hrs % 24)} h`;
    launch = h("div", { class: "launch" }, [
      h("span", { class: "launch-k" }, "Prochain lancement"),
      h("span", { class: "launch-name" }, str(next.name).replace(/\s*\|\s*/g, " · ")),
      h("span", { class: "muted" }, `${str(next.provider)} · ${when}`),
    ]);
  }
  el.replaceChildren(head("h-clock", "Genève"), h("div", { class: "clock-wrap" }, [clock, h("span", { class: "muted" }, longDay())]), launch);
}

function tileBrief(summ) {
  const el = $("t-brief");
  const rub = isObj(summ?.rubriques) ? summ.rubriques : {};
  const items = CATS.filter((c) => isObj(rub[c.id]) && str(rub[c.id].titre));
  const nPts = items.reduce((n, c) => n + (Array.isArray(rub[c.id].points) ? rub[c.id].points.length : 0), 0);
  el.replaceChildren(
    head("h-brief", "Briefing du jour", summ ? `La Veille · ${stamp(summ.generated_at)}` : "La Veille", "/Veille/#une", "Ouvrir le briefing complet dans La Veille"),
    items.length ? h("ol", { class: "brief" }, items.map((c) => {
      const pts = Array.isArray(rub[c.id].points) ? rub[c.id].points : [];
      return h("li", { class: "brief-item", "data-cat": c.id }, [
        h("div", { class: "brief-top" }, [h("span", { class: "cat-dot" }), h("span", { class: "cat" }, c.label), h("span", { class: "grow" }), h("span", { class: "badge" }, `${pts.length} points`)]),
        h("p", { class: "brief-text" }, str(rub[c.id].titre)),
        h("a", { class: "brief-more", href: `/Veille/#${c.id}` }, "Lire la rubrique →"),
      ]);
    })) : h("p", { class: "empty" }, "Le briefing du jour n'est pas encore disponible."),
    h("p", { class: "tile-foot" }, items.length ? `${nPts} points rédigés à partir des articles des dernières 30 heures` : ""),
  );
}

function tileMacro() {
  $("t-macro").replaceChildren(
    head("h-macro", "Diagnostic macro", "Macro Lab"),
    h("div", { class: "macro-body" }, [
      ring(0, 0, "—", { dashed: true }),
      h("dl", { class: "macro-list" }, MACRO_ROWS.flatMap((r) => [h("dt", {}, r), h("dd", { class: "num muted" }, "—")])),
    ]),
    h("div", { class: "macro-next" }, [
      h("span", { class: "launch-k" }, "Agenda des publications"),
      h("p", { class: "empty" }, "Banques centrales et statistiques à venir : arrive avec le socle de données de Macro Lab (phase 3)."),
    ]),
    h("p", { class: "tile-foot" }, [h("span", { class: "badge accent" }, "Phase 4"), " S'affichera dès que Macro Lab publiera diagnostic.json."]),
  );
}

function tileIndices(markets) {
  const el = $("t-indices");
  const list = (Array.isArray(markets?.indices) ? markets.indices : []).filter((i) => i && Number.isFinite(i.last));
  el.replaceChildren(
    head("h-indices", "Indices", markets ? `${list.length} places · dernière clôture` : ""),
    list.length ? h("div", { class: "idx-scroll" }, h("table", { class: "idx" }, [
      h("thead", {}, h("tr", {}, [h("th", { scope: "col" }, "Indice"), h("th", { scope: "col" }, "Dernier"), h("th", { scope: "col" }, "Séance"), h("th", { scope: "col" }, "1 mois")])),
      h("tbody", {}, list.map((i) => h("tr", {}, [
        h("th", { scope: "row" }, str(i.name)),
        h("td", { class: "num" }, num(i.last)),
        h("td", {}, h("span", { class: ["badge num", trend(i.change_pct)] }, pct(i.change_pct))),
        h("td", { class: ["num", trend(i.month_pct)] }, pct(i.month_pct)),
      ]))),
    ])) : h("p", { class: "empty" }, "Indices indisponibles."),
  );
}

function tileApps(modules, states) {
  const label = { active: "En service", planned: "En préparation", slot: "Libre" };
  $("applications").replaceChildren(
    head("h-apps", "Applications"),
    h("div", { class: "apps" }, [...modules, { id: "slot-x", name: "Emplacement libre", status: "slot", description: "Futur module" }].slice(0, 4).map((m) => {
      const inner = [
        h("span", { class: "app-name" }, str(m.name)),
        h("span", { class: "app-desc" }, str(m.description)),
        h("span", { class: "app-state" }, [h("span", { class: ["dot", m.status === "active" ? states[m.id] || "fresh" : m.status === "planned" ? "planned" : null] }), label[m.status] || ""]),
      ];
      return m.status === "slot" ? h("div", { class: "app is-slot" }, inner) : h("a", { class: ["app", m.status === "planned" && "is-planned"], href: m.path }, inner);
    })),
  );
}

function tileSources(status) {
  const el = $("t-sources");
  const src = Array.isArray(status?.sources) ? status.sources.filter(isObj) : [];
  const ok = src.filter((x) => x.ok === true).length;
  const down = src.filter((x) => x.ok !== true).map((x) => str(x.name)).filter(Boolean);
  el.replaceChildren(
    head("h-sources", "Sources", status ? stamp(status.generated_at) : ""),
    src.length ? h("div", { class: "src-body" }, [
      ring(ok, src.length, `${ok}`),
      h("p", { class: "src-text" }, down.length ? ["En panne : ", h("span", { class: "warn" }, down.join(", "))] : "Tous les flux répondent."),
    ]) : h("p", { class: "empty" }, "État des sources indisponible."),
  );
}

// ---------- Chargement ----------
async function main() {
  $("today").textContent = `${longDay()} · Genève`;
  const registry = (await getJSON("/modules.json")) || { modules: [] };
  const modules = (Array.isArray(registry.modules) ? registry.modules : []).filter(isObj);

  // Jeux de données déclarés par les modules actifs
  const sets = [];
  for (const m of modules.filter((m) => m.status === "active")) {
    // Manifeste intégré au registre (phase 1), sinon hub.json publié par le module (phase 2 et suivantes)
    const manifest = m.manifest || (await getJSON(m.path + "hub.json")) || {};
    for (const d of Array.isArray(manifest.datasets) ? manifest.datasets : []) {
      const path = d.path?.startsWith("/") ? d.path : m.path + str(d.path);
      sets.push({ module: m.id, id: str(d.id), label: str(d.label) || str(d.id), path, max: d.max_age_h });
    }
  }
  const loaded = await Promise.all(sets.map((d) => getJSON(d.path)));
  const data = {}; const rows = [];
  sets.forEach((d, i) => {
    const json = loaded[i];
    const at = json && str(json.generated_at);
    const f = json ? freshness(at, d.max) : { state: "down" };
    data[d.id] = json;
    rows.push({ ...d, at, state: f.state, ageH: f.ageH });
  });

  const states = {};
  for (const m of modules) {
    const own = rows.filter((r) => r.module === m.id).map((r) => r.state);
    states[m.id] = m.status === "planned" ? "planned" : own.length ? worst(own) : null;
  }
  document.dispatchEvent(new CustomEvent("hub:freshness", { detail: states }));
  customElements.whenDefined("hub-nav").then(() => setTimeout(() => document.dispatchEvent(new CustomEvent("hub:freshness", { detail: states })), 300));

  $("freshness").replaceChildren(
    ...rows.filter((r) => r.id !== "lancements").map((r) => h("li", { class: "pill", title: `${r.label} : ${FRESH_LABEL[r.state]}${r.ageH != null ? " · " + ago(r.ageH) : ""}` },
      [h("span", { class: ["dot", r.state] }), r.label, h("b", { class: "num" }, r.at ? stamp(r.at) : "—")])),
    h("li", { class: "pill", title: "Macro Lab : prévu" }, [h("span", { class: "dot planned" }), "Macro Lab", h("b", {}, "prévu")]),
  );

  tileStatus(rows);
  tileMarkets(data.marches);
  tileClock(data.lancements);
  tileBrief(data.briefing);
  tileMacro();
  tileIndices(data.marches);
  tileApps(modules, states);
  tileSources(data.sources);
  $("bento").setAttribute("aria-busy", "false");
}

main();
