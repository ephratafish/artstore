import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { MongoServerError, type Db } from 'mongodb';
import { ORDERS_FILE } from '$app/env/private';
import { defaultArtworks, type Artwork } from '#lib/artworks.ts';
import { defaultSite, paymentMethods, type BankCode, type PaymentMethod, type Site } from '#lib/site.ts';
import { db, storageKind } from './db.ts';

/**
 * Everything edited in /studio: paintings, the artist's details, payment accounts and
 * uploaded images. Until something is saved, the defaults in artworks.ts and site.ts are used.
 */

export type PaymentSettings = Partial<Record<BankCode, { enabled: boolean; accountName: string; account: string }>>;

interface Saved {
	artworks?: Artwork[];
	site?: Partial<Site>;
	payments?: PaymentSettings;
}
type Key = keyof Saved;

export interface Catalog {
	/** Every painting, hidden ones too. */
	artworks: Artwork[];
	site: Site;
	/** Every method, switched off ones too. */
	methods: (PaymentMethod & { enabled: boolean })[];
}

type Entry = { v: number; value: unknown };

interface Backend {
	read(): Promise<Record<string, Entry>>;
	/** Saves only if the entry is still at version `v` (0 = doesn't exist yet). */
	write(key: string, value: unknown, v: number): Promise<boolean>;
	putImage(name: string, bytes: Uint8Array): Promise<void>;
	getImage(name: string): Promise<Uint8Array | null>;
	deleteImage(name: string): Promise<void>;
}

function mongoBackend(db: Db): Backend {
	const content = db.collection<Entry & { _id: string }>('content');
	const media = db.collection<{ _id: string; data: Uint8Array; createdAt: Date }>('media', { promoteBuffers: true });
	return {
		async read() {
			return Object.fromEntries((await content.find().toArray()).map((d) => [d._id, d]));
		},
		async write(key, value, v) {
			if (v) return (await content.updateOne({ _id: key, v }, { $set: { value, v: v + 1 } })).matchedCount === 1;
			try {
				await content.insertOne({ _id: key, value, v: 1 });
				return true;
			} catch (err) {
				if (err instanceof MongoServerError && err.code === 11000) return false;
				throw err;
			}
		},
		async putImage(name, bytes) {
			await media.insertOne({ _id: name, data: Buffer.from(bytes), createdAt: new Date() });
		},
		async getImage(name) {
			return (await media.findOne({ _id: name }))?.data ?? null;
		},
		async deleteImage(name) {
			await media.deleteOne({ _id: name });
		}
	};
}

function fileBackend(dir: string): Backend {
	const file = join(dir, 'content.json');
	const image = (name: string) => join(dir, 'media', name);
	const missing = (err: any) => err?.code === 'ENOENT';
	let queue: Promise<unknown> = Promise.resolve();

	async function read(): Promise<Record<string, Entry>> {
		try {
			return JSON.parse(await readFile(file, 'utf8'));
		} catch (err) {
			if (missing(err)) return {};
			throw err;
		}
	}

	return {
		read,
		write(key, value, v) {
			const run = queue.then(async () => {
				const all = await read();
				if ((all[key]?.v ?? 0) !== v) return false;
				all[key] = { v: v + 1, value };
				await mkdir(dir, { recursive: true });
				await writeFile(file + '.tmp', JSON.stringify(all, null, '\t'));
				await rename(file + '.tmp', file);
				return true;
			});
			queue = run.catch(() => {});
			return run;
		},
		async putImage(name, bytes) {
			await mkdir(join(dir, 'media'), { recursive: true });
			await writeFile(image(name), bytes);
		},
		async getImage(name) {
			try {
				return await readFile(image(name));
			} catch (err) {
				if (missing(err)) return null;
				throw err;
			}
		},
		async deleteImage(name) {
			await rm(image(name), { force: true });
		}
	};
}

const backend: Backend | null = db
	? mongoBackend(db)
	: storageKind === 'file'
		? fileBackend(dirname(resolve(ORDERS_FILE)))
		: null;

function build(saved: Saved): Catalog {
	return {
		artworks: saved.artworks ?? defaultArtworks,
		site: { ...defaultSite, ...saved.site },
		methods: paymentMethods.map((m) => ({ ...m, enabled: true, ...saved.payments?.[m.bank] }))
	};
}

const unwrap = (entries: Record<string, Entry>) =>
	Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, e.value])) as Saved;

/** Throws if storage can't be read. Use it wherever a wrong price or account would matter. */
export async function getCatalog(): Promise<Catalog> {
	return build(backend ? unwrap(await backend.read()) : {});
}

let lastGood: Catalog | undefined;

/** For showing pages: if storage is down, falls back to the last version read instead of failing. */
export async function getCatalogForDisplay(): Promise<Catalog> {
	try {
		return (lastGood = await getCatalog());
	} catch (err) {
		console.error('[catalog] could not read saved content', err);
		return lastGood ?? build({});
	}
}

/** Changes one part of the saved content. `change` may run again if someone else saved meanwhile. */
async function update<K extends Key>(key: K, change: (current: Catalog) => NonNullable<Saved[K]>): Promise<void> {
	if (!backend) throw new Error('Storage is not configured');
	for (let tries = 0; tries < 5; tries++) {
		const entries = await backend.read();
		const next = change(build(unwrap(entries)));
		if (await backend.write(key, next, entries[key]?.v ?? 0)) return;
	}
	throw new Error(`Could not save ${key}: it kept changing`);
}

export const updateArtworks = (change: (list: Artwork[]) => Artwork[]) => update('artworks', (c) => change([...c.artworks]));
export const saveSite = (changes: Partial<Site>) => update('site', (c) => ({ ...c.site, ...changes }));
export const savePayments = (settings: PaymentSettings) => update('payments', () => settings);

// --- images -----------------------------------------------------------------

const IMAGE_NAME = /^[0-9a-f-]{36}\.(webp|jpg|png)$/;
const MIME: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

/** Goes by the file's own first bytes, not by what the browser says it is. */
function imageType(b: Uint8Array) {
	const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
	if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
	if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
	if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
	return null;
}

/** Saves an image and returns its address, or null if it isn't a WebP, JPEG or PNG. */
export async function saveImage(bytes: Uint8Array): Promise<string | null> {
	if (!backend) throw new Error('Storage is not configured');
	const type = imageType(bytes);
	if (!type) return null;
	const name = `${randomUUID()}.${type}`;
	await backend.putImage(name, bytes);
	return `/media/${name}`;
}

export async function readImage(name: string) {
	if (!backend || !IMAGE_NAME.test(name)) return null;
	const bytes = await backend.getImage(name);
	return bytes && { bytes, type: MIME[name.split('.')[1]] };
}

/** True for images that ship with the site or were uploaded in the studio. */
export const isOwnImage = (src: string) =>
	/^\/(art|img)\/[\w-]+\.\w+$/.test(src) || (src.startsWith('/media/') && IMAGE_NAME.test(src.slice(7)));

/** Deletes uploads that nothing uses any more. Never fails the save that triggered it. */
export async function cleanUpImages(candidates: string[]) {
	try {
		const { artworks, site } = await getCatalog();
		const used = new Set([site.portrait, ...artworks.flatMap((a) => a.images.map((i) => i.src))]);
		for (const src of candidates) {
			if (src.startsWith('/media/') && isOwnImage(src) && !used.has(src)) await backend?.deleteImage(src.slice(7));
		}
	} catch (err) {
		console.error('[catalog] could not clean up old images', err);
	}
}
