// HTML HyperFrames du montage : ouverture (marque, service, aperçu animé de la fonctionnalité), écran filmé
// avec zooms vers les gestes concrets, titres d'étapes, voix, fin.
import { zoomFor } from './geometry.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => String(Math.round(v * 1000) / 1000);

export function buildComposition({ timeline, ecran, titre, module, adresse, locale, apercu, numeros = true }) {
	const t = timeline;
	const zooms = t.etapes
		.filter((e) => e.cible && e.zoom !== false) // saisies et dates en plan fixe : pas d'allers-retours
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
		// Cible dans le bas de l'écran (au-delà de 70 % de la hauteur) : la bulle, en bas à gauche, la cacherait.
		const enBas = Boolean(e.cible && e.cible.y + e.cible.height / 2 > ecran.height * 0.7);
		if (groupes.at(-1)?.numero === e.numero) Object.assign(groupes.at(-1), { fin: e.fin, enHaut: groupes.at(-1).enHaut || enBas });
		else groupes.push({ id: e.id, numero: e.numero, titre: e.titre, debut: e.debut, fin: e.fin, enHaut: enBas, bulle: e.bulle !== false });
	}
	// Carton qui porte déjà son titre (bulle: false) : pas de bulle.
	const bulles = groupes.filter((g) => g.bulle);
	// Ouverture : la marque, puis le service en grand, l'aperçu de l'écran qui monte, enfin la fonctionnalité.
	const ouverture = [
		`\ttl.from('#intro .marque', { opacity: 0, y: -16, duration: 0.5 }, 0.1);`,
		`\ttl.from('#intro .service', { opacity: 0, x: -40, duration: 0.6, ease: 'power2.out' }, 0.3);`,
		...(apercu ? [`\ttl.from('#apercu', { opacity: 0, y: 80, scale: 0.92, duration: 0.9, ease: 'power3.out' }, 0.7);`] : []),
		`\ttl.from('#intro .fonction', { opacity: 0, y: 30, duration: 0.7, ease: 'power2.out' }, ${apercu ? 1.5 : 0.8});`,
		`\ttl.from('#fin .marque', { opacity: 0, scale: 0.94, duration: 0.6 }, ${n(t.fin.debut + 0.1)});`,
	];
	const titres = bulles.map((g) => `\ttl.from('#titre-${g.id}', { opacity: 0, y: 24, duration: 0.4 }, ${n(g.debut)});`);
	return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<style>
	@font-face { font-family: 'Inter'; src: url(assets/inter-400.woff2); font-weight: 400; }
	@font-face { font-family: 'Inter Tight'; src: url(assets/inter-tight-600.woff2); font-weight: 600; }
	@font-face { font-family: 'Inter Tight'; src: url(assets/inter-tight-700.woff2); font-weight: 700; }
	html, body { margin: 0; background: #0a204a; }
	#root { position: relative; width: ${ecran.width}px; height: ${ecran.height}px; overflow: hidden; isolation: isolate; font-family: 'Inter'; }
	.clip { position: absolute; inset: 0; }
	#zoom { position: absolute; inset: 0; transform-origin: 0 0; }
	#zoom video { width: ${ecran.width}px; height: ${ecran.height}px; display: block; }
	/* Ouverture et fin sur fond clair : le logo Twake AI est dessiné pour un fond clair, comme dans l'en-tête du site. */
	.carton { background: #f8f8f9; color: #0a204a; }
	.marque { display: flex; align-items: center; gap: 22px; }
	.marque img { height: 56px; display: block; }
	.academy { padding-left: 24px; border-left: 2px solid #d5dae3; font: 700 50px/1 'Inter Tight'; color: #0a204a; }
	#intro .marque { position: absolute; left: 112px; top: 96px; }
	/* Service à gauche de l'aperçu, fonctionnalité en grand, centrée sous l'aperçu (retours de Michel). */
	.service { position: absolute; left: 112px; top: ${apercu ? 463 : 360}px; margin: 0; font: 600 84px/1 'Inter Tight'; letter-spacing: -0.02em; }
	.fonction { position: absolute; left: 0; right: 0; top: ${apercu ? 850 : 500}px; margin: 0; padding: 0 112px; text-align: center; font: 600 76px/1.1 'Inter Tight'; color: #13306a; }
	#apercu { position: absolute; right: 112px; top: 210px; width: 1050px; border-radius: 20px; box-shadow: 0 40px 90px -30px rgba(10, 32, 74, .45), 0 0 0 1px rgba(10, 32, 74, .08); }
	#fin { display: grid; place-content: center; justify-items: center; gap: 36px; text-align: center; }
	#fin .marque img { height: 72px; }
	#fin .academy { font-size: 64px; }
	#fin p { margin: 0; font-size: 34px; color: #13306a; }
	/* En bas à gauche : les notifications des applications s'affichent en bas au centre. */
	.titre { inset: auto auto 56px 56px; display: flex; }
	.titre.en-haut { inset: 56px auto auto 56px; }
	.titre span { padding: 14px 30px; border-radius: 999px; background: rgba(10, 32, 74, .92); color: #fff; font: 600 38px 'Inter Tight'; box-shadow: 0 12px 40px -12px rgba(0,0,0,.5); }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-width="${ecran.width}" data-height="${ecran.height}" data-duration="${n(t.total)}">
	<section id="intro" class="clip carton" data-start="0" data-duration="${n(t.intro)}" data-track-index="0">
		<div class="marque"><img src="assets/twake-logo.png" alt="Twake AI"><span class="academy">Academy</span></div>
		<p class="service">${esc(module.nom)}</p>
		<h1 class="fonction">${esc(titre)}</h1>
${apercu ? `		<img id="apercu" src="assets/${esc(apercu)}" alt="">
` : ''}	</section>
	<div id="ecran" class="ecran">
		<div id="zoom"><video id="rush" src="assets/rush.mp4" data-start="${n(t.ecran.debut)}" data-duration="${n(t.ecran.duree)}" data-track-index="1" muted playsinline></video></div>
	</div>
${bulles.map((g) => `\t<div id="titre-${g.id}" class="clip titre${g.enHaut ? ' en-haut' : ''}" data-start="${n(g.debut)}" data-duration="${n(g.fin - g.debut)}" data-track-index="2"><span>${numeros ? `${g.numero}. ` : ''}${esc(g.titre)}</span></div>`).join('\n')}
${t.etapes.filter((e) => e.voix).map((e) => `\t<audio id="voix-${e.id}" src="assets/${esc(e.voix.fichier)}" data-start="${n(e.voix.debut)}" data-duration="${n(e.voix.duree)}" data-track-index="3"></audio>`).join('\n')}
	<section id="fin" class="clip carton" data-start="${n(t.fin.debut)}" data-duration="${n(t.fin.duree)}" data-track-index="0">
		<div class="marque"><img src="assets/twake-logo.png" alt="Twake AI"><span class="academy">Academy</span></div>
		<p>${esc(adresse)}</p>
	</section>
</div>
<script>
	const tl = gsap.timeline({ paused: true });
${[...ouverture, ...zooms, ...titres].join('\n')}
	window.__timelines = window.__timelines || {};
	window.__timelines['root'] = tl;
</script>
</body>
</html>
`;
}
