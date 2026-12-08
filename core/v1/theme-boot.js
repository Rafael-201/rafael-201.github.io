// Chargé de façon synchrone dans <head> : applique le thème enregistré avant le premier affichage (évite le flash).
// Sombre par défaut ; « hub.theme » est partagé par tous les modules du domaine.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem("hub.theme") || "null");
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  } catch (e) { /* stockage indisponible : thème sombre */ }
})();
