import { fail } from '@sveltejs/kit';
import { paymentMethods, type BankCode } from '#lib/site.ts';
import { checkPassword, clearFailures, lockedFor, recordFailure } from '#lib/server/auth.ts';
import { getCatalog, savePayments, type PaymentSettings } from '#lib/server/catalog.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	accounts: (await getCatalog()).methods.map(({ bank, label, enabled, accountName, account }) => ({ bank, label, enabled, accountName, account }))
});

/** Returns the number in the form buyers type it, or null if it can't be right for that bank. */
function accountNumber(bank: BankCode, value: string) {
	const digits = value.replace(/\D/g, '');
	if (bank === 'telebirr') {
		const local = digits.replace(/^(251|0)/, '');
		return /^[79]\d{8}$/.test(local) ? '0' + local : null;
	}
	if (bank === 'cbe') return /^1\d{12}$/.test(digits) ? digits : null;
	return digits.length >= 8 && digits.length <= 20 ? digits : null;
}

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const fd = await request.formData();
		const errors: Record<string, string> = {};
		const settings: PaymentSettings = {};
		for (const { bank } of paymentMethods) {
			const account = accountNumber(bank, String(fd.get(`${bank}.account`) ?? ''));
			const accountName = String(fd.get(`${bank}.accountName`) ?? '').trim().slice(0, 100);
			if (!account)
				errors[`${bank}.account`] =
					bank === 'telebirr' ? 'Enter a phone number like 0912345678.' : bank === 'cbe' ? 'Enter the 13-digit account number, starting with 1.' : 'Enter the account number.';
			if (accountName.split(/\s+/).length < 2) errors[`${bank}.accountName`] = 'Enter the full name on the account.';
			settings[bank] = { enabled: fd.has(`${bank}.enabled`), accountName, account: account ?? '' };
		}
		if (Object.keys(errors).length) return fail(400, { errors, message: 'A few details need attention.', saved: false });
		if (!Object.values(settings).some((s) => s.enabled))
			return fail(400, { errors, message: 'Keep at least one way to pay switched on.', saved: false });

		// Buyers send real money to these accounts, so an open session on its own isn't enough to change them.
		const ip = getClientAddress();
		const wait = lockedFor(ip);
		if (wait) return fail(429, { errors, message: `Too many wrong passwords. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`, saved: false });
		if (!checkPassword(String(fd.get('password') ?? ''))) {
			await new Promise((r) => setTimeout(r, 400));
			recordFailure(ip);
			return fail(401, { errors: { password: 'That password isn’t right.' } as Record<string, string>, message: 'Nothing was changed.', saved: false });
		}
		clearFailures(ip);

		try {
			await savePayments(settings);
		} catch (err) {
			console.error('[studio] could not save payment accounts', err);
			return fail(503, { errors, message: 'The accounts could not be saved. Please try again.', saved: false });
		}
		return { errors, message: 'Saved. Checkout now shows these accounts.', saved: true };
	}
};
