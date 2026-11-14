import type { StarlightRouteData } from '@astrojs/starlight/route-data';

export type SidebarEntry = StarlightRouteData['sidebar'][number];
export type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;
export type SidebarGroup = Extract<SidebarEntry, { type: 'group' }>;

export const groupHasCurrent = (group: SidebarGroup): boolean =>
	group.entries.some((entry) => (entry.type === 'link' ? entry.isCurrent : groupHasCurrent(entry)));

/**
 * Groupes de module (dossier `modules/<module>/`) : libellé = nom du module.
 * Un groupe qui ne contient que la page du module devient un simple lien ;
 * sinon la page du module y figure sous le libellé « Présentation ».
 */
export function relabelModuleGroups(
	entries: SidebarEntry[],
	moduleNameAt: (href: string) => string | undefined,
	overviewLabel: string
): SidebarEntry[] {
	return entries.map((entry) => {
		if (entry.type === 'link') return entry;
		const entriesInGroup = relabelModuleGroups(entry.entries, moduleNameAt, overviewLabel);
		// Groupe de module : une seule page de module, et toutes les autres pages rangées sous elle.
		const moduleLinks = entriesInGroup.filter(
			(child): child is SidebarLink => child.type === 'link' && moduleNameAt(child.href) !== undefined
		);
		const moduleLink = moduleLinks.length === 1 ? moduleLinks[0] : undefined;
		const isModuleGroup =
			moduleLink !== undefined &&
			entriesInGroup.every((child) => child === moduleLink || (child.type === 'link' && child.href.startsWith(moduleLink.href)));
		if (!moduleLink || !isModuleGroup) return { ...entry, entries: entriesInGroup };
		const name = moduleNameAt(moduleLink.href)!;
		if (entriesInGroup.length === 1) return { ...moduleLink, label: name };
		return {
			...entry,
			label: name,
			entries: entriesInGroup.map((child) => (child === moduleLink ? { ...child, label: overviewLabel } : child)),
		};
	});
}
