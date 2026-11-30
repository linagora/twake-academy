// Scénario d'une action : lecture YAML, validation (toutes les erreurs d'un coup), localisation.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { LANGUES, rect, texte, validerCible } from './cible.mjs';
import { adapterAuCompte } from './compte.mjs';
import { COMPTE, SCENARIOS_DIR } from './config.mjs';

export { LANGUES };
// montrer : le curseur va sur la cible, sans cliquer, et le film zoome dessus (visite guidée d'un écran) ; survoler fait
// de même (même mot que dans les aperçus). aller : la page ouvre une adresse (par défaut celle du scénario, rechargée).
// choisir : le curseur va sur une liste déroulante native (<select>) et y choisit l'option de ce libellé, sans ouvrir la
// liste (elle s'afficherait hors de la page).
// deposer : clic sur un bouton ou une zone d'envoi de fichier ; la fenêtre de choix du système reçoit `fichier` (chemin
// depuis studio/, un par langue possible) sans s'afficher.
// glisser : la cible est prise en son centre et lâchée au centre de `vers` (un créneau, une colonne) ; `hauteur`, une
// autre cible, donne la hauteur du point d'arrivée (colonne d'un jour × ligne d'une heure, dans la grille d'un agenda).
const ACTIONS = ['cliquer', 'montrer', 'survoler', 'saisir', 'vider', 'cocher', 'choisir', 'deposer', 'glisser', 'touche', 'attendre', 'verifier', 'jmap', 'aller'];
// Gestes d'un contrôle de l'état du compte (changements[].controle) : il ne fait que regarder, il ne modifie rien.
const ACTIONS_CONTROLE = ['cliquer', 'montrer', 'survoler', 'touche', 'attendre', 'verifier', 'jmap', 'aller'];
const JMAP_LECTURE = /\/(get|query|changes|queryChanges)$/;
// Touches qu'un clic peut tenir enfoncées (noms de Playwright).
const MODIFICATEURS = ['Control', 'Shift', 'Alt', 'Meta', 'ControlOrMeta'];
const ID = /^[a-z0-9-]+$/;
const FICHIER = /^\d{2}-[a-z0-9-]+\.png$/;

export class ScenarioError extends Error {
	constructor(erreurs) {
		super(`Scénario invalide :\n  - ${erreurs.join('\n  - ')}`);
		this.erreurs = erreurs;
	}
}

const cible = (value, chemin, erreurs) => validerCible(value, chemin, erreurs);
const adresse = (u) => typeof u === 'string' && /^(https|file):\/\//.test(u);

