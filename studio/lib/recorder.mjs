// Filme l'écran virtuel avec ffmpeg (x11grab). start() rend l'instant (performance.now, ms) de la première image.
// zerolatency : sans lui, x264 retient ~1,5 s d'images avant d'en compter une et l'instant de départ serait faux.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { displayEnv } from './display.mjs';

export const parseFrame = (line) => {
	const m = /frame=\s*(\d+)/.exec(line);
	return m ? Number(m[1]) : undefined;
};

export function createRecorder({ display, screen, fps, file }) {
	let proc;
	return {
		get actif() {
			return Boolean(proc);
		},
		async start() {
			proc = spawn('ffmpeg', ['-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps), '-video_size', `${screen.width}x${screen.height}`, '-i', `${display}.0+0,0`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-crf', '14', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'ignore', 'pipe'], env: displayEnv(display) });
			return new Promise((resolve, reject) => {
				proc.once('exit', (code) => reject(new Error(`ffmpeg s'est arrêté avant de filmer (code ${code})`)));
				proc.stderr.on('data', (chunk) => {
					const frames = parseFrame(String(chunk));
					if (frames > 0) resolve(performance.now() - (frames / fps) * 1000);
				});
			});
		},
		async stop() {
			if (!proc) return;
			const p = proc;
			proc = undefined;
			p.stdin.end('q');
			if (p.exitCode === null) await once(p, 'exit');
		},
	};
}
