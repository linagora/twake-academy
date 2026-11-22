// Vidéos déclarées dans le frontmatter des pages (`videos:`, `playlist:`).
import { isVisible } from '../config/audiences.mjs';
import { BUILD } from '../config/site';
import { getModule, localized, moduleRank, type Module } from '../data/modules';
import { pageModuleKey } from './module-pages.mjs';
import { DEFAULT_LOCALE, pageUrl, pagesById, splitPathname, type Page } from './pages';

/** Valeur des contenus de départ pour une vidéo pas encore tournée (SPEC § 4.2). */
export const PLACEHOLDER = 'A_COMPLETER';

export const isPlaceholder = (id: string | undefined): boolean => !id || id.trim() === PLACEHOLDER;

export interface Video {
	/** Clé unique : `<chemin de la page>#<rang>`. */
	key: string;
	/** Identifiant YouTube, absent si la vidéo n'est pas encore disponible. */
	youtube?: string;
	title: string;
	description?: string;
	module?: Module;
	/** Nom du produit affiché sur la miniature (module, sinon titre de la page). */
	product: string;
	pageHref: string;
	pageTitle: string;
	/** Image locale de la vignette (miniature du montage), à la place de la carte dessinée en CSS. */
	miniature?: ImageMetadata;
}

type VideoData = NonNullable<Page['data']['videos']>[number];

function toVideo(video: VideoData, index: number, page: Page, locale: string): Video {
	const { path } = splitPathname(`/${page.id}/`);
	const module = getModule(pageModuleKey(page));
	return {
		key: `${path}#${index}`,
		youtube: isPlaceholder(video.youtube) ? undefined : video.youtube.trim(),
		title: localized(video.titre, locale),
		description: video.description ? localized(video.description, locale) : undefined,
		module,
		product: module ? localized(module.product, locale) : page.data.title,
		pageHref: pageUrl(locale, path),
		pageTitle: page.data.title,
		miniature: video.miniature as ImageMetadata | undefined,
	};
}

/** Vidéos d'une page, publiables dans le build courant. */
export function pageVideos(page: Page, locale: string): Video[] {
	return (page.data.videos ?? []).flatMap((video, index) =>
		isVisible(video.audience, BUILD) ? [toVideo(video, index, page, locale)] : []
	);
}

/** Playlist YouTube de la page, si elle est renseignée. */
export function pagePlaylist(page: Page): string | undefined {
	const id = page.data.playlist;
	return id && !isPlaceholder(id) ? id.trim() : undefined;
}

/** Vrai si la page affiche le bloc « Démos vidéo » (au moins une vidéo ou une playlist déclarée). */
export function hasVideoSection(data: Page['data']): boolean {
	return Boolean(data.videos?.some((video) => isVisible(video.audience, BUILD)) || data.playlist);
}

/** Page des modules : sa présentation générale de la suite passe avant les vidéos des modules. */
export const OVERVIEW_PATH = 'modules';

const videoRank = (page: Page): number =>
	splitPathname(`/${page.id}/`).path === OVERVIEW_PATH ? -1 : moduleRank(pageModuleKey(page));

/**
 * Toutes les vidéos des pages du build, dans la langue demandée (traduction de la
 * page si elle existe, sinon page française) : la présentation générale, puis par module et par page.
 */
export async function allVideos(locale: string): Promise<Video[]> {
	const byPath = new Map<string, Page>();
	for (const page of (await pagesById()).values()) {
		if (!page.data.videos?.length) continue;
		const { locale: pageLocale, path } = splitPathname(`/${page.id}/`);
		if (pageLocale === locale || (pageLocale === DEFAULT_LOCALE && !byPath.has(path))) byPath.set(path, page);
	}
	return [...byPath.values()]
		.sort(
			(a, b) =>
				videoRank(a) - videoRank(b) ||
				(a.data.sidebar.order ?? 0) - (b.data.sidebar.order ?? 0) ||
				a.id.localeCompare(b.id)
		)
		.flatMap((page) => pageVideos(page, locale));
}

const EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

/** URL du lecteur intégré (chargé seulement au clic). */
export function embedUrl(target: { youtube?: string; playlist?: string }, lang: string): string {
	const params = new URLSearchParams({ autoplay: '1', rel: '0', cc_load_policy: '1', cc_lang_pref: lang, hl: lang });
	if (target.playlist) {
		params.set('list', target.playlist);
		return `${EMBED_ORIGIN}/embed/videoseries?${params}`;
	}
	return `${EMBED_ORIGIN}/embed/${encodeURIComponent(target.youtube ?? '')}?${params}`;
}

/** Lien (simple lien, pas de requête) vers la vidéo sur YouTube : recours quand le lecteur intégré est bloqué (VPN, réseau filtré). */
export function watchUrl(id: string): string {
	return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

/** Lien (simple lien, pas de requête) vers la playlist sur YouTube. */
export function playlistUrl(id: string): string {
	return `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`;
}
