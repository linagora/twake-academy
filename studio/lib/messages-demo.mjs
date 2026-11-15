// Mails fictifs de démo : fabrication des messages RFC 5322 (MIME, UTF-8) et d'une pièce jointe PDF d'une page,
// à partir de studio/donnees/<nom>.yml. Fonctions pures : l'import JMAP est dans bin/donnees.mjs.

const DUREES = { h: 3600000, j: 86400000 };

/** « 2h », « 3j » → date à laquelle le message est censé avoir été reçu. */
export function dateRelative(ilYa, maintenant = Date.now()) {
	const m = /^(\d+)([hj])$/.exec(ilYa ?? '');
	if (!m) throw new Error(`il_y_a invalide : « ${ilYa} » (attendu : 2h, 3j…)`);
	return new Date(maintenant - Number(m[1]) * DUREES[m[2]]);
}

const motEncode = (texte) => (/^[\x20-\x7e]*$/.test(texte) ? texte : `=?UTF-8?B?${Buffer.from(texte, 'utf8').toString('base64')}?=`);
const adresse = ({ nom, email }) => `${motEncode(nom)} <${email}>`;
const base64 = (contenu) => Buffer.from(contenu).toString('base64').replace(/.{76}/g, '$&\r\n');

/** PDF d'une page, polices standard (WinAnsi : les accents français passent, pas les autres écritures). */
export function pdfUnePage(lignes) {
	const echapper = (t) => t.replace(/[\\()]/g, '\\$&');
	const flux = ['BT', '/F1 22 Tf', '72 760 Td', '28 TL', ...lignes.flatMap((l, i) => [i === 1 ? '/F1 14 Tf' : '', `(${echapper(l)}) Tj T*`].filter(Boolean)), 'ET'].join('\n');
	const objets = [
		'<< /Type /Catalog /Pages 2 0 R >>',
		'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
		'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
		`<< /Length ${Buffer.byteLength(flux, 'latin1')} >>\nstream\n${flux}\nendstream`,
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
	];
	let pdf = '%PDF-1.4\n';
	const positions = objets.map((o, i) => {
		const position = Buffer.byteLength(pdf, 'latin1');
		pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
		return position;
	});
	const xref = Buffer.byteLength(pdf, 'latin1');
	pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${positions.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
	pdf += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return Buffer.from(pdf, 'latin1');
}

/** Message RFC 5322 (CRLF) d'un mail de démo dans une langue. */
export function messageDemo(message, { locale, destinataire, date, indice }) {
	const sujet = message.sujet[locale];
	const corps = message.corps[locale].replace(/\r?\n/g, '\r\n');
	const entetes = [
		`From: ${adresse(message.de)}`,
		`To: ${adresse(destinataire)}`,
		`Subject: ${motEncode(sujet)}`,
		`Date: ${date.toUTCString().replace('GMT', '+0000')}`,
		`Message-ID: <academy-demo-${locale}-${indice}@${message.de.email.split('@')[1]}>`,
		'MIME-Version: 1.0',
	];
	const texte = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', base64(corps)];
	if (!message.piece_jointe) return [...entetes, ...texte, ''].join('\r\n');
	const nom = message.piece_jointe.nom[locale];
	const frontiere = `academy-demo-${indice}`;
	return [
		...entetes,
		`Content-Type: multipart/mixed; boundary="${frontiere}"`,
		'',
		`--${frontiere}`,
		...texte,
		`--${frontiere}`,
		`Content-Type: application/pdf; name="${nom}"`,
		`Content-Disposition: attachment; filename="${nom}"`,
		'Content-Transfer-Encoding: base64',
		'',
		base64(pdfUnePage(message.piece_jointe.lignes[locale])),
		`--${frontiere}--`,
		'',
	].join('\r\n');
}

/** Tous les expéditeurs doivent être sur un domaine réservé (RFC 2606) : garde-fou avant import et avant retrait. */
export const domaineFictif = (email) => /@([a-z0-9-]+\.)*example\.(com|org|net)$/i.test(email ?? '');
