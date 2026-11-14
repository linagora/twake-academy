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

export async function appelerJmap(page, session, { using, appels }) {
	if (!session.url || !session.compte) throw new Error('Appel JMAP impossible : aucune requête JMAP de l’application n’a été vue.');
	const methodCalls = appels.map(([methode, args], i) => [methode, remplacerCompte(args ?? {}, session.compte), String(i)]);
	const reponse = await page.request.post(session.url, { headers: { Authorization: session.auth, 'Content-Type': 'application/json' }, data: { using, methodCalls } });
	if (!reponse.ok()) throw new Error(`Appel JMAP refusé (HTTP ${reponse.status()}).`);
	const { methodResponses = [] } = await reponse.json();
	const echec = methodResponses.find(([nom, args]) => nom === 'error' || (args?.notUpdated && Object.keys(args.notUpdated).length));
	if (echec) throw new Error(`Appel JMAP en échec : ${JSON.stringify(echec[1]).slice(0, 200)}`);
}
