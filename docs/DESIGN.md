# Design — Twake Academy

Direction validée par LINAGORA à partir des maquettes. Références visuelles : `design/screenshots/` (rendus) et `design/reference/` (HTML source, styles en ligne : valeurs exactes). Les maquettes chargeaient Inter depuis Google Fonts : **dans le site, les polices sont auto-hébergées.**

## 1. Couleurs

Couleurs de marque relevées dans la présentation officielle :

| Token | Valeur | Usage |
|---|---|---|
| `--kb-navy` | `#0A204A` | Titres, héros, fonds sombres, boutons principaux |
| `--kb-navy-2` | `#13306A` | Fond du lecteur vidéo sur fond marine |
| `--kb-red` | `#CD143B` | Accent LINAGORA : surtitres, bouton Rechercher, liens actifs, bouton lecture |
| `--kb-red-dark` | `#A3112F` | Texte rouge sur fond rose (contraste) |
| `--kb-pink-50` | `#FCF3F6` | Fond des blocs internes, rubrique courante de la barre latérale |
| `--kb-pink-200` | `#F3C6D2` | Bordure des blocs internes |
| `--kb-ink` | `#2B2C30` | Texte courant |
| `--kb-slate` | `#455269` | Texte secondaire |
| `--kb-muted` | `#6B7488` | Texte tertiaire (≥ 4,5:1 sur blanc) |
| `--kb-border` | `#E5E6E9` | Bordures, séparateurs |
| `--kb-bg-soft` | `#F8F8F9` | Sections alternées, pied de page |
| `--kb-bg-chip` | `#F1F2F5` | Champs de recherche secondaires, sélecteur de langue |
| `--kb-info-bg` | `#EDF0F5` | Encadrés « Bon à savoir » |
| `--kb-on-navy-2` | `#C9D0DE` | Texte secondaire sur marine |
| `--kb-on-navy-3` | `#9AA6BF` | Texte tertiaire sur marine |
| `--kb-pink-on-navy` | `#F4A3B5` | Surtitres sur marine |

### Couleurs de module

