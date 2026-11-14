// Filme l'écran virtuel avec ffmpeg (x11grab). start() rend l'instant (performance.now, ms) de la première image.
// zerolatency : sans lui, x264 retient ~1,5 s d'images avant d'en compter une et l'instant de départ serait faux.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { displayEnv } from './display.mjs';

export const parseFrame = (line) => {
	const m = /frame=\s*(\d+)/.exec(line);
	return m ? Number(m[1]) : undefined;
};

export function createRecorder({ display, screen, fps, file, delaiArret = 10000 }) {
	let proc;
	let echec; // ffmpeg arrêté de lui-même pendant le film : la prise est inutilisable
	return {
		get actif() {
			return Boolean(proc);
		},
		async start() {
			echec = undefined;
			const p = (proc = spawn('ffmpeg', ['-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps), '-video_size', `${screen.width}x${screen.height}`, '-i', `${display}.0+0,0`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-crf', '14', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'ignore', 'pipe'], env: displayEnv(display), detached: true })); // hors du groupe du terminal (Ctrl+C)
			p.stdin.on('error', () => {});
			p.once('exit', (code, signal) => {
				if (proc === p) echec = new Error(`ffmpeg s'est arrêté pendant le film (code ${code ?? signal}) : prise inutilisable`);
			});
			return new Promise((resolve, reject) => {
				p.once('exit', (code) => reject(new Error(`ffmpeg s'est arrêté avant de filmer (code ${code})`)));
				p.stderr.on('data', (chunk) => {
					const frames = parseFrame(String(chunk));
					if (frames > 0) resolve(performance.now() - (frames / fps) * 1000);
				});
			});
		},
		/** Lève une erreur si ffmpeg s'est arrêté de lui-même depuis start(). */
		verifier() {
			if (echec) throw echec;
		},
		async stop() {
			if (!proc) return;
			const p = proc;
			proc = undefined;
			if (echec) throw echec;
			if (p.exitCode === null) {
				p.stdin.end('q');
				// Un ffmpeg qui ne s'arrête pas ne doit pas bloquer la remise en état du compte.
				const fini = await Promise.race([once(p, 'exit').then(() => true), new Promise((r) => setTimeout(r, delaiArret, false))]);
				if (!fini) {
					p.kill('SIGKILL');
					throw new Error(`ffmpeg ne s'est pas arrêté en ${delaiArret / 1000} s : arrêt forcé, prise inutilisable`);
				}
			}
			if (p.exitCode !== 0) throw new Error(`ffmpeg s'est terminé en erreur (code ${p.exitCode}) : prise inutilisable`);
		},
	};
}