function etape(e, chemin, erreurs, filmee, anime) {
	if (!e || typeof e !== 'object') return erreurs.push(`${chemin} : étape attendue`);
	if (filmee) {
		if (typeof e.id !== 'string' || !ID.test(e.id)) erreurs.push(`${chemin}.id : identifiant [a-z0-9-] attendu`);
		texte(e.titre, `${chemin}.titre`, erreurs);
		if (e.voix !== undefined) texte(e.voix, `${chemin}.voix`, erreurs);
		if (e.diction !== undefined) texte(e.diction, `${chemin}.diction`, erreurs);
		// duree : une par langue ({ fr, en }) quand l'étape sert de plan à une voix dont le rythme diffère d'une langue à
		// l'autre (vidéo qui assemble des films : chaque plan dure le temps des mots qu'il illustre).
		if (e.duree !== undefined) parLangue(e.duree, `${chemin}.duree`, (v, c) => (Number.isFinite(v) && v > 0) || erreurs.push(`${c} : nombre de secondes positif attendu`));
		if (e.suite !== undefined && typeof e.suite !== 'boolean') erreurs.push(`${chemin}.suite : true ou false attendu`);
		if (e.zoom !== undefined && typeof e.zoom !== 'boolean') erreurs.push(`${chemin}.zoom : true ou false attendu`);
		if (e.capture !== undefined) {
			if (!FICHIER.test(e.capture?.fichier ?? '')) erreurs.push(`${chemin}.capture.fichier : nom « 01-mot-cle.png » attendu`);
			if (e.capture?.zone !== undefined) rect(e.capture.zone, `${chemin}.capture.zone`, erreurs);
			// englobe : cadre autour de plusieurs éléments (ex. du champ Sujet au bouton de sauvegarde).
			if (e.capture?.englobe !== undefined) {
				if (!Array.isArray(e.capture.englobe) || !e.capture.englobe.length) erreurs.push(`${chemin}.capture.englobe : liste de cibles attendue`);
				else e.capture.englobe.forEach((c, i) => cible(c, `${chemin}.capture.englobe[${i}]`, erreurs));
			}
			// encadre : élément entouré de rouge sur la capture, quand ce n'est pas la cible du geste (qui guide le zoom du film).
			if (e.capture?.encadre !== undefined) cible(e.capture.encadre, `${chemin}.capture.encadre`, erreurs);
			if (e.capture?.zone === undefined && !e.cible) erreurs.push(`${chemin}.capture : zone ou cible attendue`);
		}
	}
	// Animation ou enregistrement : l'étape cale une scène ou un passage de l'enregistrement sur sa voix, sans geste.
	if (anime) {
		if (e.action !== undefined) erreurs.push(`${chemin}.action : pas de geste dans une animation ni dans un enregistrement`);
		// bulle : false, pas de titre d'étape à l'écran (carton qui porte déjà son titre).
		if (e.bulle !== undefined && typeof e.bulle !== 'boolean') erreurs.push(`${chemin}.bulle : true ou false attendu`);
		return;
	}
	if (!ACTIONS.includes(e.action)) return erreurs.push(`${chemin}.action : ${ACTIONS.join(', ')} attendu`);
	// langues : geste (ou étape) joué dans ces langues seulement ; ailleurs, localiser le retire.
	if (e.langues !== undefined && !(Array.isArray(e.langues) && e.langues.length && e.langues.every((l) => LANGUES.includes(l)))) erreurs.push(`${chemin}.langues : liste parmi ${LANGUES.join(', ')} attendue`);
	// si : geste joué seulement si cette cible est visible (remise en état qui dépend de l'écran où la prise s'est arrêtée).
	if (e.si !== undefined) cible(e.si, `${chemin}.si`, erreurs);
	// delai : attente maximale de la cible, en secondes (une génération par l'IA dépasse l'attente ordinaire).
	if (e.delai !== undefined && !(Number.isFinite(e.delai) && e.delai > 0)) erreurs.push(`${chemin}.delai : nombre de secondes positif attendu`);
	if (e.action === 'attendre') {
		if (e.cible) cible(e.cible, `${chemin}.cible`, erreurs);
		else if (!(Number.isFinite(e.secondes) && e.secondes > 0)) erreurs.push(`${chemin} : secondes ou cible attendue`);
		return;
	}
	if (e.action === 'jmap') {
		if (!Array.isArray(e.using) || !e.using.length || !e.using.every((u) => typeof u === 'string')) erreurs.push(`${chemin}.using : liste de capacités JMAP attendue`);
		if (!Array.isArray(e.appels) || !e.appels.length || !e.appels.every((a) => Array.isArray(a) && typeof a[0] === 'string')) erreurs.push(`${chemin}.appels : liste de [méthode, arguments] attendue`);
		return;
	}
	if (e.action === 'touche') {
		if (typeof e.touche !== 'string' || !e.touche) erreurs.push(`${chemin}.touche : touche attendue (ex. Enter)`);
		return;
	}
	if (e.action === 'aller') {
		if (e.url !== undefined) parLangue(e.url, `${chemin}.url`, (v, c) => adresse(v) || erreurs.push(`${c} : adresse https attendue (ou { fr, en } ; sans url, celle du scénario)`));
		return;
	}
	// saisir sans cible : la frappe arrive là où est déjà le curseur, sans clic (un clic refermerait le menu que la frappe
	// précédente a ouvert, comme le menu « / » des blocs de Docs).
	if (!(e.action === 'saisir' && e.cible === undefined)) cible(e.cible, `${chemin}.cible`, erreurs);
	// double : double clic (un dossier du Drive s'ouvre au double clic, un clic simple le sélectionne).
	if (e.double !== undefined && (e.action !== 'cliquer' || typeof e.double !== 'boolean')) erreurs.push(`${chemin}.double : true ou false attendu, avec cliquer seulement`);
	// modificateurs : touches tenues pendant le clic (Ctrl+clic, qui ajoute un fichier du Drive à la sélection).
	if (e.modificateurs !== undefined && !(e.action === 'cliquer' && Array.isArray(e.modificateurs) && e.modificateurs.length && e.modificateurs.every((m) => MODIFICATEURS.includes(m))))
		erreurs.push(`${chemin}.modificateurs : liste parmi ${MODIFICATEURS.join(', ')}, seulement pour cliquer`);
	if (e.action === 'saisir') texte(e.texte, `${chemin}.texte`, erreurs);
	// coller : texte saisi d'un coup (adresse dans un champ de destinataire : pas de suggestion lettre après lettre).
	if (e.coller !== undefined && (e.action !== 'saisir' || typeof e.coller !== 'boolean')) erreurs.push(`${chemin}.coller : true ou false, seulement pour saisir`);
	// ajouter : le texte saisi s'insère au curseur, sans remplacer le contenu du champ (réponse au-dessus du message cité).
	if (e.ajouter !== undefined && (e.action !== 'saisir' || typeof e.ajouter !== 'boolean')) erreurs.push(`${chemin}.ajouter : true ou false, seulement pour saisir`);
	// fichiers : le clic ouvre un sélecteur de fichiers, servi avec ces fichiers (chemins depuis studio/, sans « .. »).
	if (e.fichiers !== undefined && !(e.action === 'cliquer' && Array.isArray(e.fichiers) && e.fichiers.length && e.fichiers.every((f) => typeof f === 'string' && f && !f.startsWith('/') && !f.split('/').includes('..'))))
		erreurs.push(`${chemin}.fichiers : liste de chemins depuis studio/ (sans « .. »), seulement pour cliquer`);
	if (e.action === 'verifier' && e.coche !== undefined && typeof e.coche !== 'boolean') erreurs.push(`${chemin}.coche : true ou false attendu`);
	// absent : la cible ne doit pas être visible (ex. aucune fenêtre de rédaction restée ouverte d'un tournage précédent).
	if (e.action === 'verifier' && e.absent !== undefined && typeof e.absent !== 'boolean') erreurs.push(`${chemin}.absent : true ou false attendu`);
	if (e.action === 'cocher' && typeof e.coche !== 'boolean') erreurs.push(`${chemin}.coche : true ou false attendu`);
	if (e.action === 'choisir') texte(e.option, `${chemin}.option`, erreurs);
	if (e.action === 'deposer') parLangue(e.fichier, `${chemin}.fichier`, (v, c) => (typeof v === 'string' && v.trim() && !v.startsWith('/')) || erreurs.push(`${c} : chemin de fichier depuis studio/ attendu`));
	if (e.action === 'glisser') {
		if (e.vers === undefined) erreurs.push(`${chemin}.vers : cible d'arrivée attendue`);
		else validerCible(e.vers, `${chemin}.vers`, erreurs);
		if (e.hauteur !== undefined) validerCible(e.hauteur, `${chemin}.hauteur`, erreurs);
	} else if (e.vers !== undefined || e.hauteur !== undefined) erreurs.push(`${chemin} : vers et hauteur seulement avec glisser`);
}

