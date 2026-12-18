import { createHash } from 'node:crypto';
import { VERIFY_ET_API_KEY, VERIFY_ET_MOCK } from '$app/env/private';
import { dev } from '$app/env';

/**
 * Thin client for https://verify.et — checks an Ethiopian bank / wallet receipt
 * and tells us who paid whom, how much, and when.
 * Docs: https://verify.et/docs/api (and the verify-et-api skill in .claude/skills)
 */

const BASE_URL = 'https://verify.et';

export interface VerifyInput {
	bank: string;
	reference: string;
	accountSuffix?: string;
	phone?: string;
	/** Our receiving account/phone, so verify.et can tell us whether the money landed with us. */
	settlementAccount?: string;
	/** Identifies this try at checking the receipt. Reuse it to resume a slow check; change it to check afresh. */
	attempt: string;
}

export interface VerifiedPayment {
	bank: string;
	amount: number;
	currency: string;
	senderName?: string;
	receiverName?: string;
	receiverAccount?: string;
	referenceNumber?: string;
	receiptNumber?: string;
	timestamp?: string;
	/** true/false when verify.et could compare the receiver to settlementAccount; null when it could not. */
	settlementMatched: boolean | null;
	/** verify.et has confirmed this same transaction before, here or for someone else. */
	confirmedBefore?: boolean;
	requestId?: string;
}

export type VerifyResult =
	| { ok: true; payment: VerifiedPayment }
	| {
			ok: false;
			kind: 'not_verified' | 'invalid' | 'pending' | 'unavailable';
			message: string;
			/** verify.et gave its final answer for this attempt, so checking again needs a new one. */
			finished?: boolean;
	  };

interface ApiResponse {
	success?: boolean;
	message?: string;
	requestId?: string;
	data?: Array<Record<string, any>>;
	verification?: { requestId?: string; processingStatus?: string; status?: string; verified?: boolean };
	links?: { statusUrl?: string; pollAfterMs?: number };
	error?: { code?: string; retryable?: boolean };
}

const NOT_FOUND = 'We couldn’t find that payment. Check the reference and how you paid, or wait a minute if you’ve only just paid.';

const CBE_FT = /\bFT\d{5}[A-Z0-9]{5}(?=\d{8}\b|\b)/i;

/**
 * Pulls the CBE reference out of the receipt link, the whole SMS or a bare ID.
 * Receipt IDs are case-sensitive and need nothing else; older FT references also
 * need the receiver's account (see needsCbeSuffix).
 */
