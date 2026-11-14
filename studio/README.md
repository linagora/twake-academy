# Studio Twake Academy

Chaîne de production des captures et vidéos des pages action (voir `docs/superpowers/specs/2026-11-14-guides-actions-mail-design.md`). Hors des builds du site.

## HyperFrames

- Version épinglée : 0.9.45 (CLI `hyperframes`, dépendance de développement). Télémétrie désactivée (`npx hyperframes telemetry disable`).
- Composition : `index.html` à la racine du projet, rien d'autre de requis ; `#root` porte `data-composition-id="root"` et `data-duration` ; les éléments datés ont `class="clip"` ; la chronologie GSAP est enregistrée dans `window.__timelines['root']`.
- GSAP et polices sont copiés localement dans `assets/` (aucun CDN).
- Un `<video>` daté ne doit pas être dans un élément daté (`video_nested_in_timed_element`) : le conteneur zoomé `#ecran > #zoom` n'a pas de `data-start`, seule la vidéo est datée. Le zoom GSAP sur `#zoom` (transform-origin 0 0) fonctionne au rendu.
- `hyperframes check` signale les contrastes faibles et les textes de fin trop brefs (au moins 2 s à l'écran).
- Rendu brouillon d'un essai de 9 s : environ 13 s. Prévoir de l'espace disque libre (le CLI refuse sous ~1 Go).
