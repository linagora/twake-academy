import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaposSchema, LIMITES } from './schema.mjs';

const carte = (n) => ({ icone: 'eclair', titre: `Carte ${n}`, texte: `Texte ${n}` });
const module3 = {
	id: 'mail', gabarit: 'module', titre: 'L’email à l’ère du cloud et de l’IA', sous_titre: 'Twake Mail',
	texte: 'Ligne 1\nLigne 2', images: ['./diapo-mobile.png', './diapo-web.png'], legendes: ['Application mobile', 'Client web'],
	cartes: [1, 2, 3].map(carte), notes: 'Notes',
};
const valide = (diapos) => diaposSchema.safeParse(diapos).success;
const message = (diapos) => diaposSchema.safeParse(diapos).error?.issues.map((i) => i.message).join(' | ') ?? '';

test('diapos valides : module, couverture, fixe', () => {
	assert.ok(valide([module3]));
	assert.ok(valide([{ ...module3, texte: undefined, points: ['A', 'B'], cartes: [1, 2, 3, 4].map(carte), encart: { titre: 'B2C', valeur: '60 000+', texte: 'utilisateurs' } }]));
	assert.ok(valide([{ id: 'couverture', gabarit: 'couverture', surtitre: 'PRÉSENTATION', titre: 'La suite collaborative', accent: 'souveraine', texte: 'Messagerie…' }]));
	assert.ok(valide([{ id: 'schema', gabarit: 'fixe', fichier: './schema.pptx' }]));
});

test('module : texte ou points, un seul des deux', () => {
	assert.match(message([{ ...module3, points: ['A'] }]), /un seul des deux/);
	assert.match(message([{ ...module3, texte: undefined }]), /un seul des deux/);
});

test('longueurs maximales', () => {
	assert.ok(!valide([{ ...module3, titre: 'x'.repeat(LIMITES.titre + 1) }]));
	assert.ok(!valide([{ ...module3, cartes: [{ ...carte(1), texte: 'x'.repeat(LIMITES.carte_texte + 1) }, carte(2), carte(3)] }]));
});

test('nombre de cartes et encart', () => {
	assert.ok(!valide([{ ...module3, cartes: [1, 2, 3, 4, 5].map(carte) }]));
	assert.ok(!valide([{ ...module3, cartes: [1, 2].map(carte) }]));
	assert.match(message([{ ...module3, encart: { titre: 'B2C', valeur: '60 000+', texte: 'utilisateurs' } }]), /encart/);
});

test('gabarit inconnu, chemins invalides, identifiants en double', () => {
	assert.ok(!valide([{ ...module3, gabarit: 'cartes' }]));
	assert.ok(!valide([{ ...module3, images: ['../ailleurs.png', './web.png'] }]));
	assert.ok(!valide([{ id: 'schema', gabarit: 'fixe', fichier: './schema.key' }]));
	assert.match(message([module3, module3]), /en double : mail/);
});

test('champ inconnu refusé (faute de frappe)', () => {
	assert.ok(!valide([{ ...module3, sous_tittre: 'x' }]));
});