export function cbeReference(input: string): string | null {
	const text = input.trim();
	const link = text.match(/mbreciept\.cbe\.com\.et\/(?:[^\s?#]*\/)?([\w-]{12,128})/i);
	if (link) return link[1];
	const ft = text.match(CBE_FT);
	if (ft) return ft[0].toUpperCase();
	// a bare receipt ID; must contain a letter so an account number isn't mistaken for one
	return /^(?=.*[A-Za-z])[\w-]{12,128}$/.test(text) ? text : null;
}

export const needsCbeSuffix = (reference: string) => /^FT\d{5}[A-Z0-9]{5}$/.test(reference);

/**
 * Pulls the 10-character transaction number out of whatever the buyer pasted: the bare number,
 * the receipt link, or the whole SMS. Returns null when there isn't one.
 */
export function telebirrReference(input: string): string | null {
	const text = input.trim().toUpperCase();
	const link = text.match(/RECEIPT\/([A-Z0-9]{10})\b/);
	if (link) return link[1];
	if (/^[A-Z0-9]{10}$/.test(text) && /[A-Z]/.test(text)) return text;
	// letters AND digits, so phone numbers and ordinary words in an SMS don't count
	return text.match(/\b(?=[A-Z]*\d)(?=\d*[A-Z])[A-Z0-9]{10}\b/)?.[0] ?? null;
}

export function verificationMode(): 'live' | 'mock' | 'off' {
	if (VERIFY_ET_API_KEY) return 'live';
	if (dev && VERIFY_ET_MOCK) return 'mock';
	return 'off';
}

export async function verifyPayment(input: VerifyInput, mockAmount?: number): Promise<VerifyResult> {
	const mode = verificationMode();
	if (mode === 'mock') return mockVerify(input, mockAmount ?? 0);
	if (mode === 'off') {
		console.error('[verify.et] VERIFY_ET_API_KEY is not set');
		return {
			ok: false,
			kind: 'unavailable',
			message: 'Online checkout is not switched on yet. Please contact the artist directly.'
		};
	}

	const body: Record<string, string> = { bank: input.bank, reference: input.reference.trim() };
	if (input.accountSuffix) body.accountSuffix = input.accountSuffix.trim();
	if (input.phone) body.phone = input.phone.trim();
	if (input.settlementAccount) body.settlementAccount = input.settlementAccount;

	// Same attempt + same details => same key, so retries are safe and never double-charge credits.
	// The details are part of the hash because reusing a key with a different body is a 409.
	const idempotencyKey =
		'ephi-' + createHash('sha256').update(JSON.stringify([input.attempt, body])).digest('hex').slice(0, 40);
	const waitMs = input.bank === 'telebirr' ? 8000 : 5000;

	// A slow bank may answer 202 (queued). Re-posting with the same key returns the result once ready.
	for (let round = 0; round < 3; round++) {
		let res: Response;
		let json: ApiResponse;
		try {
			res = await fetch(`${BASE_URL}/api/verify?waitMs=${waitMs}`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'x-api-key': VERIFY_ET_API_KEY!,
					'Idempotency-Key': idempotencyKey
				},
				body: JSON.stringify(body),
				signal: AbortSignal.timeout(waitMs + 7000)
			});
			json = (await res.json().catch(() => ({}))) as ApiResponse;
		} catch (err) {
			console.error('[verify.et] request failed', err);
			return unavailable();
		}

		const log = {
			bank: input.bank,
			http: res.status,
			requestId: json.requestId ?? json.verification?.requestId,
			xRequestId: res.headers.get('x-request-id'),
			code: json.error?.code
		};

		if (res.status === 202) {
			await sleep(Math.min(json.links?.pollAfterMs ?? 1500, 3000));
			continue;
		}

		// Busy or rate limited: wait as told if it's short, otherwise let the buyer retry.
		if ((res.status === 429 || res.status === 503) && round < 2) {
			const seconds = Number(res.headers.get('retry-after') ?? 2);
			if (seconds <= 5) {
				await sleep(Math.max(seconds, 1) * 1000);
				continue;
			}
		}

		if (res.status === 422 || res.status === 400) {
			return {
				ok: false,
				kind: 'invalid',
				finished: true,
				message: json.message || 'Those details don’t look right for this bank. Please check and try again.'
			};
		}

		if (!res.ok) {
			// 401/403 = API key, 402 = out of credits: ours to fix. 429/5xx are temporary.
			console.error('[verify.et]', log, json.message);
			return unavailable();
		}

		const row = json.data?.[0];
		const verified = (json.verification?.verified ?? row?.verified) === true;
		if (!row || !verified || (row.status && row.status !== 'success')) {
			const problem = row?.error ?? json.error;
			console.warn('[verify.et] not verified', { ...log, status: row?.status, code: problem?.code });
			// The provider timed out or was down: that says nothing about the buyer's payment.
			if (problem?.retryable) return { ...unavailable(), finished: true };
			return { ok: false, kind: 'not_verified', finished: true, message: NOT_FOUND };
		}

		return {
			ok: true,
			payment: {
				bank: row.bank ?? input.bank,
				amount: Number(row.amount),
				currency: row.currency ?? 'ETB',
				senderName: row.senderName ?? undefined,
				receiverName: row.receiverName ?? undefined,
				receiverAccount: row.receiverAccount ?? undefined,
				referenceNumber: row.referenceNumber ?? undefined,
				receiptNumber: row.receiptNumber ?? undefined,
				timestamp: row.timestamp ?? undefined,
				settlementMatched: readMatch(row.settlementAccountMatch),
				confirmedBefore: row.confirmationHistory?.confirmedBefore === true || undefined,
				requestId: json.requestId
			}
		};
	}

	return {
		ok: false,
		kind: 'pending',
		message: 'The payment check is taking longer than usual. Your details are saved here: wait a few seconds and press verify again.'
	};
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * `matched: false` also covers "the receipt has no receiver" and "ambiguous", which prove nothing.
 * Only an actual mismatch counts as "paid to someone else".
 */
function readMatch(match?: { matched?: boolean; ambiguous?: boolean; reason?: string }): boolean | null {
	if (match?.matched === true && !match.ambiguous) return true;
	if (match?.reason === 'candidate_account_mismatch' && !match.ambiguous) return false;
	return null;
}

function unavailable() {
	return {
		ok: false as const,
		kind: 'unavailable' as const,
		message: 'Payment checking is temporarily unavailable. Your money is safe; please try again in a minute.'
	};
}

/** Dev only: references starting with TEST pass. TEST12000 pays 12,000; plain TEST pays the full price. */
function mockVerify(input: VerifyInput, price: number): VerifyResult {
	const ref = input.reference.trim().toUpperCase();
	if (!ref.startsWith('TEST')) {
		return { ok: false, kind: 'not_verified', message: '[mock] Only references starting with TEST pass in mock mode.' };
	}
	const amount = Number(ref.slice(4).replace(/\D/g, '')) || price;
	return {
		ok: true,
		payment: {
			bank: input.bank,
			amount,
			currency: 'ETB',
			senderName: 'Test Buyer',
			receiverName: 'Ephrata',
			referenceNumber: ref,
			timestamp: new Date().toISOString(),
			settlementMatched: true,
			requestId: 'mock-' + Date.now()
		}
	};
}
