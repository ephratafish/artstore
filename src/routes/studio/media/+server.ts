import { json } from '@sveltejs/kit';
import { saveImage } from '#lib/server/catalog.ts';
import type { RequestHandler } from './$types';

// Vercel rejects request bodies over 4.5 MB. The browser shrinks photos well below this first.
const MAX_BYTES = 4 * 1024 * 1024;

// Signed-in only: hooks.server.ts guards everything under /studio.
export const POST: RequestHandler = async ({ request }) => {
	if (Number(request.headers.get('content-length')) > MAX_BYTES) return json({ message: 'That image is too large.' }, { status: 413 });
	const bytes = new Uint8Array(await request.arrayBuffer());
	if (bytes.length > MAX_BYTES) return json({ message: 'That image is too large.' }, { status: 413 });
	try {
		const src = await saveImage(bytes);
		if (!src) return json({ message: 'Only WebP, JPEG and PNG images can be saved.' }, { status: 415 });
		return json({ src });
	} catch (err) {
		console.error('[studio] could not save image', err);
		return json({ message: 'The image could not be saved. Please try again.' }, { status: 503 });
	}
};
