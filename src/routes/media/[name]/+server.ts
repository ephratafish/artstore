import { error } from '@sveltejs/kit';
import { readImage } from '#lib/server/catalog.ts';
import type { RequestHandler } from './$types';

/** Images uploaded in the studio. A new upload always gets a new name, so they can be cached for good. */
export const GET: RequestHandler = async ({ params }) => {
	const image = await readImage(params.name);
	if (!image) error(404, 'Image not found.');
	return new Response(new Uint8Array(image.bytes), {
		headers: { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable' }
	});
};
