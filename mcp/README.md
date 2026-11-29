# Serveur MCP de Twake Academy

Un serveur [MCP](https://modelcontextprotocol.io) qui permet à n’importe quel assistant (Claude Code, OpenCode, Claude Desktop…) de **dialoguer avec la documentation de Twake.ai** : le modèle du client converse, le serveur retrouve les passages du site et leurs liens.

- Adresse : **`https://twake-academy.twake.app/mcp`** (Streamable HTTP, sans état, sans authentification).
- Contenu : le **site public seulement**, en français et en anglais. Rien d’interne : l’index est tiré du build public, déjà filtré et vérifié par `check:leaks`, puis vérifié à son tour (voir [Test de fuite](#test-de-fuite)).
- Lecture seule ; aucune question n’est journalisée ; aucun appel à un service extérieur pendant le fonctionnement (le modèle d’embeddings est embarqué dans l’image).

## Les outils

| Outil | Paramètres | Renvoie |
| --- | --- | --- |
| `rechercher` | `question` (langage naturel, 500 caractères au plus), `langue` (`fr` ou `en`, facultatif), `module` (facultatif : `mail`, `drive`, `agenda`…), `limite` (8 par défaut, 20 au plus) | Les passages les plus pertinents : page, section, extrait, lien direct vers la section, score |
| `lire_page` | `url` d’une page du site public (ancre permise) | Le texte complet de la page, ses sections avec leurs liens, ses vidéos. Toute URL hors du site public est refusée |
| `lister_videos` | `module`, `langue` (facultatifs) | Les démos vidéo publiées : titre, lien YouTube, page du site |

Sans `langue`, `rechercher` cherche dans la langue de la question quand elle se devine, sinon dans les deux. Les réponses sont en Markdown, dans la langue de la page, chaque passage avec son lien : le modèle est invité à citer ces liens.

## Brancher le serveur

### Claude Code

```bash
claude mcp add --transport http twake-academy https://twake-academy.twake.app/mcp
```

Ajoutez `--scope user` pour l’avoir dans tous vos projets. Ensuite, posez simplement la question : « Dans Twake.ai, comment envoyer un gros fichier à un client ? ».

### OpenCode

```bash
opencode mcp add twake-academy --url https://twake-academy.twake.app/mcp
```

ou, dans `opencode.json` (`--global` ou `~/.config/opencode/opencode.json` pour tous les projets) :

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "twake-academy": {
        "type": "remote",
        "url": "https://twake-academy.twake.app/mcp"
      }
    }
  }
}
```

OpenCode 1.x n’a pas le niveau `servers` : l’entrée va directement sous `mcp`, avec `"enabled": true`.

### ChatGPT

Sur ChatGPT web : **Plugins** › **+** › **Add custom MCP server**, nom « Twake Academy », **Connection** : `https://twake-academy.twake.app/mcp`, authentification **No authentication**, **I understand and want to continue**, **Create as a plugin**, puis installer le plugin et l’appeler par **@** dans une conversation. Offres Business, Enterprise et Edu ; Pro en lecture seule (nos outils déclarent `readOnlyHint`). Voir l’[aide d’OpenAI](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt).

### Hermes Agent

Dans `~/.hermes/config.yaml` :

```yaml
mcp_servers:
  twake-academy:
    url: "https://twake-academy.twake.app/mcp"
```

puis `hermes mcp test twake-academy` et une nouvelle session. Voir la [documentation de Hermes](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp).

### Claude Desktop (et claude.ai)

Paramètres › Connecteurs › **Ajouter un connecteur personnalisé**, nom « Twake Academy », URL `https://twake-academy.twake.app/mcp`, sans authentification.

### Un autre client

Tout client MCP qui parle **Streamable HTTP** : donnez-lui l’URL `https://twake-academy.twake.app/mcp`, sans en-tête ni jeton. Le serveur sert le protocole 2025 (`initialize`, sans session) et la révision 2026-07-28. Pour un client qui ne connaît que stdio, le paquet `mcp-remote` fait le pont : `npx mcp-remote https://twake-academy.twake.app/mcp`.

