import { isVisible } from '../config/audiences.mjs';
import { listPages } from '../../scripts/lib/content.mjs';

const PLACEHOLDER = 'A_COMPLETER';

/**
 * Intégration Astro : en build public, signale les pages publiées dont une vidéo
 * ou la playlist vaut encore A_COMPLETER (SPEC § 4.2). Avertissement non bloquant.
 */
export function videoPlaceholderWarnings(build) {
	return {
		name: 'twake-video-placeholders',
		hooks: {
			'astro:build:done': ({ logger }) => {
				if (build !== 'public') return;
				const pending = listPages()
					.filter((page) => isVisible(page.audience, build))
					.filter(
						({ data }) =>
							data.playlist === PLACEHOLDER ||
							(data.videos ?? []).some((video) => isVisible(video.audience ?? 'public', build) && video.youtube === PLACEHOLDER)
					)
					.map((page) => page.path);
				if (pending.length > 0) {
					logger.warn(`Vidéos pas encore tournées (${PLACEHOLDER}) sur ${pending.length} page(s) :\n  - ${pending.join('\n  - ')}`);
				}
			},
		},
	};
}
