import type { StarlightRouteData } from '@astrojs/starlight/route-data';

export type SidebarEntry = StarlightRouteData['sidebar'][number];
export type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;
export type SidebarGroup = Extract<SidebarEntry, { type: 'group' }>;

export const groupHasCurrent = (group: SidebarGroup): boolean =>
	group.entries.some((entry) => (entry.type === 'link' ? entry.isCurrent : groupHasCurrent(entry)));
