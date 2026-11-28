// studio/bin/donnees.mjs
// npm run donnees -- importer mail-boite-demo --langue fr|en   (crée le dossier et y importe les mails fictifs)
// npm run donnees -- retirer mail-boite-demo --langue fr|en    (supprime ces mails puis le dossier)
// Jeu avec boite_equipe (adresse) : les mails vont dans la boîte de réception de cette boîte d'équipe, à laquelle le compte
// doit déjà avoir accès ; le retrait n'y supprime que les mails de démo, jamais la boîte.
// Import JMAP (Email/import) : aucun mail n'est envoyé ni reçu. Le jeton reste en mémoire, jamais affiché.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parse } from 'yaml';
import { STUDIO_DIR } from '../lib/config.mjs';
import { fermerEcranSiEchec, startXvfb, stopProcess } from '../lib/display.mjs';
import { ensureSession, openBrowser } from '../lib/browser.mjs';
import { suivreJmap } from '../lib/jmap.mjs';
import { dateRelative, domaineFictif, messageDemo } from '../lib/messages-demo.mjs';

const URL_MAIL = 'https://mail-ng.linagora.com/';
const USING_BASE = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail', 'urn:ietf:params:jmap:submission'];
const { values, positionals } = parseArgs({ allowPositionals: true, options: { langue: { type: 'string', default: 'fr' } } });
const [commande, nom] = positionals;
if (!['importer', 'retirer'].includes(commande) || !nom || !['fr', 'en'].includes(values.langue)) {
	console.error('Usage : npm run donnees -- importer|retirer <nom> --langue fr|en');
	process.exit(1);
}
const locale = values.langue;
const donnees = parse(await readFile(join(STUDIO_DIR, 'donnees', `${nom}.yml`), 'utf8'));
const equipe = donnees.boite_equipe;
const dossier = equipe ? `INBOX de ${equipe}` : donnees.dossier[locale];
// Les boîtes d'équipe ne sont listées qu'avec la capacité des boîtes partagées.
const USING = equipe ? [...USING_BASE, 'urn:apache:james:params:jmap:mail:shares'] : USING_BASE;
const horsDomaine = donnees.messages.filter((m) => !domaineFictif(m.de.email));
if (horsDomaine.length) throw new Error(`Expéditeurs hors domaine réservé : ${horsDomaine.map((m) => m.de.email).join(', ')}`);

const xvfb = await startXvfb();
const { context, page } = await openBrowser({ url: URL_MAIL, mode: 'tournage', locale }).catch(fermerEcranSiEchec(xvfb));
// Garde-fou : aucun envoi de mail depuis cette commande.
await page.route((u) => /jmap/i.test(u.pathname), (route) =>
	(route.request().postData() ?? '').includes('EmailSubmission/set') ? route.abort('blockedbyclient') : route.fallback());
const session = suivreJmap(page);
const masquer = (texte) => String(texte).split('\n')[0].replaceAll(session.auth ?? '\0', '[jeton]');

async function jmap(appels) {
	const methodCalls = appels.map(([m, a], i) => [m, { accountId: session.compte, ...a }, String(i)]);
	const r = await page.request.post(session.url, { headers: { Authorization: session.auth, 'Content-Type': 'application/json' }, data: { using: USING, methodCalls } }).catch((e) => { throw new Error(`JMAP : ${masquer(e.message)}`); });
	if (!r.ok()) throw new Error(`JMAP refusé (HTTP ${r.status()})`);
	const reponses = (await r.json()).methodResponses;
	for (const [m, a] of reponses) {
		const echec = m === 'error' ? a : Object.values(a?.notCreated ?? {})[0] ?? Object.values(a?.notDestroyed ?? {})[0];
		if (echec) throw new Error(`JMAP ${m} en échec : ${JSON.stringify(echec).slice(0, 300)}`);
	}
	return reponses.map(([, a]) => a);
}

async function sessionJmap() {
	for (const chemin of ['/.well-known/jmap', '/jmap/session']) {
		const r = await page.request.get(new URL(chemin, session.url).href, { headers: { Authorization: session.auth } }).catch(() => null);
		if (r?.ok()) {
			const s = await r.json().catch(() => null);
			if (s?.uploadUrl) return s;
		}
	}
	throw new Error('Ressource de session JMAP introuvable (uploadUrl).');
}

