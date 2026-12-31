import { lstatSync, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

/** Résout un fichier client existant sans autoriser de sortie du dossier, y compris par lien symbolique. */
export function clientFile(clientDirectory, filename, extensions) {
	if (typeof filename !== 'string' || !filename || isAbsolute(filename) || filename.includes('\\') || filename.includes('\0')) {
		throw new Error('Un chemin relatif de fichier client est attendu.');
	}
	const parts = filename.split('/');
	if (parts.some((part) => !part || part === '.' || part === '..')) {
		throw new Error('Le chemin du fichier client est invalide.');
	}
	if (!extensions.includes(extname(filename).toLowerCase())) {
		throw new Error('Le format du fichier client est interdit.');
	}
	let root;
	let file;
	try {
		if (lstatSync(clientDirectory).isSymbolicLink()) throw new Error('client directory is a symbolic link');
		root = realpathSync(clientDirectory);
		file = realpathSync(resolve(root, filename));
		if (!statSync(file).isFile()) throw new Error('not a file');
	} catch {
		throw new Error('Le fichier client est introuvable ou inaccessible.');
	}
	const path = relative(root, file);
	if (!path || path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path)) {
		throw new Error('Le fichier doit rester dans le dossier du client.');
	}
	return file;
}
