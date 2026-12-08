// <hub-nav current="home"> — barre de navigation commune à tous les modules.
// Usage dans un module :
//   <script type="module" src="/core/v1/hub-nav.js"></script>
//   <hub-nav current="veille"></hub-nav>
// Lit /modules.json. Styles isolés dans un Shadow DOM : aucun effet sur les styles du module.

import { h, s, getJSON, safeUrl, store, currentTheme, setTheme, FRESH_LABEL } from "./hub.js";

const ICONS = {
  home: ["M4 11.5 12 4l8 7.5V20h-5v-5H9v5H4Z"],
  news: ["M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z", "M9 9h6", "M9 13h6"],
  chart: ["M4 19h16", "M6 15l4-5 3 3 5-7"],
  slot: ["M5 5h14v14H5z"],
  moon: ["M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"],
  sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2", "M12 20v2", "M2 12h2", "M20 12h2", "M5 5l1.4 1.4", "M17.6 17.6 19 19", "M5 19l1.4-1.4", "M17.6 6.4 19 5"],
  panel: ["M4 5h16v14H4z", "M9 5v14"],
};
function icon(name, dashed) {
  return s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", "stroke-dasharray": dashed ? "3 3" : null },
    (ICONS[name] || ICONS.slot).map((d) => s("path", { d })));
}

class HubNav extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.dots = new Map();
  }

  async connectedCallback() {
    const css = new URL("./nav.css", import.meta.url).pathname;
    this.root.append(h("link", { rel: "stylesheet", href: css }));
    const registry = (await getJSON("/modules.json")) || { modules: [] };
    this.render(Array.isArray(registry.modules) ? registry.modules : []);
    document.addEventListener("hub:freshness", (e) => this.setFreshness(e.detail || {}));
    document.addEventListener("hub:theme", () => this.updateThemeButton());
  }

  render(modules) {
    const current = this.getAttribute("current") || "home";
    const nav = h("nav", { class: ["nav", store.get("hub.nav.collapsed", false) && "is-collapsed"], "aria-label": "Applications" });

    nav.append(h("a", { class: "brand", href: "/" }, [h("span", { class: "logo", "aria-hidden": "true" }, "R/"), h("span", { class: "title" }, "Centre de contrôle")]));
    nav.append(this.link({ id: "home", name: "Accueil", path: "/", icon: "home", status: "active" }, current));

    const active = modules.filter((m) => m.status !== "slot");
    const slots = modules.filter((m) => m.status === "slot");
    active.forEach((m) => nav.append(this.link(m, current)));
    if (slots.length) {
      nav.append(h("div", { class: "section" }, "À venir"));
      slots.forEach((m) => nav.append(this.link(m, current)));
    }

    nav.append(h("div", { class: "spacer" }));
    this.themeBtn = h("button", { type: "button", class: "link" });
    this.themeBtn.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));
    nav.append(this.themeBtn);
    this.updateThemeButton();

    const collapse = h("button", { type: "button", class: "link collapse" });
    const syncCollapse = () => {
      const c = nav.classList.contains("is-collapsed");
      collapse.replaceChildren(icon("panel"), h("span", { class: "label" }, c ? "Déplier le menu" : "Replier le menu"));
      collapse.setAttribute("aria-label", c ? "Déplier le menu" : "Replier le menu");
      collapse.setAttribute("aria-expanded", String(!c));
    };
    collapse.addEventListener("click", () => {
      nav.classList.toggle("is-collapsed");
      store.set("hub.nav.collapsed", nav.classList.contains("is-collapsed"));
      syncCollapse();
    });
    syncCollapse();
    nav.append(collapse);

    this.root.querySelector("nav")?.remove();
    this.root.append(nav);
  }

  link(m, current) {
    const href = safeUrl(m.path) || "#";
    const planned = m.status === "planned" || m.status === "slot";
    const a = h("a", { class: ["link", planned && "is-planned"], href, title: m.name, "aria-current": m.id === current ? "page" : null },
      [icon(m.icon, m.status === "slot"), h("span", { class: "label" }, m.name)]);
    if (m.id !== "home" && m.status !== "slot") {
      const dot = h("span", { class: ["dot", planned ? "planned" : null], title: planned ? FRESH_LABEL.planned : "" });
      this.dots.set(m.id, dot);
      a.append(dot);
    }
    return a;
  }

  setFreshness(map) {
    for (const [id, state] of Object.entries(map)) {
      const dot = this.dots.get(id);
      if (!dot || !FRESH_LABEL[state]) continue;
      dot.className = "dot " + state;
      dot.title = "Données : " + FRESH_LABEL[state];
    }
  }

  updateThemeButton() {
    if (!this.themeBtn) return;
    const dark = currentTheme() === "dark";
    this.themeBtn.replaceChildren(icon(dark ? "sun" : "moon"), h("span", { class: "label" }, dark ? "Thème clair" : "Thème sombre"));
    this.themeBtn.setAttribute("aria-label", dark ? "Passer au thème clair" : "Passer au thème sombre");
  }
}

if (!customElements.get("hub-nav")) customElements.define("hub-nav", HubNav);
