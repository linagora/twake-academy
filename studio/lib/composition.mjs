// HTML HyperFrames du montage : ouverture, écran filmé avec zooms vers chaque cible, titres d'étapes, voix, fin.
import { zoomFor } from './geometry.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => String(Math.round(v * 1000) / 1000);

export function buildComposition({ timeline, ecran, titre, module, adresse, locale }) {
	const t = timeline;
	const zooms = t.etapes
		.filter((e) => e.cible)
		.map((e) => {
			const z = zoomFor(e.cible, ecran);
			if (z.scale === 1) return '';
			const entree = Math.max(t.ecran.debut, e.debut);
			const sortie = Math.max(entree + 0.9, e.fin - 0.8);
			return `\ttl.to('#zoom', { x: ${z.x}, y: ${z.y}, scale: ${z.scale}, duration: 0.8, ease: 'power2.inOut' }, ${n(entree)});\n\ttl.to('#zoom', { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power2.inOut' }, ${n(sortie)});`;
		})
		.filter(Boolean);
	// Une bulle par étape numérotée : elle couvre les gestes « suite » qui la prolongent.
	const groupes = [];
	for (const e of t.etapes) {
		if (groupes.at(-1)?.numero === e.numero) groupes.at(-1).fin = e.fin;
		else groupes.push({ id: e.id, numero: e.numero, titre: e.titre, debut: e.debut, fin: e.fin });
	}
	const titres = groupes.map((g) => `\ttl.from('#titre-${g.id}', { opacity: 0, y: 24, duration: 0.4 }, ${n(g.debut)});`);
	return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<style>
	@font-face { font-family: 'Inter'; src: url(assets/inter-400.woff2); font-weight: 400; }
	@font-face { font-family: 'Inter Tight'; src: url(assets/inter-tight-600.woff2); font-weight: 600; }
	html, body { margin: 0; background: #0a204a; }
	#root { position: relative; width: ${ecran.width}px; height: ${ecran.height}px; overflow: hidden; isolation: isolate; font-family: 'Inter'; }
	.clip { position: absolute; inset: 0; }
	#zoom { position: absolute; inset: 0; transform-origin: 0 0; }
	#zoom video { width: ${ecran.width}px; height: ${ecran.height}px; display: block; }
	.carton { display: grid; place-content: center; justify-items: center; gap: 28px; background: #0a204a; color: #fff; text-align: center; }
	.carton img { height: 72px; }
	.module { display: inline-flex; align-items: center; gap: 14px; font: 600 30px 'Inter Tight'; }
	.module::before { content: ''; width: 18px; height: 18px; border-radius: 50%; background: ${esc(module.couleur)}; }
	.carton h1 { margin: 0; max-width: 1400px; font: 600 76px/1.1 'Inter Tight'; }
	.carton p { margin: 0; font-size: 34px; opacity: .85; }
	/* En bas à gauche : les notifications des applications s'affichent en bas au centre. */
	.titre { inset: auto auto 56px 56px; display: flex; }
	.titre span { padding: 14px 30px; border-radius: 999px; background: rgba(10, 32, 74, .92); color: #fff; font: 600 38px 'Inter Tight'; box-shadow: 0 12px 40px -12px rgba(0,0,0,.5); }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-width="${ecran.width}" data-height="${ecran.height}" data-duration="${n(t.total)}">
	<section id="intro" class="clip carton" data-start="0" data-duration="${n(t.intro)}" data-track-index="0">
		<img src="assets/twake-logo.png" alt="">
		<span class="module">${esc(module.nom)}</span>
		<h1>${esc(titre)}</h1>
	</section>
	<div id="ecran" class="ecran">
		<div id="zoom"><video id="rush" src="assets/rush.mp4" data-start="${n(t.ecran.debut)}" data-duration="${n(t.ecran.duree)}" data-track-index="1" muted playsinline></video></div>
	</div>
${groupes.map((g) => `\t<div id="titre-${g.id}" class="clip titre" data-start="${n(g.debut)}" data-duration="${n(g.fin - g.debut)}" data-track-index="2"><span>${g.numero}. ${esc(g.titre)}</span></div>`).join('\n')}
${t.etapes.filter((e) => e.voix).map((e) => `\t<audio id="voix-${e.id}" src="assets/${esc(e.voix.fichier)}" data-start="${n(e.voix.debut)}" data-duration="${n(e.voix.duree)}" data-track-index="3"></audio>`).join('\n')}
	<section id="fin" class="clip carton" data-start="${n(t.fin.debut)}" data-duration="${n(t.fin.duree)}" data-track-index="0">
		<img src="assets/twake-logo.png" alt="">
		<p>${esc(adresse)}</p>
	</section>
</div>
<script>
	const tl = gsap.timeline({ paused: true });
${[...zooms, ...titres].join('\n')}
	window.__timelines = window.__timelines || {};
	window.__timelines['root'] = tl;
</script>
</body>
</html>
`;
}
