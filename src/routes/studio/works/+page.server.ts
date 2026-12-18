import { fail } from '@sveltejs/kit';
import { getCatalog, updateArtworks } from '#lib/server/catalog.ts';
import { soldSlugs } from '#lib/server/orders.ts';
import type { Artwork } from '#lib/artworks.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [{ artworks }, ordered] = await Promise.all([getCatalog(), soldSlugs()]);
	return { all: artworks.map((a) => ({ ...a, sold: a.sold || ordered.has(a.slug) })) };
};

async function change(edit: (list: Artwork[]) => Artwork[]) {
	try {
		await updateArtworks(edit);
	} catch (err) {
		console.error('[studio] could not save paintings', err);
		return fail(503, { message: 'That could not be saved. Please try again.' });
	}
}

export const actions: Actions = {
	visibility: async ({ request }) => {
		const fd = await request.formData();
		const hidden = fd.get('hidden') === 'true';
		return change((list) => list.map((a) => (a.slug === fd.get('slug') ? { ...a, hidden } : a)));
	},
	move: async ({ request }) => {
		const fd = await request.formData();
		const step = fd.get('dir') === 'up' ? -1 : 1;
		return change((list) => {
			const from = list.findIndex((a) => a.slug === fd.get('slug'));
			const to = from + step;
			if (from < 0 || to < 0 || to >= list.length) return list;
			[list[from], list[to]] = [list[to], list[from]];
			return list;
		});
	}
};
