import { error, fail, redirect } from '@sveltejs/kit';
import { series, type Artwork, type ArtworkImage } from '#lib/artworks.ts';
import { cleanUpImages, getCatalog, isOwnImage, updateArtworks } from '#lib/server/catalog.ts';
import { listOrders, soldSlugs } from '#lib/server/orders.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	if (params.slug === 'new') return { art: null, ordered: false };
	const art = (await getCatalog()).artworks.find((a) => a.slug === params.slug);
	if (!art) error(404, 'That painting could not be found.');
	return { art, ordered: (await soldSlugs()).has(art.slug) };
};

function readImages(raw: string, title: string): ArtworkImage[] {
	let list: unknown;
	try {
		list = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(list)) return [];
	return list
		.filter((i) => typeof i?.src === 'string' && isOwnImage(i.src) && i.ratio > 0.05 && i.ratio < 20)
		.slice(0, 12)
		.map((i) => ({
			src: i.src,
			ratio: Number(i.ratio),
			alt: String(i.alt ?? '').trim().slice(0, 300) || `Painting: ${title}`,
			caption: String(i.caption ?? '').trim().slice(0, 80) || undefined,
			tone: /^#[0-9a-f]{6}$/.test(i.tone) ? i.tone : undefined
		}));
}

/** The address of a painting. Never reuses one that has an order, or the new painting would show as sold. */
async function newSlug(title: string, list: Artwork[]) {
	const taken = new Set(['new', ...list.map((a) => a.slug), ...(await listOrders()).map((o) => o.artwork.slug)]);
	const base =
		title
			.normalize('NFKD')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || 'painting';
	let slug = base;
	for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
	return slug;
}

export const actions: Actions = {
	save: async ({ request, params }) => {
		const fd = await request.formData();
		const str = (key: string, max = 200) => String(fd.get(key) ?? '').trim().slice(0, max);
		const isNew = params.slug === 'new';

		const title = str('title', 100);
		const s = series.find((x) => x.slug === str('series'));
		const year = Number(str('year'));
		const price = Number(str('price').replace(/[,\s]/g, ''));
		const images = readImages(String(fd.get('images') ?? ''), title);

		const errors: Record<string, string> = {};
		if (!title) errors.title = 'Give the painting a title.';
		if (!s) errors.series = 'Choose a series.';
		if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) errors.year = 'Enter a year, like 2026.';
		if (!str('medium')) errors.medium = 'What is it made with?';
		if (!str('dimensions')) errors.dimensions = 'Enter the size, like 60 × 90 cm.';
		if (!(price >= 1 && price <= 100_000_000)) errors.price = 'Enter the price in birr, numbers only.';
		if (!images.length) errors.images = 'Add at least one image.';
		if (Object.keys(errors).length || !s) return fail(400, { errors, message: 'A few details need attention.' });

		const details = {
			title,
			series: s.slug,
			year,
			medium: str('medium'),
			dimensions: str('dimensions'),
			price: Math.round(price * 100) / 100,
			sold: fd.has('sold'),
			hidden: fd.has('hidden'),
			description: str('description', 3000),
			images
		};

		let before: ArtworkImage[] = [];
		let found = true;
		try {
			const slug = isNew ? await newSlug(title, (await getCatalog()).artworks) : params.slug;
			await updateArtworks((list) => {
				const at = list.findIndex((a) => a.slug === slug);
				if (isNew) {
					if (at >= 0) throw new Error(`"${slug}" was just taken`);
					return [{ slug, ...details }, ...list];
				}
				found = at >= 0;
				if (found) {
					before = list[at].images;
					list[at] = { slug, ...details };
				}
				return list;
			});
		} catch (err) {
			console.error('[studio] could not save painting', err);
			return fail(503, { errors, message: 'The painting could not be saved. Please try again.' });
		}
		if (!found) return fail(404, { errors, message: 'This painting has been removed, so it can’t be changed.' });

		await cleanUpImages(before.map((i) => i.src));
		redirect(303, `/studio/works?done=${isNew ? 'added' : 'saved'}`);
	},

	remove: async ({ params }) => {
		let before: ArtworkImage[] = [];
		try {
			await updateArtworks((list) => {
				before = list.find((a) => a.slug === params.slug)?.images ?? [];
				return list.filter((a) => a.slug !== params.slug);
			});
		} catch (err) {
			console.error('[studio] could not remove painting', err);
			return fail(503, { errors: {} as Record<string, string>, message: 'The painting could not be removed. Please try again.' });
		}
		await cleanUpImages(before.map((i) => i.src));
		redirect(303, '/studio/works?done=removed');
	}
};