function liste(value, chemin, erreurs, filmee, obligatoire, anime) {
	if (value === undefined && !obligatoire) return [];
	if (!Array.isArray(value)) {
		erreurs.push(`${chemin} : liste attendue${obligatoire ? ' (obligatoire, même vide)' : ''}`);
		return [];
	}
	value.forEach((e, i) => etape(e, `${chemin}[${i}]`, erreurs, filmee, anime));
	return value;
}

// Valeur unique ou une par langue ({ fr, en }) : chaque variante passe la vérification.
function parLangue(value, chemin, verifier) {
	if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length && Object.keys(value).every((k) => LANGUES.includes(k))) {
		for (const l of LANGUES) verifier(value[l], `${chemin}.${l}`);
	} else verifier(value, chemin);
}

const secondes = (v) => Number.isFinite(v) && v >= 0;

// plans : à la place de la scène, l'étape montre des étapes d'autres films déjà tournés (leur rush, dans la langue de la
// vidéo), bout à bout, accélérées ou prolongées pour durer le temps de la voix ; chaque plan garde le zoom de son film.
function plans(s, erreurs) {
	(Array.isArray(s.etapes) ? s.etapes : []).forEach((e, i) => {
		if (e?.plans === undefined) return;
		const c = `etapes[${i}].plans`;
		if (!Array.isArray(e.plans) || !e.plans.length) return erreurs.push(`${c} : liste de { film, etape } attendue`);
		e.plans.forEach((p, j) => {
			if (!(typeof p?.film === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(p.film))) erreurs.push(`${c}[${j}].film : « module/action » attendu`);
			if (!(typeof p?.etape === 'string' && ID.test(p.etape))) erreurs.push(`${c}[${j}].etape : identifiant d'étape attendu`);
		});
	});
}

