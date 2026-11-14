import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const STUDIO = join(import.meta.dirname, '..', '..');
const fixtures = join(STUDIO, 'test', 'fixtures');

// Ctrl+C dans un terminal envoie le signal à tout le groupe de processus ; une connexion SSH qui tombe envoie SIGHUP.
async function interrompre(signal) {
	const racine = await mkdtemp(join(tmpdir(), 'kb-signal-'));
	await mkdir(join(racine, 'scenarios', 'essai'), { recursive: true });
	const yml = (await readFile(join(fixtures, 'scenario.yml'), 'utf8'))
		.replace(/^url: .*$/m, `url: ${pathToFileURL(join(fixtures, 'app.html')).href}`)
		.replace(/^etapes:$/m, 'etapes:\n  - { id: ouvrir-panneau, titre: Ouvrir, action: cliquer, cible: { role: button, name: Paramètres }, duree: 0.2 }\n  - { id: longue, titre: Longue, action: attendre, secondes: 1.5, duree: 0.2 }');
	await writeFile(join(racine, 'scenarios', 'essai', 'signal.yml'), yml);
	const enfant = spawn(process.execPath, ['bin/tournage.mjs', 'essai/signal', '--mode', 'repetition'], {
		cwd: STUDIO,
		detached: true, // son propre groupe de processus, comme un terminal
		env: { ...process.env, STUDIO_SECRETS_DIR: join(racine, 'secrets'), STUDIO_SCENARIOS_DIR: join(racine, 'scenarios'), STUDIO_DISPLAY: ':97' },
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	let sortie = '';
	enfant.stdout.on('data', (c) => (sortie += c));
	enfant.stderr.on('data', (c) => (sortie += c));
	while (!sortie.includes('2. Longue')) {
		if (enfant.exitCode !== null) break;
		await new Promise((r) => setTimeout(r, 50));
	}
	process.kill(-enfant.pid, signal);
	const [code] = enfant.exitCode !== null ? [enfant.exitCode] : await once(enfant, 'exit');
	return { code, sortie };
}

for (const signal of ['SIGINT', 'SIGHUP']) {
	test(`${signal} au groupe de processus : la remise en état s'exécute quand même (code 1, pas 2)`, async () => {
		const { code, sortie } = await interrompre(signal);
		assert.ok(!sortie.includes('REMISE EN ÉTAT ÉCHOUÉE'), sortie);
		assert.match(sortie, /interrompu/i);
		assert.equal(code, 1, sortie);
	});
}
