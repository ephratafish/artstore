import { fail } from '@sveltejs/kit';
import { cleanUpImages, getCatalog, isOwnImage, saveSite } from '#lib/server/catalog.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ details: (await getCatalog()).site });

/** Adds https:// if it was left off. Returns null for anything that isn't a web address. */
function webAddress(value: string) {
	if (!value) return '';
	try {
		const url = new URL(/^[a-z]+:/i.test(value) ? value : `https://${value}`);
		return url.protocol === 'https:' && url.hostname.includes('.') ? url.href.replace(/\/$/, '') : null;
	} catch {
		return null;
	}
}

export const actions: Actions = {
	default: async ({ request }) => {
		const fd = await request.formData();
		const str = (key: string, max = 200) => String(fd.get(key) ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);

		const instagram = webAddress(str('instagram'));
		const tiktok = webAddress(str('tiktok'));
		const phone = str('phone', 30).replace(/[^\d+ ]/g, '');
		const errors: Record<string, string> = {};
		for (const key of ['name', 'tagline', 'location', 'intro', 'quote', 'aboutLead']) if (!str(key)) errors[key] = 'This can’t be empty.';
		if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(str('email'))) errors.email = 'Enter a valid email.';
		if (phone && phone.replace(/\D/g, '').length < 9) errors.phone = 'Enter a full phone number, or leave it empty.';
		if (instagram === null) errors.instagram = 'Enter your profile link, like https://instagram.com/yourname.';
		if (!tiktok) errors.tiktok = 'Enter your profile link, like https://www.tiktok.com/@yourname. The Videos page uses it.';
		if (!isOwnImage(str('portrait'))) errors.portrait = 'Upload a portrait.';
		if (Object.keys(errors).length || instagram === null || !tiktok)
			return fail(400, { errors, message: 'A few details need attention.', saved: false });

		try {
			const before = (await getCatalog()).site.portrait;
			await saveSite({
				name: str('name', 60),
				tagline: str('tagline', 100),
				email: str('email'),
				phone,
				instagram,
				tiktok,
				location: str('location', 100),
				portrait: str('portrait'),
				intro: str('intro', 600),
				quote: str('quote', 400),
				aboutLead: str('aboutLead', 800),
				aboutBody: str('aboutBody', 5000),
				medium: str('medium'),
				commissions: str('commissions')
			});
			await cleanUpImages([before]);
		} catch (err) {
			console.error('[studio] could not save details', err);
			return fail(503, { errors, message: 'Your details could not be saved. Please try again.', saved: false });
		}
		return { errors, message: 'Saved. The site is up to date.', saved: true };
	}
};