// fichier : nom de l'enregistrement dans out/<id>/<langue>/ (jamais commité) ; cadre : zone gardée [x, y, largeur, hauteur] ;
// masques : rectangles peints en blanc (ou couleur), de la seconde de à la seconde a de l'enregistrement, ou tout du long.
// Chaque étape montre un passage (source : [début, fin], accéléré ou prolongé selon sa voix) ou une image (fige : seconde) ;
// efface : le texte gris clair (raisonnement de l'agent) disparaît ; cible : { rect } de l'enregistrement, où le film zoome.
function enregistrement(s, erreurs) {
	const r = s.enregistrement;
	if (!r || typeof r !== 'object') return erreurs.push('enregistrement : { fichier, cadre, masques } attendu');
	parLangue(r.fichier, 'enregistrement.fichier', (v, c) => {
		if (!(typeof v === 'string' && /^[\w.-]+\.(mov|mp4|mkv|webm)$/.test(v))) erreurs.push(`${c} : nom de fichier vidéo attendu (sans dossier)`);
	});
	parLangue(r.cadre, 'enregistrement.cadre', (v, c) => rect(v, c, erreurs));
	parLangue(r.masques ?? [], 'enregistrement.masques', (v, c) => {
		if (!Array.isArray(v)) return erreurs.push(`${c} : liste attendue`);
		v.forEach((m, i) => {
			rect(m?.rect, `${c}[${i}].rect`, erreurs);
			for (const k of ['de', 'a']) if (m?.[k] !== undefined && !secondes(m[k])) erreurs.push(`${c}[${i}].${k} : seconde attendue`);
			if (m?.couleur !== undefined && !/^(white|0x[0-9a-f]{6})$/i.test(m.couleur)) erreurs.push(`${c}[${i}].couleur : white ou 0xRRGGBB attendu`);
		});
	});
	(Array.isArray(s.etapes) ? s.etapes : []).forEach((e, i) => {
		const c = `etapes[${i}]`;
		if ((e?.source === undefined) === (e?.fige === undefined)) return erreurs.push(`${c} : source [début, fin] ou fige (une seconde) attendu`);
		if (e.source !== undefined) parLangue(e.source, `${c}.source`, (v, cs) => {
			if (!(Array.isArray(v) && v.length === 2 && v.every(secondes) && v[1] > v[0])) erreurs.push(`${cs} : [début, fin] en secondes attendu`);
		});
		if (e.fige !== undefined) parLangue(e.fige, `${c}.fige`, (v, cs) => secondes(v) || erreurs.push(`${cs} : seconde attendue`));
		if (e.efface !== undefined) parLangue(e.efface, `${c}.efface`, (v, cs) => typeof v === 'boolean' || erreurs.push(`${cs} : true ou false attendu`));
		if (e.cible !== undefined) parLangue(e.cible, `${c}.cible`, (v, cs) => rect(v?.rect, `${cs}.rect`, erreurs));
	});
}

