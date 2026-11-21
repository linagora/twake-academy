// Une coupure réseau pendant une prise peut laisser une erreur à l'écran : la prise est refaite.
// La remise en état a ramené le compte à son état de départ, mais pas la page : on revient à l'adresse du scénario.
import { ensureSession, naviguer, surveillerCoupures } from './browser.mjs';

// tolerer : garde une prise malgré des requêtes coupées (requêtes de fond sans effet à l'écran) ; la relecture image par image tranche.
export async function tournerPrises({ page, url, mode, jouer, essais = 3, tolerer = false, log = console.log }) {
	for (let prise = 1; ; prise++) {
		if (prise > 1) {
			await naviguer(page, url);
			await ensureSession(page, url);
		}
		const coupures = surveillerCoupures(page);
		const resultat = await jouer().finally(() => coupures.arreter());
		if (mode === 'repetition' || coupures.nombre() === 0) return resultat;
		if (tolerer) {
			log(`${coupures.nombre()} requête(s) coupée(s) par un changement de réseau : prise gardée (--tolerer-coupures), à relire image par image.`);
			return resultat;
		}
		if (prise === essais) throw new Error(`Coupures réseau pendant les ${essais} prises (${coupures.nombre()} à la dernière) : relancez plus tard.`);
		log(`${coupures.nombre()} requête(s) coupée(s) par un changement de réseau : prise ${prise + 1}.`);
	}
}
