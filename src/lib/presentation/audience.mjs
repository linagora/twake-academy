// Les diapos ne servent qu'à la présentation, générée depuis le build interne.
import { isVisible } from '../../config/audiences.mjs';

export function sansDiaposHorsInterne(data, build) {
	if (!data?.diapos || isVisible('interne', build)) return data;
	const { diapos, ...reste } = data;
	return reste;
}