const trouverDossier = async () => {
	const [{ list }] = await jmap([['Mailbox/get', { properties: ['name', 'parentId', 'totalEmails', 'namespace', 'role'] }]]);
	if (equipe) return list.filter((b) => b.namespace === `TeamMailbox[${equipe}]` && (b.role === 'inbox' || b.name === 'INBOX'));
	return list.filter((b) => b.name === dossier && !b.parentId);
};

try {
	await ensureSession(page, URL_MAIL);
	// Les premières requêtes JMAP partent parfois avant que suivreJmap écoute : la page est alors rechargée une fois.
	for (let essai = 0; essai < 2 && !(session.url && session.compte); essai++) {
		if (essai) await page.reload({ waitUntil: 'domcontentloaded' });
		for (let i = 0; i < 60 && !(session.url && session.compte); i++) await page.waitForTimeout(500);
	}
	if (!session.url) throw new Error('Aucune requête JMAP de l’application vue.');
	const existants = await trouverDossier();
	if (existants.length > 1) throw new Error(`Plusieurs dossiers « ${dossier} » : à vérifier à la main.`);

	if (equipe && !existants.length) throw new Error(`Boîte d'équipe ${equipe} introuvable : le compte n'y a pas accès (membre de l'espace ?).`);
	if (commande === 'importer') {
		if (existants[0]?.totalEmails) throw new Error(`Le dossier « ${dossier} » contient déjà ${existants[0].totalEmails} mails : retirer d'abord.`);
		const ressource = await sessionJmap();
		const [{ list: identites }] = await jmap([['Identity/get', {}]]);
		const moi = identites.find((i) => i.email === ressource.username) ?? identites[0];
		const destinataire = equipe ? { nom: equipe.split('@')[0], email: equipe } : { nom: moi.name || ressource.username, email: moi.email };
		let idDossier = existants[0]?.id;
		if (!idDossier) {
			const [{ created }] = await jmap([['Mailbox/set', { create: { d: { name: dossier, parentId: null } } }]]);
			idDossier = created.d.id;
		}
		const maintenant = Date.now();
		const emails = {};
		for (const [i, m] of donnees.messages.entries()) {
			const date = dateRelative(m.il_y_a, maintenant);
			// Boîte d'équipe : identifiants de message distincts de ceux du dossier de démo personnel (fils séparés).
			const brut = messageDemo(m, { locale, destinataire, date, indice: (equipe ? 101 : 1) + i });
			const urlEnvoi = ressource.uploadUrl.replace('{accountId}', encodeURIComponent(session.compte));
			const r = await page.request.post(urlEnvoi, { headers: { Authorization: session.auth, 'Content-Type': 'message/rfc822' }, data: Buffer.from(brut, 'utf8') }).catch((e) => { throw new Error(`Téléversement : ${masquer(e.message)}`); });
			if (!r.ok()) throw new Error(`Téléversement refusé (HTTP ${r.status()})`);
			const { blobId } = await r.json();
			const keywords = { ...(m.lu ? { $seen: true } : {}), ...(m.favori ? { $flagged: true } : {}) };
			emails[`m${i}`] = { blobId, mailboxIds: { [idDossier]: true }, keywords, receivedAt: date.toISOString() };
		}
		const [{ created }] = await jmap([['Email/import', { emails }]]);
		console.log(`Dossier « ${dossier} » : ${Object.keys(created).length} mails fictifs importés.`);
	} else {
		if (!existants.length) {
			console.log(`Dossier « ${dossier} » absent : rien à retirer.`);
		} else {
			const id = existants[0].id;
			const [{ ids }, { list }] = await jmap([
				['Email/query', { filter: { inMailbox: id } }],
				['Email/get', { '#ids': { resultOf: '0', name: 'Email/query', path: '/ids' }, properties: ['from', 'mailboxIds'] }],
			]);
			const etrangers = list.filter((e) => !e.from?.every((f) => domaineFictif(f.email)) || Object.keys(e.mailboxIds).length > 1);
			if (etrangers.length) throw new Error(`${etrangers.length} mails du dossier ne sont pas des mails de démo (ou sont aussi ailleurs) : retrait annulé, à vérifier à la main.`);
			if (equipe) {
				if (ids.length) await jmap([['Email/set', { destroy: ids }]]);
				console.log(`${ids.length} mails fictifs supprimés de « ${dossier} » (la boîte d'équipe reste).`);
			} else {
				await jmap([['Email/set', { destroy: ids }], ['Mailbox/set', { destroy: [id] }]]);
				console.log(`Dossier « ${dossier} » et ses ${ids.length} mails fictifs supprimés.`);
			}
		}
	}
} finally {
	await context.close();
	await stopProcess(xvfb);
}
