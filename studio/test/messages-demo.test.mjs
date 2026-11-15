import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateRelative, domaineFictif, messageDemo, pdfUnePage } from '../lib/messages-demo.mjs';

const message = {
	de: { nom: 'Équipe Communication', email: 'communication@example.org' },
	sujet: { fr: 'Lettre interne de novembre', en: 'November newsletter' },
	corps: { fr: 'Bonjour à tous,\nÀ bientôt\n', en: 'Hello\n' },
};
const destinataire = { nom: 'Michel-Marie MAUDET', email: 'moi@example.com' };
const date = new Date('2026-11-15T08:00:00Z');

test('dateRelative : heures et jours', () => {
	const maintenant = Date.parse('2026-11-15T12:00:00Z');
	assert.equal(dateRelative('2h', maintenant).toISOString(), '2026-11-15T10:00:00.000Z');
	assert.equal(dateRelative('3j', maintenant).toISOString(), '2026-11-12T12:00:00.000Z');
	assert.throws(() => dateRelative('demain'), /il_y_a invalide/);
});

test('messageDemo : en-têtes encodés, corps UTF-8 en base64, CRLF', () => {
	const brut = messageDemo(message, { locale: 'fr', destinataire, date, indice: 4 });
	assert.match(brut, /^From: =\?UTF-8\?B\?[^?]+\?= <communication@example\.org>\r\n/);
	assert.match(brut, /\r\nSubject: Lettre interne de novembre\r\n/);
	assert.match(brut, /\r\nMessage-ID: <academy-demo-fr-4@example\.org>\r\n/);
	const corps = brut.split('\r\n\r\n')[1].replace(/\r\n/g, '');
	assert.equal(Buffer.from(corps, 'base64').toString('utf8'), 'Bonjour à tous,\r\nÀ bientôt\r\n');
	assert.ok(!/[^\r]\n/.test(brut), 'toutes les fins de ligne sont CRLF');
});

test('messageDemo : pièce jointe PDF dans un multipart/mixed', () => {
	const avecPj = { ...message, piece_jointe: { nom: { fr: 'compte-rendu.pdf', en: 'notes.pdf' }, lignes: { fr: ['Titre', 'Sous-titre'], en: ['Title'] } } };
	const brut = messageDemo(avecPj, { locale: 'en', destinataire, date, indice: 1 });
	assert.match(brut, /Content-Type: multipart\/mixed; boundary="academy-demo-1"/);
	assert.match(brut, /Content-Disposition: attachment; filename="notes\.pdf"/);
	assert.match(brut, /--academy-demo-1--\r\n$/);
});

test('pdfUnePage : PDF valide, table des objets exacte, accents en WinAnsi', () => {
	const pdf = pdfUnePage(['Projet Horizon', 'Étape (1)']);
	const texte = pdf.toString('latin1');
	assert.ok(texte.startsWith('%PDF-1.4') && texte.endsWith('%%EOF\n'));
	assert.ok(texte.includes('(Étape \\(1\\)) Tj'));
	const xref = Number(/startxref\n(\d+)/.exec(texte)[1]);
	assert.equal(texte.slice(xref, xref + 4), 'xref');
	const decalages = [...texte.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
	decalages.forEach((d, i) => assert.equal(texte.slice(d, d + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
});

test('domaineFictif : seuls les domaines réservés passent', () => {
	assert.ok(domaineFictif('a@example.com') && domaineFictif('b@sub.example.net'));
	assert.ok(!domaineFictif('mmaudet@linagora.com') && !domaineFictif('x@example.com.evil.fr'));
});