// changements : ce que la prise crée ou change dans le compte (un assistant, un contact, un réglage). Pour chacun :
// nom (dit ce qui n'a pas été remis), defaire (gestes joués après la remise en état, si la prise a commencé) et controle
// (gestes en lecture seule qui vérifient que le compte est revenu à son état de départ ; joué avant la prise, après la
// remise en état et par --verifier-seulement).
function valChangements(value, erreurs) {
	if (value === undefined) return [];
	if (!Array.isArray(value) || !value.length) {
		erreurs.push('changements : liste de { nom, defaire, controle } attendue');
		return [];
	}
	value.forEach((c, i) => {
		const chemin = `changements[${i}]`;
		if (!c || typeof c !== 'object') return erreurs.push(`${chemin} : { nom, defaire, controle } attendu`);
		texte(c.nom, `${chemin}.nom`, erreurs);
		const defaire = liste(c.defaire, `${chemin}.defaire`, erreurs, false, false);
		defaire.forEach((e, j) => {
			if (e?.facultatif !== undefined && typeof e.facultatif !== 'boolean') erreurs.push(`${chemin}.defaire[${j}].facultatif : true ou false attendu`);
		});
		const controle = liste(c.controle, `${chemin}.controle`, erreurs, false, true);
		if (Array.isArray(c.controle) && !c.controle.length) erreurs.push(`${chemin}.controle : au moins un geste`);
		controle.forEach((e, j) => {
			const ce = `${chemin}.controle[${j}]`;
			if (e?.action && !ACTIONS_CONTROLE.includes(e.action)) erreurs.push(`${ce}.action : un contrôle ne modifie rien (${ACTIONS_CONTROLE.join(', ')})`);
			if (e?.fichiers !== undefined) erreurs.push(`${ce}.fichiers : un contrôle ne modifie rien (aucun envoi de fichier)`);
			if (e?.action === 'jmap' && Array.isArray(e.appels) && !e.appels.every((a) => JMAP_LECTURE.test(a?.[0] ?? ''))) erreurs.push(`${ce}.appels : lecture seulement (…/get, …/query, …/changes)`);
			if (e?.controle !== undefined && (typeof e.controle !== 'object' || Array.isArray(e.controle) || e.controle === null)) erreurs.push(`${ce}.controle : { chemin: valeur } attendu`);
		});
	});
	return value.map((c) => ({ ...c, defaire: c?.defaire ?? [] }));
}

