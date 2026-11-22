// studio/bin/youtube.mjs
// Pilotage de la chaîne YouTube Twake.ai par la YouTube Data API v3.
//   npm run youtube -- login                     adresse de connexion à ouvrir (choisir la chaîne Twake.ai)
//   npm run youtube -- login --retour "<adresse>" adresse de la page de retour, copiée depuis le navigateur
//   npm run youtube -- chaine                    nom de la chaîne pilotée (vérification)
//   npm run youtube -- videos                    dernières vidéos de la chaîne (identifiant, titre, visibilité)
//   npm run youtube -- publier mail/message-absence --langue fr --video <id> [--visibilite public|unlisted|private]
//        titre, description, langue, sous-titres (.vtt), miniature (.png) et playlist du module, pour une vidéo
//        déjà téléversée (les envois par l'API d'un projet non audité restent privés : la vidéo est téléversée à la main)
//   npm run youtube -- playlist mail --langue fr   crée la playlist du module si elle n'existe pas (identifiant affiché)
//   npm run youtube -- visibilite --video <id> --visibilite private   change seulement la visibilité d'une vidéo
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { nomLivrable, outDir } from '../lib/config.mjs';
import { loadScenario, localiser } from '../lib/scenario.mjs';
import { api, commencerConnexion, envoyer, metadonneesVideo, playlistDe, terminerConnexion } from '../lib/youtube.mjs';

