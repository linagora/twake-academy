# Twake Academy — consignes pour les agents IA

Ce fichier est le point d'entrée des agents qui lisent `AGENTS.md` (OpenCode, Codex…). Claude Code lit `CLAUDE.md` : les règles sont les mêmes.

1. Lis en entier `CLAUDE.md` : le projet, la pile technique, les règles non négociables et la façon de travailler. Ses consignes s'appliquent telles quelles.
2. Selon la tâche, lis la skill correspondante, un simple fichier Markdown :
   - rédiger ou traduire une page : `.claude/skills/twake-academy-page/SKILL.md` ;
   - produire des captures ou une vidéo avec le studio : `.claude/skills/twake-academy-video/SKILL.md`.
3. Le guide des contributeurs est dans `src/content/docs/fr/contribuer/` : workflow, charte des vidéos et des voix, configuration de l'agent.

En bref, ce qu'un contributeur et son agent ne font jamais : publier le site (`scripts/deploy-k8s.sh`), pousser sur `main`, publier une vidéo sur YouTube, piloter un autre compte Twake que le compte de démo (`STUDIO_COMPTE=michel`), afficher ou commiter un secret, commiter `studio/out/`, inventer un chiffre, un client ou une fonctionnalité (écrire `[À COMPLÉTER]`).
