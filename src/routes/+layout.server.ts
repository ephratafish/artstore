import { getCatalogForDisplay } from '#lib/server/catalog.ts';
import { soldSlugs } from '#lib/server/orders.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends }) => {
	depends('app:sold');
	const [catalog, sold] = await Promise.all([getCatalogForDisplay(), soldSlugs()]);
	const artworks = catalog.artworks.filter((a) => !a.hidden);
	return {
		site: catalog.site,
		artworks,
		sold: artworks.filter((a) => a.sold || sold.has(a.slug)).map((a) => a.slug)
	};
};
