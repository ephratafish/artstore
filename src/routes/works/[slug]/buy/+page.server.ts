import { randomUUID } from 'node:crypto';
import { error, fail, redirect } from '@sveltejs/kit';
import { maxPaymentAgeDays, type PaymentMethod } from '#lib/site.ts';
import { getCatalog } from '#lib/server/catalog.ts';
import { isReferenceUsed, recordOrder, soldSlugs, storageKind } from '#lib/server/orders.ts';
import { cbeReference, needsCbeSuffix, telebirrReference, verificationMode, verifyPayment, type VerifiedPayment } from '#lib/server/verify.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const { artworks, methods } = await checkoutCatalog();
	const art = artworks.find((a) => a.slug === params.slug && !a.hidden);
	if (!art) error(404, 'That painting could not be found.');
	if (art.sold || (await soldSlugs()).has(art.slug)) redirect(303, `/works/${art.slug}`);
	// Checkout stays closed unless both payment checking and order saving work,
	// so nobody pays for an order that can't be confirmed.
	const mode = storageKind === 'unavailable' ? 'off' : verificationMode();
	return { art, methods: methods.filter((m) => m.enabled), mode, attempt: randomUUID() };
};

/** Prices and accounts must be the saved ones, so checkout stops rather than fall back to old values. */
async function checkoutCatalog() {
	try {
		return await getCatalog();
	} catch (err) {
		console.error('[checkout] could not read saved content', err);
		error(503, 'Checkout is unavailable for a moment. Please try again in a minute.');
	}
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim();

export const actions: Actions = {
	default: async ({ request, params }) => {
		const { artworks, methods, site } = await checkoutCatalog();
		// Hidden and switched-off ones still count here: the buyer may have paid just before the change.
		const art = artworks.find((a) => a.slug === params.slug);
		if (!art) error(404, `That painting is no longer listed. If you already paid, email ${site.email}.`);

		const fd = await request.formData();
		// Kept while a check is still running so "verify again" resumes it; replaced once it has an answer.
		const sent = str(fd, 'attempt');
		const attempt = /^[\w-]{8,64}$/.test(sent) ? sent : randomUUID();
		const values = {
			name: str(fd, 'name'),
			email: str(fd, 'email'),
			phone: str(fd, 'phone'),
			address: str(fd, 'address'),
			note: str(fd, 'note'),
			bank: str(fd, 'bank'),
			reference: str(fd, 'reference'),
			accountSuffix: str(fd, 'accountSuffix'),
			payerPhone: str(fd, 'payerPhone'),
			attempt
		};

		const errors: Record<string, string> = {};
		if (values.name.length < 2) errors.name = 'Please enter your name.';
		if (!/^\S+@\S+\.\S+$/.test(values.email)) errors.email = 'Please enter a valid email.';
		if (values.phone.replace(/\D/g, '').length < 9) errors.phone = 'Please enter a phone number we can call.';
		if (values.address.length < 3) errors.address = 'Where should we deliver?';
		const method = methods.find((m) => m.bank === values.bank);
		if (!method) errors.bank = 'Choose how you paid.';
		if (values.reference.length < 4) errors.reference = 'Paste the reference from your receipt.';
		const isTest = verificationMode() === 'mock' && /^test/i.test(values.reference);
		if (method?.bank === 'telebirr' && !errors.reference && !isTest) {
			const found = telebirrReference(values.reference);
			if (found) values.reference = found;
			else errors.reference = 'That doesn’t look like a telebirr transaction number. It has 10 letters and digits, e.g. CJK1ABC2DE.';
		}
		if (method?.bank === 'cbe' && !errors.reference && !isTest) {
			const found = cbeReference(values.reference);
			if (found) values.reference = found;
			else errors.reference = 'That doesn’t look like a CBE receipt. Paste the receipt link, or the ID starting with FT.';
		}
		if (method?.extra?.name === 'accountSuffix' && !/^\d{5,8}$/.test(values.accountSuffix))
			errors.accountSuffix = 'Enter the last digits of the account you paid from.';
		if (method?.extra?.name === 'phone' && values.payerPhone.replace(/\D/g, '').length < 9)
			errors.payerPhone = 'Enter the phone number you paid from.';

		if (storageKind === 'unavailable' || verificationMode() === 'off') {
			return fail(503, { values, errors, message: `Online checkout isn’t switched on yet. Please email ${site.email} to buy this painting.` });
		}

		if (Object.keys(errors).length || !method) {
			return fail(400, { values, errors, message: 'A few details need attention.' });
		}

		if (art.sold || (await soldSlugs()).has(art.slug)) {
			return fail(409, {
				values,
				errors,
				message: `Sorry — ${art.title} was just bought by someone else. If you already paid, don’t worry: email ${site.email} and you’ll be refunded.`
			});
		}

		if (await isReferenceUsed(values.reference)) {
			return fail(409, { values, errors: { reference: 'This receipt has already been used for an order.' }, message: 'That payment is already linked to an order.' });
		}

		// CBE looks up FT references by the receiving account, which is ours, so the buyer isn't asked for it.
		const ourSuffix = method.bank === 'cbe' && needsCbeSuffix(values.reference) ? method.account.slice(-8) : undefined;

		const result = await verifyPayment(
			{
				bank: method.bank,
				reference: values.reference,
				accountSuffix: method.extra?.name === 'accountSuffix' ? values.accountSuffix : ourSuffix,
				phone: method.extra?.name === 'phone' ? values.payerPhone : undefined,
				settlementAccount: method.account,
				attempt
			},
			art.price
		);

		if (!result.ok) {
			if (result.finished) values.attempt = randomUUID();
			return fail(result.kind === 'invalid' || result.kind === 'not_verified' ? 422 : 503, {
				values,
				errors: result.kind === 'invalid' || result.kind === 'not_verified' ? { reference: result.message } : {},
				message: result.message,
				pending: result.kind === 'pending'
			});
		}

		const p = result.payment;
		const problem = checkPayment(p, method, art.price, site.email);
		if (problem) return fail(422, { values, errors: { reference: problem }, message: problem });

		// The same transaction can be referred to by its FT number or its receipt ID.
		if (await isReferenceUsed(p.referenceNumber, p.receiptNumber)) {
			return fail(409, { values, errors: { reference: 'This receipt has already been used for an order.' }, message: 'That payment is already linked to an order.' });
		}

		const review: string[] = [];
		if (p.settlementMatched === null && !p.receiverAccount && !p.receiverName)
			review.push('The receipt did not include the receiver, so confirm the money arrived.');
		if (!p.timestamp) review.push('The receipt had no payment date, so confirm this is a recent payment.');
		if (p.confirmedBefore)
			review.push('This receipt was already checked on verify.et before this order. Confirm it wasn’t used for something else.');

		const saved = await recordOrder({
			artwork: { slug: art.slug, title: art.title, price: art.price },
			buyer: {
				name: values.name,
				email: values.email,
				phone: values.phone,
				address: values.address,
				note: values.note || undefined
			},
			payment: { ...p, submittedReference: values.reference },
			review: review.join(' ') || undefined
		});

		if (saved.duplicate) {
			// Same buyer resubmitting (e.g. a double click): take them to their order.
			// Anyone else: the receipt is already spent.
			const prior = saved.order;
			if (prior && prior.buyer.email.toLowerCase() === values.email.toLowerCase()) redirect(303, `/orders/${prior.id}`);
			return fail(409, { values, errors: { reference: 'This receipt has already been used for an order.' }, message: 'That payment is already linked to an order.' });
		}

		redirect(303, `/orders/${saved.order.id}`);
	}
};

/** Returns a message if the verified payment can't be accepted for this painting, otherwise null. */
function checkPayment(p: VerifiedPayment, method: PaymentMethod, price: number, email: string): string | null {
	if (p.currency && p.currency.toUpperCase() !== 'ETB') return 'This payment was not made in birr.';

	if (!Number.isFinite(p.amount) || p.amount + 0.001 < price) {
		return `This payment is for ETB ${p.amount.toLocaleString()}, but the painting is ETB ${price.toLocaleString()}. Please contact ${email} and we’ll sort it out.`;
	}

	if (p.timestamp) {
		const age = Date.now() - new Date(p.timestamp).getTime();
		if (age > maxPaymentAgeDays * 86_400_000) {
			return 'This payment is too old to use for a new order. Please contact us.';
		}
	}

	if (!paidToUs(p, method)) {
		return 'This payment wasn’t sent to the account shown above. Please check you paid the right account.';
	}

	return null;
}

function paidToUs(p: VerifiedPayment, method: PaymentMethod): boolean {
	// Best signal: verify.et compared the receiver against our account.
	if (p.settlementMatched !== null) return p.settlementMatched;

	// Next: a masked account like 1****7441. Visible digits must line up with ours.
	if (p.receiverAccount) {
		const masked = p.receiverAccount.replace(/[^\d*xX]/g, '').replace(/[xX]/g, '*');
		const ours = method.account.replace(/\D/g, '');
		const head = masked.match(/^\d*/)![0];
		const tail = masked.match(/\d*$/)![0];
		// a phone may be written 09…, 9… or 2519…
		const local = ours.replace(/^(251|0)/, '');
		const forms = method.bank === 'telebirr' ? ['251' + local, '0' + local, local] : [ours];
		if (head || tail) return forms.some((f) => f.startsWith(head) && f.endsWith(tail));
	}

	// Last: the receiver's name should contain the account holder's name.
	if (p.receiverName) {
		const clean = (s: string) => s.toLowerCase().replace(/[^a-zሀ-፿ ]/g, ' ').split(/\s+/).filter(Boolean);
		const theirs = clean(p.receiverName);
		return clean(method.accountName).every((w) => theirs.includes(w));
	}

	// Nothing to compare: accept, and the order is flagged for the artist to double-check.
	return true;
}
