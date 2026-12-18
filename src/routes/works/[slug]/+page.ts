import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
	const { artworks, sold } = await parent();
	const art = artworks.find((a) => a.slug === params.slug);
	if (!art) error(404, 'That painting could not be found.');
	return { art, isSold: sold.includes(art.slug) };
};