| Module | Clé | Couleur (icône, cercle de miniature) | Teinte (fond d'icône) | Pastille sur miniature |
|---|---|---|---|---|
| Space | `space` | `#3E63DD` | `#EDF1FD` | `#CCD7FA` |
| Mail | `mail` | `#1971C2` | `#E8F3FD` | `#BFDDF7` |
| Bureautique | `office` | `#0E7C70` | `#E6F6F4` | `#BDEBE4` |
| Visio | `visio` | `#2B8A3E` | `#E8F5EC` | `#C3F0CF` |
| Drive | `drive` | `#C2255C` | `#FCEEF3` | `#F9C9DA` |
| Agenda | `agenda` | `#D9480F` | `#FFF4E5` | `#FFD8C2` |
| Chat | `chat` | `#6741D9` | `#F1EDFD` | `#D9CFFB` |
| IA | `ia` | `#CD143B` | `#FCF3F6` | `#F8C6D1` |
| Grist | `grist` | `#0B7285` | `#E6F4F7` | — |
| BigBlueButton | `bigbluebutton` | `#9C36B5` | `#F8F0FC` | `#EEBEFA` |
| Twake Notes | `notes` | `#B35C00` | `#FFF9DB` | `#FFEC99` |
| Softphone | `softphone` | `#455269` | `#F1F3F5` | — |

Centraliser dans un seul fichier de données (`src/data/modules.ts`) : clé, nom FR/EN, couleurs, icône.

## 2. Typographie

- Titres : **Inter Tight** 600, interlettrage négatif (−0,02 à −0,025 em).
- Texte : **Inter** 400/500/600.
- Échelle (desktop) : H1 accueil 64 px / H1 page 48 px / H2 section 40 px / H2 contenu 28 px / H3 17–18 px / corps 16 px (lh 1,6–1,7) / petit 13–14 px.
- Échelle (mobile) : H1 34–36 px, H2 24–26 px, corps 16 px.
- Surtitres : 13 px, 600, majuscules, interlettrage 0,08 em, rouge (`--kb-red`) ou rose sur marine.

## 3. Formes et espacements

- Rayons : cartes 16 px ; grands blocs (héros vidéo, sections internes) 20–24 px ; puces et boutons pilule 999 px ; champs 12–16 px.
- Bordure standard : 1 px `--kb-border`. Pas d'ombres, sauf la capture du héros (`0 30px 60px -20px rgba(10,32,74,.35)`) et le bouton lecture.
- Largeur de contenu : 1280 px (accueil), 1376 px (pages à trois colonnes : menu 240–260 px, contenu, table des matières 200–220 px).
- Espacement vertical des sections : 72–112 px desktop, 36–44 px mobile.
- Icônes : style trait (type Lucide), 2 px, tailles 18–24 px. Utiliser `@lucide/astro` ou des SVG locaux. Pas d'emoji.

## 4. Composants

| Composant | Description | Référence |
|---|---|---|
| En-tête public | Logo Twake AI + « Academy » séparé par un filet, navigation, sélecteur FR/EN (pilule grise, langue active sur blanc), bouton marine « Espace collaborateurs » avec cadenas | `Main.html` |
| En-tête de page | Variante avec champ de recherche gris (Ctrl K) au centre | `Module.html` |
| Héros d'accueil | Fond marine, 2 cercles en filet blanc 8 % en haut à droite, surtitre avec point rouge, recherche blanche avec bouton rouge, puces de suggestions translucides ; sur mobile, pas de mosaïque des modules et suggestions toutes visibles sur plusieurs lignes | `Main.html` |
| Carte de module | Icône dans un carré arrondi teinté, nom en Inter Tight, description 14 px | `Main.html` |
| Miniature vidéo | Fond marine, grand cercle couleur du module (opacité 0,55–0,6) qui déborde en bas à droite, pastille du module, titre blanc en gros, bouton lecture blanc rond (triangle rouge ou marine). Avec une image `miniature` (pages action) : l'image seule, bouton lecture centré | `Videos.html` |
| Bloc vidéo de module | Section marine arrondie : lecteur + playlist numérotée, élément courant surligné, choix des sous-titres FR/EN, lien vers YouTube | `Module.html` |
| Bloc interne | Fond `--kb-pink-50`, bordure `--kb-pink-200`, rayon 20 px, pastille « Interne · non publié » avec cadenas en `--kb-red-dark` | `Interne.html` |
| Bandeau interne | Barre marine fine en haut de page, icône bouclier rose | `Interne.html` |
| Barre latérale | Rubriques repliables sur fond gris (`--kb-bg-chip`, marine gras, chevron, 44 px), seule la rubrique courante est ouverte (fond rose, texte rouge) ; rubrique d'une seule page = lien direct ; page courante en rouge gras ; sous-pages indentées avec filet gauche, repliées hors du module courant ; le menu garde sa position d'une page à l'autre ou centre la page courante | `Module.html` (adapté, voir DECISIONS) |
| Table des matières | Liens avec filet gauche 2 px, actif en rouge | `Module.html` |
| Encadré info | Fond `--kb-info-bg`, icône info marine | `Module.html` |
| Citation | `>` en Markdown : fond `--kb-bg-chip`, rayon 16 px, texte marine 17 px, dernier paragraphe « — Nom, fonction (source) » en 14 px ardoise ; pas de bordure gauche colorée | — |
| Capture agrandissable | Toute image du contenu est un bouton (curseur loupe) qui l'ouvre en grand dans une fenêtre sur fond marine à 80 %, bouton de fermeture rond marine | — |
| Cartes de parcours | Deux blanches + une marine (DSI) | `Main.html` |
| Menu mobile | Plein écran, sélecteur de langue en deux boutons, liens 20 px en Inter Tight, rubriques de la barre latérale en cibles de 48 px (remplacent les puces de modules), défilement jusqu'à la page courante à l'ouverture, bouton marine en bas | `Mobile-Menu.html` (adapté, voir DECISIONS) |

Éviter : dégradés décoratifs, cartes à bordure gauche colorée, emoji, ombres partout.

## 5. Gabarits de pages

- **Accueil** : `screenshots/Main.png` (FR), `Main-EN.png` (EN), `Mobile-Accueil.png`.
- **Page de module** : `Module.png`, `Mobile-Mail.png`.
- **Version interne** : `Interne.png`.
- **Vidéothèque** : `reference/Videos.html` (pas de capture : la page est interactive ; lire les données et la logique de filtre dans le script en bas du fichier).
- **Menu mobile** : `reference/Mobile-Menu.html`.

## 6. Accessibilité

- Contraste texte ≥ 4,5:1 (les valeurs ci-dessus le respectent ; vérifier toute nouvelle couleur).
- Cibles ≥ 44 px, focus visible (anneau 2 px `--kb-red` décalé de 2 px).
- `lang` correct sur `<html>` et sur les liens vers l'autre langue.
- Préférence « mouvement réduit » respectée.
