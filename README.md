# Centre de contrôle

Accueil de mon environnement personnel : https://rafael-201.github.io/
Les applications vivent dans leurs propres dépôts et sont servies sous le même domaine :

| Module | Dépôt | Adresse | État |
| --- | --- | --- | --- |
| La Veille | `Veille` | `/Veille/` | en service |
| Macro Lab | `macro-lab` | `/macro-lab/` | en préparation |

## Structure

```
index.html            accueil : la scène (la pièce néon et ses gros plans)
app/scene.json        les vues, leurs zones cliquables et leurs destinations
app/scene.js|css      la scène : survol, caméra, gros plans, ouverture des sous-sites
app/scene/            images WebP et calques de lumière et d'ombre (générés)
outils/               scene_calques.py et images sources (non publiés)
modules.json          registre des modules (utilisé par la barre <hub-nav>)
core/v1/              socle commun, partagé par tous les modules
  tokens.css          couleurs, typo, thèmes sombre et clair (variables --hub-*)
  hub.css             grille Bento et éléments de base
  hub.js              utilitaires : lecture JSON, fraîcheur, formats, DOM sûr
  hub-nav.js|nav.css  barre de navigation commune <hub-nav>
  theme-boot.js       applique le thème avant l'affichage
  fonts/              Inter et JetBrains Mono, hébergées ici (licences OFL incluses)
robots.txt            interdit l'indexation de tout le domaine, La Veille comprise
.github/workflows/pages.yml   publication sur GitHub Pages à chaque push
```

## La scène d'accueil

- **La pièce** (`/`) : survol d'un objet → il s'allume ; clic → la caméra s'avance et son gros plan s'ouvre.
- **Les gros plans** (`/#panneau`, `/#bureau`, `/#banc`) : chaque zone mène à un sous-site. Une zone sans destination (`"vers": null`) affiche « bientôt ».
- **Ajouter ou déplacer une zone** : modifier sa `forme` (points en pixels de l'image) ou sa destination (`vers`) dans `app/scene.json`, puis lancer `python3 outils/scene_calques.py` pour refaire les calques.
- **Changer une image** : remplacer `outils/sources/<vue>.png` (même taille, ou mettre à jour `w` et `h`), puis relancer le script.
- **Version haute définition** : la vue large, le bureau et le banc sont servis en double résolution depuis `outils/sources/<vue>-hd.webp` (agrandissement IA fourni par Rafael, même cadrage, ramené exactement au double). Sans ce fichier, le script agrandit l'image normale (Lanczos + accentuation). Si tu changes une image, remplace aussi sa version `-hd` ou supprime-la.

`core/v1/` ne change jamais de façon incompatible : une refonte publie `core/v2/`, et chaque module migre à son rythme.

## Mise en ligne (une fois)

1. Créer le dépôt **`rafael-201.github.io`**, visibilité **Public** (GitHub Pages gratuit ne sert que les dépôts publics).
2. Y déposer tout le contenu de ce dossier, y compris le dossier caché `.github`.
3. **Settings → Pages → Source : GitHub Actions.**
4. Onglet **Actions** : attendre la coche verte de « Publication du hub ». Le site est sur https://rafael-201.github.io/.

## Fraîcheur des données

Chaque jeu de données déclare un délai maximal (`max_age_h`, 26 h pour La Veille). L'accueil affiche **à jour** jusqu'à ce délai, **en retard** jusqu'au double, **périmé** au-delà, **indisponible** si le fichier ne répond pas.

## Ajouter un module

1. Dépôt public, Pages activé via GitHub Actions.
2. Dans sa page : `<link rel="stylesheet" href="/core/v1/tokens.css">`, `<script type="module" src="/core/v1/hub-nav.js"></script>` et `<hub-nav current="ID"></hub-nav>`.
3. Publier un `hub.json` (`{"datasets": [{"id", "label", "path", "max_age_h"}]}`) à sa racine.
4. Ajouter une entrée dans `modules.json`.

## Sécurité

Le site est public : tout ce qui est publié ici est lisible par quiconque a l'adresse. Mesures en place :

- **Aucun secret dans le dépôt ni dans le site.** Pas de clé, pas de compte, pas de backend. Les futures clés d'API (Macro Lab) iront dans les *secrets* GitHub Actions, jamais dans les fichiers publiés. Le workflow refuse de publier si un motif de clé est détecté.
- **Politique de sécurité du contenu (CSP)** dans `index.html` : seuls les scripts, styles, polices et données de ce domaine sont autorisés. Aucun script tiers, aucune police Google, aucun traceur. Un script injecté ou un appel vers un autre site est bloqué.
- **Aucune donnée injectée en HTML.** Titres, résumés et noms viennent de flux externes : ils sont toujours insérés comme du texte (`hub.js` → `h()`), et les liens passent par `safeUrl()` (seuls `https`, `http` et les chemins du site passent).
- **Liens sortants** en `noopener noreferrer` ; `referrer` désactivé : les sites visités ne voient pas l'adresse du hub.
- **Pas d'indexation** : `robots.txt` à la racine du domaine (vaut aussi pour La Veille) et balise `noindex`.
- **Workflow à droits minimaux** (lecture seule du dépôt, publication Pages), sans identifiants persistants ; Dependabot met à jour les actions.
- **Préférences locales seulement** (thème, menu replié) dans le navigateur ; rien n'est envoyé nulle part.

À faire côté compte GitHub : double authentification activée, *Secret scanning* et *Push protection* actifs (Settings → Code security).

Limites assumées : GitHub Pages ne permet pas d'en-têtes HTTP personnalisés (la CSP est donc en balise `meta`, sans protection anti-iframe), et un contenu public reste public. Pour des données privées un jour (portefeuille, notes), il faudra un accès protégé, par exemple un domaine personnel derrière Cloudflare Access.