async function playlistDuModule(id, langue) {
	const voulue = playlistDe(id, langue);
	const { items: listes = [] } = await api('playlists', { parametres: { part: 'snippet', mine: 'true', maxResults: '50' } });
	const existante = listes.find((l) => l.snippet.title === voulue.title);
	if (existante) return { liste: existante, creee: false, voulue };
	const liste = await api('playlists', { methode: 'POST', parametres: { part: 'snippet,status' }, corps: { snippet: { ...voulue, defaultLanguage: langue }, status: { privacyStatus: 'public' } } });
	return { liste, creee: true, voulue };
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { retour: { type: 'string' }, langue: { type: 'string' }, video: { type: 'string' }, visibilite: { type: 'string' } } });
switch (positionals[0]) {
	case 'login':
		if (values.retour) {
			await terminerConnexion(values.retour);
			console.log('Connexion enregistrée.');
		} else {
			console.log(`Ouvrez cette adresse, choisissez la chaîne Twake.ai, puis copiez l’adresse de la page qui ne se charge pas :\n${await commencerConnexion()}`);
		}
		break;
	case 'chaine': {
		const { items = [] } = await api('channels', { parametres: { part: 'snippet,statistics,contentDetails', mine: 'true' } });
		for (const c of items) console.log(`${c.snippet.title} (${c.snippet.customUrl ?? c.id}) · ${c.statistics.videoCount} vidéos · ${c.statistics.subscriberCount} abonnés`);
		if (!items.length) console.log('Aucune chaîne pour ce compte.');
		break;
	}
	case 'videos': {
		const { items: [c] = [] } = await api('channels', { parametres: { part: 'contentDetails', mine: 'true' } });
		const { items = [] } = await api('playlistItems', { parametres: { part: 'snippet,status', playlistId: c.contentDetails.relatedPlaylists.uploads, maxResults: '50' } });
		for (const v of items) console.log(`${v.snippet.resourceId.videoId} | ${v.status.privacyStatus} | ${v.snippet.title}`);
		break;
	}
	case 'publier': {
		const id = positionals[1];
		const langue = values.langue;
		const videoId = values.video;
		if (!id || !['fr', 'en'].includes(langue) || !videoId) throw new Error('publier <module/action> --langue fr|en --video <id>');
		const scenario = localiser(await loadScenario(id), langue);
		const m = metadonneesVideo(scenario, langue);
		const dossier = outDir(id, langue);
		const nom = nomLivrable(id, langue);
		const { items: [video] = [] } = await api('videos', { parametres: { part: 'snippet,status', id: videoId } });
		if (!video) throw new Error(`Vidéo ${videoId} introuvable sur la chaîne`);
		await api('videos', {
			methode: 'PUT',
			parametres: { part: 'snippet,status' },
			corps: {
				id: videoId,
				snippet: { title: m.title, description: m.description, tags: m.tags, categoryId: '27', defaultLanguage: langue, defaultAudioLanguage: langue },
				status: { privacyStatus: values.visibilite ?? video.status.privacyStatus, selfDeclaredMadeForKids: false, embeddable: true },
			},
		});
		console.log(`Titre et description : ${m.title}`);
		const { items: pistes = [] } = await api('captions', { parametres: { part: 'snippet', videoId } });
		if (pistes.some((c) => c.snippet.language === langue && c.snippet.trackKind !== 'asr')) console.log('Sous-titres : déjà présents');
		else {
			await envoyer('captions', { parametres: { part: 'snippet' }, metadonnees: { snippet: { videoId, language: langue, name: langue === 'fr' ? 'Français' : 'English' } }, contenu: await readFile(join(dossier, `${nom}.vtt`)), type: 'text/vtt' });
			console.log('Sous-titres : ajoutés');
		}
		try {
			await envoyer('thumbnails/set', { parametres: { videoId }, contenu: await readFile(join(dossier, `${nom}.png`)), type: 'image/png' });
			console.log('Miniature : posée');
		} catch (error) {
			console.log(`Miniature : non posée (${error.message.slice(0, 160)})`);
		}
		// YouTube limite la création de playlists par jour (RATE_LIMIT_EXCEEDED), à part du quota : la vidéo reste
		// publiée, et la même commande relancée plus tard crée la playlist et l'y range.
		const playlist = await playlistDuModule(id, langue).catch((error) => {
			if (!/RATE_LIMIT_EXCEEDED/.test(error.message)) throw error;
			console.log(`Playlist : non créée (limite de YouTube), relancer cette commande plus tard`);
		});
		if (playlist) {
			const { liste, creee, voulue } = playlist;
			if (creee) console.log(`Playlist créée : ${voulue.title} (${liste.id})`);
			// Playlist toute juste créée : YouTube ne la trouve pas encore (404) pendant quelques secondes.
			if (creee) await new Promise((r) => setTimeout(r, 15000));
			const { items: dedans = [] } = await api('playlistItems', { parametres: { part: 'snippet', playlistId: liste.id, maxResults: '50' } });
			if (!dedans.some((i) => i.snippet.resourceId.videoId === videoId)) {
				await api('playlistItems', { methode: 'POST', parametres: { part: 'snippet' }, corps: { snippet: { playlistId: liste.id, resourceId: { kind: 'youtube#video', videoId } } } });
			}
			console.log(`Playlist : ${voulue.title} (${liste.id})`);
		}
		console.log(`youtube: ${videoId}`);
		break;
	}
	case 'visibilite': {
		// Seul le statut change (50 unités de quota, contre plus de 800 pour publier, qui renvoie les sous-titres).
		const videoId = values.video;
		if (!videoId || !['public', 'unlisted', 'private'].includes(values.visibilite)) throw new Error('visibilite --video <id> --visibilite public|unlisted|private');
		const { items: [video] = [] } = await api('videos', { parametres: { part: 'status', id: videoId } });
		if (!video) throw new Error(`Vidéo ${videoId} introuvable sur la chaîne`);
		// Un PUT efface les champs absents du statut : on renvoie ceux qui sont modifiables.
		const { embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } = video.status;
		await api('videos', { methode: 'PUT', parametres: { part: 'status' }, corps: { id: videoId, status: { privacyStatus: values.visibilite, embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } } });
		console.log(`${videoId} : ${video.status.privacyStatus} → ${values.visibilite}`);
		break;
	}
	case 'playlist': {
		const module = positionals[1];
		if (!module || !['fr', 'en'].includes(values.langue)) throw new Error('playlist <module> --langue fr|en');
		const { liste, creee, voulue } = await playlistDuModule(`${module}/-`, values.langue);
		console.log(`${creee ? 'Créée' : 'Existe déjà'} : ${voulue.title} · https://www.youtube.com/playlist?list=${liste.id}`);
		break;
	}
	default:
		console.error('Commandes : login, chaine, videos, publier, playlist, visibilite');
		process.exit(1);
}
