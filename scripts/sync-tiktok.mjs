/**
 * Refreshes the Videos page from TikTok: src/lib/videos.json + static/videos/<id>.webp
 *
 *   npm run sync:tiktok
 *
 * Needs yt-dlp (`pip install -U yt-dlp`) and ffmpeg. Only details and cover images are
 * saved; the videos themselves play from TikTok. Covers already saved are skipped.
 * Pass a saved `yt-dlp --flat-playlist -J` file to reuse it instead of asking TikTok again.
 */
import { spawn } from 'node:child_process';
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const PROFILE = 'https://www.tiktok.com/@ephratafesseha';
const DATA = 'src/lib/videos.json';
const COVERS = 'static/videos';
const PARALLEL = 6;

function run(cmd, args, input) {
	return new Promise((resolve, reject) => {
		const p = spawn(cmd, args);
		const out = [];
		let err = '';
		p.stdout.on('data', (d) => out.push(d));
		p.stderr.on('data', (d) => (err += d));
		p.on('error', reject);
		p.on('close', (code) => (code ? reject(new Error(`${cmd}: ${err.slice(-400)}`)) : resolve(Buffer.concat(out))));
		p.stdin.on('error', () => {}); // ffmpeg may close early; the exit code says why
		p.stdin.end(input);
	});
}

const exists = (path) => access(path).then(() => true, () => false);

/** The chosen cover first, then the other stills TikTok offers if that one won't load. */
async function fetchCover(thumbnails) {
	const rank = ['cover', 'originCover', 'dynamicCover'];
	const urls = thumbnails.toSorted((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id)).map((t) => t.url);
	let error = new Error('no cover');
	for (const url of urls) {
		try {
			const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
			if (res.ok) return Buffer.from(await res.arrayBuffer());
			error = new Error(`cover HTTP ${res.status}`);
		} catch (err) {
			error = err;
		}
	}
	throw error;
}

async function saveCover(entry) {
	const file = `${COVERS}/${entry.id}.webp`;
	if (await exists(file)) return;
	const image = await fetchCover(entry.thumbnails ?? []);
	const webp = await run(
		'ffmpeg',
		['-v', 'error', '-threads', '1', '-i', 'pipe:0', '-frames:v', '1', '-vf', "scale='min(480,iw)':-2", '-c:v', 'libwebp', '-quality', '74', '-f', 'webp', 'pipe:1'],
		image
	);
	await writeFile(`${file}.tmp`, webp);
	await rename(`${file}.tmp`, file);
}

const saved = process.argv[2];
const json = saved ? await readFile(saved) : await run('python', ['-m', 'yt_dlp', '--flat-playlist', '-J', PROFILE]);
const entries = JSON.parse(json).entries.filter((e) => e?.id && e.timestamp);
if (!entries.length) throw new Error('TikTok returned no videos; nothing was changed.');

await mkdir(COVERS, { recursive: true });
const failed = new Set();
const queue = [...entries];
await Promise.all(
	Array.from({ length: PARALLEL }, async () => {
		for (let e; (e = queue.shift()); ) {
			await saveCover(e).catch((err) => {
				failed.add(e.id);
				console.warn(`skipped ${e.id}: ${err.message}`);
			});
		}
	})
);

const videos = entries
	.filter((e) => !failed.has(e.id))
	.map((e) => ({
		id: e.id,
		caption: (e.description ?? e.title ?? '').trim(),
		date: new Date(e.timestamp * 1000).toISOString(),
		duration: e.duration ?? 0,
		views: e.view_count ?? 0,
		likes: e.like_count ?? 0,
		comments: e.comment_count ?? 0
	}))
	.sort((a, b) => b.date.localeCompare(a.date));

await writeFile(DATA, JSON.stringify(videos, null, '\t') + '\n');
console.log(`${videos.length} videos saved, ${failed.size} skipped.`);
