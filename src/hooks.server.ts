import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE, isValidSession, loginEnabled } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;

	// People expect the orders page here.
	if (path === '/admin' || path.startsWith('/admin/')) redirect(303, '/studio');

	if (path === '/studio' || path.startsWith('/studio/')) {
		if (!loginEnabled()) return new Response('Not found', { status: 404 });

		const isLogin = path === '/studio/login';
		const signedIn = isValidSession(event.cookies.get(SESSION_COOKIE));

		if (!signedIn && !isLogin) {
			redirect(303, `/studio/login?next=${encodeURIComponent(path + event.url.search)}`);
		}
		if (signedIn && isLogin && event.request.method === 'GET') {
			redirect(303, '/studio');
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	if (path.startsWith('/studio')) {
		response.headers.set('X-Robots-Tag', 'noindex, nofollow');
		response.headers.set('Cache-Control', 'no-store');
	}
	return response;
};
