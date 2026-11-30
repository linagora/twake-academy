// Session JMAP de l'application filmée (jeton Bearer, compte), relevée sur ses propres requêtes, pour des appels
// de remise en état que l'interface ne permet pas (vider le message de la réponse automatique, par exemple).
// Le jeton reste en mémoire : il n'est jamais écrit ni affiché.

export function suivreJmap(page) {
	const session = {};
	page.on('request', (request) => {
		const auth = request.headers().authorization;
		const corps = request.postData();
		if (!auth || !corps?.includes('methodCalls')) return;
		try {
			const compte = JSON.parse(corps).methodCalls.map(([, args]) => args?.accountId).find(Boolean);
			Object.assign(session, { url: request.url(), auth }, compte ? { compte } : {});
		} catch {}
	});
	return session;
}

const remplacerCompte = (v, compte) =>
	v === '$compte' ? compte : Array.isArray(v) ? v.map((x) => remplacerCompte(x, compte)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remplacerCompte(x, compte)])) : v;

export async function appelerJmap(page, session, { using, appels, controle }) {
	if (!session.url || !session.compte) throw new Error('Appel JMAP impossible : aucune requête JMAP de l’application n’a été vue.');
	const methodCalls = appels.map(([methode, args], i) => [methode, remplacerCompte(args ?? {}, session.compte), String(i)]);
	let reponse;
	try {
		reponse = await page.request.post(session.url, { headers: { Authorization: session.auth, 'Content-Type': 'application/json' }, data: { using, methodCalls } });
	} catch (error) {
		// Le journal d'appel de Playwright liste les en-têtes, dont le jeton : on ne garde que la première ligne, sans cause.
		throw new Error(`Appel JMAP impossible : ${String(error.message).split('\n')[0].replace(session.auth, '[jeton]')}`);
	}
	if (!reponse.ok()) throw new Error(`Appel JMAP refusé (HTTP ${reponse.status()}).`);
	const { methodResponses = [] } = await reponse.json();
	const echec = methodResponses.find(([nom, args]) => nom === 'error' || (args?.notUpdated && Object.keys(args.notUpdated).length));
	if (echec) throw new Error(`Appel JMAP en échec : ${JSON.stringify(echec[1]).slice(0, 200)}`);
	// controle : { "1.list.0.isEnabled": false } = methodResponses[1][1].list[0].isEnabled doit valoir false.
	for (const [chemin, attendu] of Object.entries(controle ?? {})) {
		const [indice, ...reste] = chemin.split('.');
		const lu = reste.reduce((v, cle) => v?.[cle], methodResponses[Number(indice)]?.[1]);
		if (lu !== attendu) throw new Error(`Contrôle JMAP : ${chemin} vaut ${JSON.stringify(lu)}, attendu ${JSON.stringify(attendu)}`);
	}
}

/**
 * Garde-fou du compte réel : bloque, avant le serveur, toute sauvegarde qui activerait la réponse automatique
 * sans date de début lointaine. Si la saisie de la date échouait (interface changée), aucune réponse ne part.
 */
export async function garderReponseAutomatique(page, { joursMin = 30 } = {}) {
	let violation;
	const filtre = (url) => /jmap/i.test(url.pathname);
	const intercepter = async (route) => {
		const requete = route.request();
		const corps = requete.method() === 'POST' ? requete.postData() ?? '' : '';
		if (corps.includes('VacationResponse/set')) {
			try {
				const limite = Date.now() + joursMin * 86400000;
				for (const [methode, args] of JSON.parse(corps).methodCalls ?? []) {
					if (methode !== 'VacationResponse/set') continue;
					for (const maj of Object.values(args?.update ?? {})) {
						if (maj?.isEnabled === true && !(maj.fromDate && Date.parse(maj.fromDate) > limite)) {
							violation = new Error(`Garde : réponse automatique activée sans date de début à plus de ${joursMin} jours (${maj.fromDate ?? 'aucune date'}) — sauvegarde bloquée avant le serveur.`);
							return route.abort('blockedbyclient');
						}
					}
				}
			} catch {}
		}
		return route.fallback();
	};
	await page.route(filtre, intercepter);
	return {
		verifier() {
			if (violation) throw violation;
		},
		retirer: () => page.unroute(filtre, intercepter).catch(() => {}),
	};
}

/**
 * Garde-fou de Twake Chat : bloque, avant le serveur Matrix, tout message envoyé, modifié (un message de remplacement
 * passe aussi par /send/) ou supprimé (/redact/). Les autres écritures (accusés de lecture, saisie en cours, règles de
 * notification) passent.
 */
export async function garderMessagesChat(page) {
	let violation;
	const filtre = (url) => /\/_matrix\/client\/[^/]+\/rooms\/[^/]+\/(send|redact)\//.test(url.pathname);
	const intercepter = async (route) => {
		const requete = route.request();
		if (['PUT', 'POST'].includes(requete.method())) {
			violation = new Error(`Garde : message de Twake Chat envoyé, modifié ou supprimé (${new URL(requete.url()).pathname.match(/\/(send|redact)\//)[1]}) — bloqué avant le serveur.`);
			return route.abort('blockedbyclient');
		}
		return route.fallback();
	};
	await page.route(filtre, intercepter);
	return {
		verifier() {
			if (violation) throw violation;
		},
		retirer: () => page.unroute(filtre, intercepter).catch(() => {}),
	};
}

/** Garde-fou du compte réel : bloque, avant le serveur, tout envoi de mail (EmailSubmission/set). */
export async function garderEnvoi(page) {
	let violation;
	const filtre = (url) => /jmap/i.test(url.pathname);
	const intercepter = async (route) => {
		const requete = route.request();
		if (requete.method() === 'POST' && (requete.postData() ?? '').includes('EmailSubmission/set')) {
			violation = new Error('Garde : envoi de mail (EmailSubmission/set) bloqué avant le serveur.');
			return route.abort('blockedbyclient');
		}
		return route.fallback();
	};
	await page.route(filtre, intercepter);
	return {
		verifier() {
			if (violation) throw violation;
		},
		retirer: () => page.unroute(filtre, intercepter).catch(() => {}),
	};
}