## Comment ça marche

1. **Index** (`scripts/construire-index.mjs`) : lu dans `dist/public` seulement. Le texte vient des fragments Pagefind (`pagefind/fragment/*.pf_fragment`), découpé par titre de section (sommaire, sélecteur de langue et bloc vidéo retirés), une section longue en passages de 180 mots qui se chevauchent de 40. Chaque passage garde le titre de la page, la section (« Mail › Déléguer sa boîte »), l’URL avec ancre, la langue et le module. Les vidéos sont relevées dans le lecteur de chaque page (`src/components/Videos.astro`) ; une vidéo « Bientôt disponible » n’est pas listée. Les pages de test (`/_tests/`) sont exclues.
2. **Vecteurs** (`scripts/vectoriser.mjs`) : chaque passage est encodé par [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) (licence MIT, ONNX quantifié 8 bits de `Xenova/multilingual-e5-small`, révision épinglée dans `src/config.mjs`, empreintes SHA-256 vérifiées au téléchargement) avec [transformers.js](https://huggingface.co/docs/transformers.js).
3. **Recherche** (`src/moteur.mjs`) : BM25 sur les mots (accents et pluriels neutralisés) et similarité cosinus sur les vecteurs, chacun sur les passages de la langue et du module demandés, puis fusion par rangs réciproques (poids 0,5 pour les mots, 1 pour le sens), au plus deux passages par page.
4. **Serveur** (`src/serveur.mjs`) : SDK MCP TypeScript v2 (`@modelcontextprotocol/server`, `@modelcontextprotocol/node`), un serveur par requête, hôtes et origines vérifiés (protection contre le DNS rebinding), requêtes limitées à 64 Ko, `/_sante` pour les sondes.

L’image est la cible `mcp` de `deploy/Dockerfile` : elle réutilise le build public de l’image du site, construit l’index et passe son test de fuite, télécharge le modèle, lance les tests, calcule les vecteurs. `scripts/deploy-k8s.sh` la construit, la pousse et l’applique (`deploy/k8s/mcp.yaml`) à chaque mise en ligne : l’index suit le site.

## Essayer en local

Depuis la racine du dépôt (Node ≥ 22.23.4) :

```bash
npm --prefix mcp ci                 # dépendances du serveur
npm --prefix mcp run modele         # modèle (130 Mo), vérifié, dans mcp/modeles/
npm run build:public                # site public → dist/public
npm run check:mcp                   # index → dist/mcp/index.json, et son test de fuite
npm --prefix mcp run vectoriser     # vecteurs → dist/mcp/vecteurs.bin (une minute environ)
npm --prefix mcp start              # serveur sur http://127.0.0.1:8080/mcp
```

Puis, dans un autre terminal :

```bash
npm --prefix mcp run essai          # questions d'essai par le client MCP du SDK : rang, latence
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:8080/mcp --transport http --method tools/list
claude mcp add --transport http twake-academy-local http://127.0.0.1:8080/mcp
```

Variables du serveur : `PORT` (8080), `MCP_DONNEES` (dossier de l’index, `dist/mcp`), `MCP_MODELES` (`mcp/modeles`), `MCP_HOTES` (hôtes permis, séparés par des virgules ; par défaut le site public et `localhost`), `MCP_THREADS` (fils de calcul du modèle, 1).

Tests unitaires : `npm --prefix mcp test` (découpe, BM25, fusion, filtres, URL refusées, serveur de bout en bout, test de fuite).

## Test de fuite

`npm run check:mcp` (aussi dans `npm run check` et dans la construction de l’image) :

1. chaque page de l’index existe dans `dist/public`, n’est pas une page de test, et ses liens restent sur le site public ou sur YouTube ;
2. tout le texte de l’index est recopié page par page au gabarit d’un build et passé à `scripts/check-leaks.mjs` : mêmes sentinelles, mêmes URL de pages cachées, mêmes phrases des blocs `<Interne>`, mêmes noms de clients que pour le site ;
3. un témoin (la sentinelle dans la page interne de test) doit être détecté, sinon le test échoue comme inopérant.
