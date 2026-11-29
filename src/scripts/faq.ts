/**
 * Gabarit FAQ (src/plugins/faq.mjs), amélioration progressive : sans ce script, la page reste
 * une liste d'accordéons natifs (<details>) avec des pastilles de thèmes.
 * - filtre instantané (question et réponse, sans casse ni accents), thèmes vides masqués ;
 * - aucune question trouvée : bouton qui ouvre la recherche du site avec les mots tapés ;
 * - …/faq/#<question> ouvre la question et la montre ; ouvrir une question met son ancre dans l'URL ;
 * - bouton « Copier le lien » de chaque question ;
 * - impression : toutes les réponses ouvertes.
 */
import { bindSearchButtons } from './search';

interface Question {
	details: HTMLDetailsElement;
	id: string;
	texte: string;
}

/** Minuscules, sans accents, apostrophes unifiées. */
export function normaliser(texte: string) {
	return texte
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[’‘`]/g, "'")
		.toLowerCase();
}

/** Vrai si chaque mot de la requête figure dans le texte (déjà normalisé). */
export function correspond(texte: string, requete: string) {
	return normaliser(requete)
		.split(/\s+/)
		.filter(Boolean)
		.every((mot) => texte.includes(mot));
}

/** Texte d'une question pour le filtre : titre et réponse, sans les libellés de l'interface. */
function texteDe(details: HTMLDetailsElement) {
	const copie = details.cloneNode(true) as HTMLElement;
	copie.querySelectorAll('[data-pagefind-ignore]').forEach((element) => element.remove());
	return normaliser(copie.textContent ?? '');
}

export function initFaq() {
	const outils = document.querySelector<HTMLElement>('[data-faq-outils]');
	if (!outils) return;
	const questions: Question[] = [...document.querySelectorAll<HTMLDetailsElement>('details[data-faq-question]')].map(
		(details) => ({ details, id: details.querySelector('summary [id]')?.id ?? '', texte: texteDe(details) })
	);
	const champ = outils.querySelector<HTMLInputElement>('[data-faq-filtre] input');
	const statut = outils.querySelector<HTMLElement>('[data-faq-statut]');
	const vide = outils.querySelector<HTMLElement>('[data-faq-vide]');
	// Boutons « Chercher dans tout le site » (sous le champ, et en bas de page) : ils reprennent les mots tapés.
	const chercher = [...document.querySelectorAll<HTMLButtonElement>('.kb-faq-vide [data-kb-search], .kb-faq-aide [data-kb-search]')];
	const annonce = outils.querySelector<HTMLElement>('[data-faq-annonce]');
	const themes = [...document.querySelectorAll<HTMLElement>('[data-faq-theme]')];
	const pastilles = new Map(
		[...outils.querySelectorAll<HTMLElement>('[data-faq-pastille]')].map((li) => [li.dataset.faqPastille, li])
	);
	// Blocs <Interne> qui contiennent des questions entières : masqués avec elles.
	const blocs = [...document.querySelectorAll<HTMLElement>('.kb-interne')].filter((bloc) =>
		bloc.querySelector('details[data-faq-question]')
	);
	// Questions ouvertes pour l'impression, refermées ensuite (leur ancre ne va pas dans l'URL).
	let impression: HTMLDetailsElement[] | undefined;

	// Ce qui ne marche qu'avec JavaScript apparaît maintenant.
	outils.querySelector<HTMLElement>('[data-faq-filtre]')?.removeAttribute('hidden');
	document.querySelectorAll<HTMLElement>('[data-faq-copier], .kb-faq-aide [data-kb-search]').forEach((bouton) => {
		bouton.hidden = false;
	});
	bindSearchButtons();

	// ---------- Filtre ----------
	let annonceDifferee: number | undefined;
	const filtrer = () => {
		const requete = champ?.value.trim() ?? '';
		let trouvees = 0;
		for (const question of questions) {
			const visible = !requete || correspond(question.texte, requete);
			question.details.hidden = !visible;
			if (visible) trouvees++;
		}
		for (const conteneur of [...blocs, ...themes]) {
			conteneur.hidden = !conteneur.querySelector('details[data-faq-question]:not([hidden])');
		}
		for (const theme of themes) {
			const pastille = pastilles.get(theme.dataset.faqTheme);
			if (pastille) pastille.hidden = theme.hidden;
		}
		if (vide) vide.hidden = !requete || trouvees > 0;
		chercher.forEach((bouton) => (bouton.dataset.query = requete));
		// Annonce différée : une seule lecture quand la frappe s'arrête.
		window.clearTimeout(annonceDifferee);
		annonceDifferee = window.setTimeout(() => {
			if (!statut) return;
			const modele = !requete ? '' : trouvees === 0 ? statut.dataset.aucun : trouvees === 1 ? statut.dataset.un : statut.dataset.plusieurs;
			// Remplacement par fonction : les mots tapés ne sont pas des motifs de remplacement ($&…).
			statut.textContent = (modele ?? '').replace('{{count}}', () => String(trouvees)).replace('{{query}}', () => requete);
		}, 400);
	};
	champ?.addEventListener('input', filtrer);
	champ?.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && champ.value) {
			event.preventDefault();
			champ.value = '';
			filtrer();
		}
	});
	// Retour sur la page (historique) : le navigateur a pu garder la saisie.
	if (champ?.value) filtrer();

	// ---------- Ancre de la question ----------
	const ouvrirDepuisAncre = () => {
		const id = ancreDe(location.hash);
		const cible = id ? document.getElementById(id) : null;
		const details = cible?.closest<HTMLDetailsElement>('details[data-faq-question]');
		if (!details) return;
		if (details.hidden && champ) {
			champ.value = '';
			filtrer();
		}
		details.open = true;
		requestAnimationFrame(() => details.scrollIntoView({ block: 'start' }));
	};
	ouvrirDepuisAncre();
	window.addEventListener('hashchange', ouvrirDepuisAncre);

	for (const { details, id } of questions) {
		details.addEventListener('toggle', () => {
			if (impression) return;
			const url = new URL(location.href);
			if (details.open) url.hash = id;
			else if (ancreDe(url.hash) === id) url.hash = '';
			else return;
			if (url.href !== location.href) history.replaceState(history.state, '', url);
		});
	}

	// ---------- Copier le lien ----------
	document.addEventListener('click', async (event) => {
		const bouton = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-faq-copier]');
		if (!bouton) return;
		const id = bouton.closest('details')?.querySelector('summary [id]')?.id;
		if (!id) return;
		const url = new URL(location.href);
		url.hash = id;
		const ok = await copier(url.href);
		bouton.focus();
		const message = ok ? bouton.dataset.copie : bouton.dataset.echec;
		const libelle = bouton.querySelector<HTMLElement>('[data-faq-copier-texte]');
		if (libelle && message) {
			libelle.dataset.initial ??= libelle.textContent ?? '';
			libelle.textContent = message;
			bouton.dataset.etat = ok ? 'copie' : 'echec';
			window.clearTimeout(Number(bouton.dataset.minuterie));
			bouton.dataset.minuterie = String(
				window.setTimeout(() => {
					libelle.textContent = libelle.dataset.initial ?? '';
					delete bouton.dataset.etat;
				}, 2500)
			);
		}
		if (annonce && message) {
			annonce.textContent = '';
			window.setTimeout(() => (annonce.textContent = message), 50);
			window.setTimeout(() => (annonce.textContent = ''), 3000);
		}
	});

	// ---------- Impression : toutes les réponses ouvertes ----------
	window.addEventListener('beforeprint', () => {
		// Plusieurs « beforeprint » avant « afterprint » (aperçu) : la liste s'allonge, sans s'écraser.
		const fermees = questions.map(({ details }) => details).filter((details) => !details.open);
		impression = [...(impression ?? []), ...fermees];
		fermees.forEach((details) => (details.open = true));
	});
	window.addEventListener('afterprint', () => {
		const fermer = impression ?? [];
		fermer.forEach((details) => (details.open = false));
		// Les événements « toggle » sont asynchrones : l'URL ne doit pas changer pour autant.
		window.setTimeout(() => (impression = undefined));
	});
}

/** Ancre d'une adresse (`#…`), décodée ; chaîne vide si absente ou mal formée. */
function ancreDe(hash: string) {
	try {
		return decodeURIComponent(hash.slice(1));
	} catch {
		return '';
	}
}

async function copier(texte: string) {
	try {
		await navigator.clipboard.writeText(texte);
		return true;
	} catch {
		// Contexte non sécurisé ou permission refusée : ancienne méthode.
		const zone = document.createElement('textarea');
		zone.value = texte;
		zone.setAttribute('readonly', '');
		zone.style.position = 'fixed';
		zone.style.opacity = '0';
		document.body.append(zone);
		zone.select();
		let ok = false;
		try {
			ok = document.execCommand('copy');
		} catch {
			ok = false;
		}
		zone.remove();
		return ok;
	}
}
