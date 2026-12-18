import { error } from '@sveltejs/kit';
import { getOrder } from '#lib/server/orders.ts';
import { getCatalogForDisplay } from '#lib/server/catalog.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const order = await getOrder(params.id);
	if (!order) error(404, 'Order not found.');
	const art = (await getCatalogForDisplay()).artworks.find((a) => a.slug === order.artwork.slug);
	// Only what the buyer needs to see; the full record stays on the server.
	return {
		order: {
			id: order.id,
			status: order.status,
			createdAt: order.createdAt,
			artwork: order.artwork,
			image: art?.images[0],
			buyerName: order.buyer.name,
			email: order.buyer.email,
			amount: order.payment.amount,
			bank: order.payment.bank,
			reference: order.payment.referenceNumber ?? order.payment.submittedReference
		}
	};
};
