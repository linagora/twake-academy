// Résolution des destinations nommées pour le client du build courant.
import { CLIENT } from '../config/site';
import { findPage, pageUrl, type Page } from './pages';

export function clientLink(id: string, pages: Map<string, Page>, locale: string): string {
	const target = CLIENT?.liens[id];
	if (!target) throw new Error(`Lien client inconnu : ${id}`);
	if (target.url) return target.url;
	const [path, anchor] = (target.page ?? '').split('#');
	if (!findPage(pages, locale, path)) throw new Error(`Lien client « ${id} » : page absente de cet espace : ${path}`);
	return `${pageUrl(locale, path)}${anchor ? `#${anchor}` : ''}`;
}
