# Kit de démarrage — Twake Academy

Ce dossier contient tout ce qu'il faut pour que **Claude Code** développe le site de base de connaissance Twake sur un VPS : consignes, spécification, design validé, sources et contenus de départ.

## Contenu du kit

| Élément | Rôle |
|---|---|
| `CLAUDE.md` | Consignes permanentes lues automatiquement par Claude Code à chaque session |
| `PROMPT-DEMARRAGE.md` | Le premier message à coller dans Claude Code (plan en 6 phases) |
| `docs/SPEC.md` | Spécification fonctionnelle et critères d'acceptation |
| `docs/DESIGN.md` | Charte, couleurs, typographie, composants |
| `design/screenshots/` | Rendus des maquettes validées |
| `design/reference/` | HTML des maquettes (valeurs exactes) |
| `design/assets/` | Logos et captures produit |
| `docs/sources/presentation-twake-v7.{fr,en}.md` | Texte de la présentation Twake.ai V7, FR et EN, notes comprises (sans les coordonnées de la diapo 2) |
| `content-seed/` | Premières pages Markdown : 10 modules en FR, Twake Mail en EN |

## 1. Préparer le VPS

Un VPS modeste suffit : 2 vCPU, 4 Go de RAM, Ubuntu 24.04 ou Debian 12.

```bash
sudo apt update && sudo apt install -y git curl unzip tmux build-essential

# Node.js 24 LTS via nvm (Astro 7 exige Node ≥ 22.23.4)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 24
node --version
```

## 2. Installer Claude Code

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude --version
```

Au premier lancement, `claude` vous demande de vous connecter. Sur un serveur sans écran, il affiche un lien à ouvrir dans le navigateur de votre poste. Il faut un abonnement Claude payant (Pro, Max, Team ou Enterprise) ou un compte Claude Console.

## 3. Déposer le kit et lancer le développement

Depuis votre poste :

```bash
scp twake-academy-kit.zip <user>@<vps>:~
```

Sur le VPS :

```bash
unzip twake-academy-kit.zip
mv twake-academy-kit twake-academy
cd twake-academy
tmux new -s kb        # la session survit si la connexion SSH coupe
claude
```

Collez ensuite le bloc de `PROMPT-DEMARRAGE.md`. Claude Code avance phase par phase et attend votre feu vert entre chaque.

Pour retrouver la session plus tard : `tmux attach -t kb`.

## 4. Voir le site pendant le développement

Le serveur de dev écoute sur le port 4321 du VPS. Depuis votre poste :

```bash
ssh -L 4321:localhost:4321 <user>@<vps>
```

Puis ouvrez http://localhost:4321 dans votre navigateur.

## 5. En parallèle, côté YouTube

- Créer la chaîne Twake (ou utiliser l'existante) et une playlist par module.
- Activer les sous-titres FR et EN sur chaque vidéo.
- Copier l'identifiant de playlist (`list=PL…` dans l'URL) dans le champ `playlist:` de la page du module.

## Nom du projet

`twake-academy` (nom affiché : **Twake Academy**). Pour le renommer, remplacez ce nom dans `CLAUDE.md` et dites-le à Claude Code au premier message.