export function parseScenario(source) {
	const s = parse(source) ?? {};
	const erreurs = [];
	if (typeof s.id !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(s.id)) erreurs.push('id : « module/action » attendu');
	// url : une adresse, ou une par langue ({ fr, en }) quand les données de démo diffèrent (dossier « Démo Academy » / « Academy demo »).
	// animation : vidéo sans tournage, scène HyperFrames de studio/animations/<module>/<action>/ calée sur les voix.
	// enregistrement : vidéo tirée d'un enregistrement d'écran fait hors du studio (fichier dans out/<id>/<langue>/).
	const anime = s.animation !== undefined;
	const enregistre = s.enregistrement !== undefined;
	const sansTournage = anime || enregistre;
	if (anime && !(typeof s.animation === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(s.animation))) erreurs.push('animation : « module/action » attendu');
	if (anime && enregistre) erreurs.push('animation ou enregistrement, pas les deux');
	const sorte = anime ? 'animation' : 'enregistrement';
	if (sansTournage && ['url', 'preparation', 'remise_en_etat', 'changements'].some((k) => s[k] !== undefined)) erreurs.push(`${sorte} : ni url, ni preparation, ni remise_en_etat, ni changements (rien n'est filmé)`);
	if (enregistre) enregistrement(s, erreurs);
	if (anime) plans(s, erreurs);
	else if (Array.isArray(s.etapes) && s.etapes.some((e) => e?.plans !== undefined)) erreurs.push('plans : seulement dans une animation');
	// service : nom affiché en grand dans l'ouverture à la place du module (vidéo qui présente toute la suite) ;
	// numeros : false, titres d'étapes sans numéro (chapitres plutôt que gestes).
	if (s.service !== undefined) texte(s.service, 'service', erreurs);
	if (s.numeros !== undefined && typeof s.numeros !== 'boolean') erreurs.push('numeros : true ou false attendu');
	const adresses = s.url && typeof s.url === 'object' ? LANGUES.map((l) => s.url[l]) : [s.url];
	if (!sansTournage && !adresses.every(adresse)) erreurs.push('url : adresse https attendue (ou { fr, en })');
	texte(s.titre, 'titre', erreurs);
	// resume : première phrase de la description YouTube, à la place de la phrase type (démonstration, par exemple).
	if (s.resume !== undefined) texte(s.resume, 'resume', erreurs);
	for (const l of LANGUES) if (typeof s.page?.[l] !== 'string' || !s.page[l].startsWith(`/${l}/`)) erreurs.push(`page.${l} : chemin « /${l}/… » attendu`);
	// { css } : masque recalculé dans la page à chaque image (contenu qui apparaît d'un coup, comme la liste des identités).
	// sauf : la zone des éléments désignés (une fenêtre posée par-dessus) est découpée du flou.
	// Un masque css avec dans ou index est mesuré par le studio, comme un masque par rôle (toutes les 200 ms).
	(s.masques ?? []).forEach((m, i) => {
		cible(m, `masques[${i}]`, erreurs);
		if (m?.sauf === undefined) return;
		if (!(m.css !== undefined && m.dans === undefined && m.index === undefined)) erreurs.push(`masques[${i}].sauf : seulement pour un masque { css } sans dans ni index`);
		texte(m.sauf, `masques[${i}].sauf`, erreurs);
	});
	// retirer : sélecteurs CSS des éléments réels retirés de l'affichage pendant tout le tournage (autres dossiers, salons…).
	if (s.retirer !== undefined && !(Array.isArray(s.retirer) && s.retirer.every((r, i) => (texte(r, `retirer[${i}]`, erreurs), true)))) erreurs.push('retirer : liste de sélecteurs CSS attendue (chacun texte ou { fr, en })');
	const preparation = liste(s.preparation, 'preparation', erreurs, false, false);
	const etapes = liste(s.etapes, 'etapes', erreurs, true, true, sansTournage);
	if (Array.isArray(s.etapes) && !s.etapes.length) erreurs.push('etapes : au moins une étape');
	// suite : geste rattaché à l'étape précédente (même numéro, même titre à l'écran), comme une étape de la page.
	if (etapes[0]?.suite) erreurs.push('etapes[0].suite : la première étape ne peut pas prolonger une étape précédente');
	const ids = etapes.map((e) => e?.id);
	for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) erreurs.push(`etapes : identifiant « ${id} » en double`);
	// apercu : étape à la fin de laquelle l'image de l'écran sert d'aperçu animé dans l'ouverture de la vidéo.
	// langue_compte : où régler la langue du compte quand l'application ne suit pas celle du navigateur.
	if (s.garde_reponse_automatique !== undefined && typeof s.garde_reponse_automatique !== 'boolean') erreurs.push('garde_reponse_automatique : true ou false attendu');
	// garde_envoi : tout envoi de mail (EmailSubmission/set) est bloqué avant le serveur.
	if (s.garde_envoi !== undefined && typeof s.garde_envoi !== 'boolean') erreurs.push('garde_envoi : true ou false attendu');
	// garde_chat : tout message de Twake Chat envoyé, modifié ou supprimé (Matrix /send/, /redact/) est bloqué avant le serveur.
	if (s.garde_chat !== undefined && typeof s.garde_chat !== 'boolean') erreurs.push('garde_chat : true ou false attendu');
	if (s.langue_compte !== undefined) {
		if (!/^https:\/\//.test(s.langue_compte?.url ?? '')) erreurs.push('langue_compte.url : adresse https attendue');
		if (!LANGUES.every((l) => typeof s.langue_compte?.libelles?.[l] === 'string')) erreurs.push(`langue_compte.libelles : libellé attendu pour ${LANGUES.join(' et ')}`);
	}
	// camera_factice : vidéo MJPEG ou Y4M (chemin depuis studio/) jouée par Chromium à la place d'une webcam.
	if (s.camera_factice !== undefined && !(typeof s.camera_factice === 'string' && /\.(mjpeg|y4m)$/.test(s.camera_factice))) erreurs.push('camera_factice : fichier .mjpeg ou .y4m attendu');
	// micro_factice : son WAV (chemin depuis studio/, un par langue possible) lu en boucle par Chromium à la place d'un micro,
	// pour une transcription de démonstration (Visio).
	if (s.micro_factice !== undefined) parLangue(s.micro_factice, 'micro_factice', (v, c) => (typeof v === 'string' && /\.wav$/.test(v)) || erreurs.push(`${c} : fichier .wav attendu`));
	// Un par langue ({ fr, en }) quand les prises diffèrent (démonstration enregistrée deux fois).
	if (s.apercu !== undefined) parLangue(s.apercu, 'apercu', (v, c) => ids.includes(v) || erreurs.push(`${c} : identifiant d'étape attendu (« ${v} » inconnu)`));
	const remise = liste(s.remise_en_etat, 'remise_en_etat', erreurs, false, !sansTournage);
	const changements = valChangements(s.changements, erreurs);
	// langue_temoins : libellés témoins de la langue, en plus de ceux de l'application (lib/langue.mjs), pour un écran
	// qui n'en montre aucun ; chacun { fr: cible, en: cible } (un côté peut manquer).
	if (s.langue_temoins !== undefined) {
		if (!Array.isArray(s.langue_temoins) || !s.langue_temoins.length) erreurs.push('langue_temoins : liste de { fr: cible, en: cible } attendue');
		else s.langue_temoins.forEach((t, i) => {
			const cotes = LANGUES.filter((l) => t?.[l] !== undefined);
			if (!cotes.length || Object.keys(t).some((k) => !LANGUES.includes(k))) return erreurs.push(`langue_temoins[${i}] : { fr: cible, en: cible } attendu`);
			for (const l of cotes) validerCible(t[l], `langue_temoins[${i}].${l}`, erreurs, { rect: false });
		});
	}
	// facultatif : un échec est noté et la remise continue ; controle : valeurs attendues dans la réponse JMAP.
	remise.forEach((e, i) => {
		if (e?.facultatif !== undefined && typeof e.facultatif !== 'boolean') erreurs.push(`remise_en_etat[${i}].facultatif : true ou false attendu`);
		if (e?.controle !== undefined && (typeof e.controle !== 'object' || Array.isArray(e.controle) || e.controle === null)) erreurs.push(`remise_en_etat[${i}].controle : { chemin: valeur } attendu`);
	});
	if (erreurs.length) throw new ScenarioError(erreurs);
	return {
		...s,
		masques: s.masques ?? [],
		changements,
		langue_temoins: s.langue_temoins ?? [],
		retirer: s.retirer ?? [],
		preparation,
		etapes: etapes.map((e) => ({ duree: 2, ...e })),
		remise_en_etat: remise,
	};
}

/**
 * Remplace récursivement chaque objet { fr, en } par sa valeur dans `locale`. Un élément de liste qui porte `langues`
 * (étape propre à une langue) est retiré des autres langues.
 */
export function localiser(value, locale) {
	if (Array.isArray(value)) return value.filter((v) => !Array.isArray(v?.langues) || v.langues.includes(locale)).map((v) => localiser(v, locale));
	if (value && typeof value === 'object') {
		const keys = Object.keys(value);
		if (keys.length && keys.every((k) => LANGUES.includes(k))) return value[locale];
		return Object.fromEntries(keys.map((k) => [k, localiser(value[k], locale)]));
	}
	return value;
}

/** Scénario adapté au compte piloté (STUDIO_COMPTE) : adresses de son instance, identifiants de ses données de démo. */
export async function loadScenario(id, compte = COMPTE) {
	return adapterAuCompte(parseScenario(await readFile(join(SCENARIOS_DIR, `${id}.yml`), 'utf8')), compte);
}
