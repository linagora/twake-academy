import type { ClientColors } from '../config/site';

/** Couleurs déjà validées par le chargeur client, exposées au composant sous forme de variables CSS. */
export function clientColors(colors: ClientColors, prefix: string): string {
	return (['fond', 'titre', 'texte', 'liens'] as const)
		.flatMap((name) => (colors[`couleur_${name}`] ? [`--${prefix}-${name}:${colors[`couleur_${name}`]}`] : []))
		.join(';');
}
