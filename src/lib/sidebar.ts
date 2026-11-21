import type { StarlightRouteData } from '@astrojs/starlight/route-data';

export type SidebarEntry = StarlightRouteData['sidebar'][number];
export type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;
export type SidebarGroup = Extract<SidebarEntry, { type: 'group' }>;

export const groupHasCurrent = (group: SidebarGroup): boolean =>
	group.entries.some((entry) => (entry.type === 'link' ? entry.isCurrent : groupHasCurrent(entry)));

const hasLinks = (entry: SidebarEntry): boolean => entry.type === 'link' || entry.entries.some(hasLinks);

export type Rubrique =
	| { type: 'lien'; label: string; link: SidebarLink }
	| { type: 'groupe'; label: string; entries: SidebarEntry[]; ouverte: boolean };

/**
 * Rubriques de premier niveau de la barre latérale. Une rubrique d'une seule page devient un lien
 * direct au nom de la rubrique ; les autres se replient, seule celle de la page courante est ouverte.
 * Les rubriques sans page (section interne du build public) disparaissent.
 */
export function rubriques(sidebar: SidebarEntry[]): Rubrique[] {
	return sidebar.filter(hasLinks).map((entry): Rubrique => {
		if (entry.type === 'link') return { type: 'lien', label: entry.label, link: entry };
		const links = flattenLinks(entry.entries);
		if (links.length === 1) return { type: 'lien', label: entry.label, link: links[0] };
		return { type: 'groupe', label: entry.label, entries: entry.entries.filter(hasLinks), ouverte: groupHasCurrent(entry) };
	});
}

/**
 * Groupes de module (dossier `modules/<module>/`) : libellé = nom du module, page du module
 * en premier sous le libellé « Présentation ». Un groupe qui ne contient que la page du module
 * devient un simple lien. Les modules sont rangés dans l'ordre de src/data/modules.ts, quel que
 * soit le `sidebar.order` des guides qu'ils contiennent. Une page hors module se range en tête,
 * sauf si `rankAt` lui donne un rang (frontmatter `apres: <module>`).
 */
export function organizeModules(
	entries: SidebarEntry[],
	moduleAt: (href: string) => { name: string; rank: number } | undefined,
	overviewLabel: string,
	rankAt: (href: string) => number | undefined = () => undefined
): SidebarEntry[] {
	const ranked = entries.map((entry, index) => {
		if (entry.type === 'link') return { entry, rank: moduleAt(entry.href)?.rank ?? rankAt(entry.href) ?? -1, index };
		const organized = organizeModules(entry.entries, moduleAt, overviewLabel, rankAt);
		// Pages action rangées dans un sous-dossier du module (modules/mail/message-absence/) : le sous-groupe
		// est remplacé par ses liens, pour que le groupe reste reconnu comme celui du module.
		const moduleHref = organized.find((child): child is SidebarLink => child.type === 'link' && moduleAt(child.href) !== undefined)?.href;
		const children = moduleHref
			? organized.flatMap((child) =>
					child.type === 'group' && flattenLinks(child.entries).every((link) => link.href.startsWith(moduleHref)) ? flattenLinks(child.entries) : [child]
				)
			: organized;
		// Groupe de module : une seule page de module, et toutes les autres pages rangées sous elle.
		const moduleLinks = children.filter(
			(child): child is SidebarLink => child.type === 'link' && moduleAt(child.href) !== undefined
		);
		const moduleLink = moduleLinks.length === 1 ? moduleLinks[0] : undefined;
		const isModuleGroup =
			moduleLink !== undefined &&
			children.every((child) => child === moduleLink || (child.type === 'link' && child.href.startsWith(moduleLink.href)));
		if (!moduleLink || !isModuleGroup) {
			// Dossier d'une page hors module (sa page, puis ses sous-pages) : rang de sa page.
			const [first, ...others] = flattenLinks(children);
			const rank = first && others.every((link) => link.href.startsWith(first.href)) ? rankAt(first.href) : undefined;
			return { entry: { ...entry, entries: children } as SidebarEntry, rank: rank ?? -1, index };
		}
		const module = moduleAt(moduleLink.href)!;
		const grouped: SidebarEntry =
			children.length === 1
				? { ...moduleLink, label: module.name }
				: {
						...entry,
						label: module.name,
						entries: [{ ...moduleLink, label: overviewLabel }, ...children.filter((child) => child !== moduleLink)],
					};
		return { entry: grouped, rank: module.rank, index };
	});
	// Tri stable : les entrées hors module gardent leur place relative, en tête.
	return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map(({ entry }) => entry);
}

/** Liens de la barre latérale, dans l'ordre d'affichage. */
export function flattenLinks(entries: SidebarEntry[]): SidebarLink[] {
	return entries.flatMap((entry) => (entry.type === 'link' ? [entry] : flattenLinks(entry.entries)));
}

/**
 * Pages rangées chacune dans son dossier (technologie/twake-iam/index.mdx) : dans une rubrique, un dossier qui
 * ne contient qu'une page devient un simple lien, au titre de la page. Les rubriques elles-mêmes restent des groupes.
 */
export function pagesSeules(entries: SidebarEntry[]): SidebarEntry[] {
	const replier = (entry: SidebarEntry): SidebarEntry => {
		if (entry.type === 'link') return entry;
		const enfants = entry.entries.map(replier);
		return enfants.length === 1 && enfants[0].type === 'link' ? enfants[0] : { ...entry, entries: enfants };
	};
	return entries.map((entry) => (entry.type === 'group' ? { ...entry, entries: entry.entries.map(replier) } : entry));
}
