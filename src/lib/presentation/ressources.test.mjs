import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerRessources } from './ressources.mjs';

const lire = async (chemin) => {
	if (chemin.includes('absent')) throw new Error('ENOENT');
	return new TextEncoder().encode(chemin);
};
const texte = (o) => new TextDecoder().decode(o.octets);

test('remplace chemins par octets et nom de fichier', async () => {
	const [m, f] = await chargerRessources(
		[
			{ source: 'p#m', gabarit: 'module', champs: { images: ['a/x.png', 'a/y.png'], logo: 'l/mail.png', cartes: [{ icone: 'i/eclair.png', titre: 'T', texte: 'X' }] } },
			{ source: 'p#f', gabarit: 'fixe', champs: {}, fichier: 'f/schema.pptx' },
		],
		lire
	);
	assert.deepEqual(m.champs.images.map(texte), ['a/x.png', 'a/y.png']);
	assert.equal(m.champs.images[0].nom, 'x.png');
	assert.equal(texte(m.champs.logo), 'l/mail.png');
	assert.equal(texte(m.champs.cartes[0].icone), 'i/eclair.png');
	assert.equal(m.champs.cartes[0].titre, 'T');
	assert.equal(new TextDecoder().decode(f.fixe), 'f/schema.pptx');
});

test('fichier introuvable : erreur avec la diapo et le chemin', async () => {
	await assert.rejects(chargerRessources([{ source: 'fr/modules/mail#mail', gabarit: 'module', champs: { logo: 'presentation/logos/absent.png' } }], lire), /fr\/modules\/mail#mail : fichier introuvable « presentation\/logos\/absent\.png »/);
});
