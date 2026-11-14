/**
 * Lecteur vidéo à façade : aucune requête vers YouTube avant le clic.
 *
 * Balisage attendu dans <kb-video-player data-lang="fr"> :
 *   [data-stage]                  zone du lecteur (reçoit l'iframe)
 *   [data-for-index="n"]          éléments propres à la vidéo n (miniature, textes) ; un seul visible
 *   [data-play][data-index="n"]   bouton de lecture
 *   [data-select][data-index="n"] choix d'une vidéo (playlist, cartes)
 *   [data-video="n"]              données : data-embed (URL youtube-nocookie), data-title
 *   [data-cc="fr|en"]             choix de la langue des sous-titres
 */
class KbVideoPlayer extends HTMLElement {
	#index = 0;
	#cc = this.dataset.lang ?? document.documentElement.lang ?? 'fr';

	connectedCallback() {
		this.addEventListener('click', (event) => {
			const target = event.target as HTMLElement;
			const play = target.closest<HTMLElement>('[data-play]');
			const select = target.closest<HTMLElement>('[data-select]');
			const cc = target.closest<HTMLElement>('[data-cc]');
			if (play) this.play(Number(play.dataset.index));
			else if (select) this.select(Number(select.dataset.index), { fromGrid: select.hasAttribute('data-scroll') });
			else if (cc) this.setSubtitles(cc.dataset.cc!);
		});
	}

	get #iframe() {
		return this.querySelector<HTMLIFrameElement>('[data-stage] iframe');
	}

	#data(index: number) {
		return this.querySelector<HTMLElement>(`[data-video="${index}"]`)?.dataset;
	}

	/** Rend visibles les éléments de la vidéo `index` et la marque comme courante. */
	#show(index: number) {
		this.#index = index;
		this.querySelectorAll<HTMLElement>('[data-for-index]').forEach((el) => {
			el.hidden = Number(el.dataset.forIndex) !== index;
		});
		this.querySelectorAll<HTMLElement>('[data-select]').forEach((el) => {
			if (Number(el.dataset.index) === index) el.setAttribute('aria-current', 'true');
			else el.removeAttribute('aria-current');
		});
	}

	/** Affiche la vidéo `index` ; si une vidéo jouait déjà, enchaîne sur la nouvelle. */
	select(index: number, { fromGrid = false } = {}) {
		const wasPlaying = Boolean(this.#iframe);
		this.#iframe?.remove();
		this.#show(index);
		if (wasPlaying && this.#data(index)?.embed) {
			this.play(index);
		} else if (fromGrid) {
			const stage = this.querySelector<HTMLElement>('[data-stage]');
			const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
			stage?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
			const focusTarget = this.querySelector<HTMLElement>(`[data-for-index="${index}"] [data-play]`) ?? stage;
			focusTarget?.focus({ preventScroll: true });
		}
	}

	/** Charge le lecteur YouTube (youtube-nocookie.com) à la place de la miniature. */
	play(index: number) {
		const data = this.#data(index);
		const stage = this.querySelector<HTMLElement>('[data-stage]');
		if (!data?.embed || !stage) return;
		this.#show(index);
		const url = new URL(data.embed);
		url.searchParams.set('cc_lang_pref', this.#cc);
		url.searchParams.set('hl', this.#cc);
		this.#iframe?.remove();
		const iframe = document.createElement('iframe');
		iframe.src = url.href;
		iframe.title = data.title ?? 'YouTube';
		iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
		iframe.allowFullscreen = true;
		iframe.referrerPolicy = 'strict-origin-when-cross-origin';
		iframe.className = 'kb-player__iframe';
		stage.querySelectorAll<HTMLElement>('[data-for-index]').forEach((el) => (el.hidden = true));
		stage.append(iframe);
		iframe.focus();
	}

	setSubtitles(lang: string) {
		this.#cc = lang;
		this.querySelectorAll<HTMLElement>('[data-cc]').forEach((el) => {
			el.setAttribute('aria-pressed', String(el.dataset.cc === lang));
		});
		if (this.#iframe) this.play(this.#index);
	}
}

if (!customElements.get('kb-video-player')) customElements.define('kb-video-player', KbVideoPlayer);
