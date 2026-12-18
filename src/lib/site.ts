/**
 * Starting values for the artist's details and payment accounts.
 * Once something is saved in /studio, the saved values are used instead of these.
 */

export interface Site {
	name: string;
	tagline: string;
	email: string;
	/** Optional: shown in the footer and on the About page when set. */
	phone: string;
	instagram: string;
	tiktok: string;
	location: string;
	portrait: string;
	/** First paragraph of the home page. */
	intro: string;
	/** Quote on the home page. Words between *stars* are highlighted. */
	quote: string;
	aboutLead: string;
	/** Blank lines separate paragraphs. */
	aboutBody: string;
	medium: string;
	commissions: string;
}

/** A payment older than this is not accepted for a new order. */
export const maxPaymentAgeDays = 14;

export const defaultSite: Site = {
	name: 'Ephrata',
	tagline: 'Original paintings',
	email: 'ephratafesseha16@gmail.com',
	phone: '',
	instagram: 'https://www.instagram.com/ephrata.fesseha',
	tiktok: 'https://www.tiktok.com/@ephratafesseha',
	location: 'Addis Ababa, Ethiopia',
	portrait: '/img/portrait.webp',
	intro:
		'I paint faces, animals and feeling — loud colour, quiet detail. Every piece here is an original, sold directly from my studio.',
	quote: 'I want people to feel something before they understand it. The colour comes first — the meaning *catches up later.*',
	aboutLead:
		'I’m a painter based in Addis Ababa. I work mostly in acrylic, building bold colour fields around faces and animals that I render slowly and carefully.',
	aboutBody:
		'My paintings start with a feeling rather than a plan — a laugh, a stillness, the way people lean into each other. I let the background stay loose and fast, and spend my time on the eyes, the mouth, the small turn of a head. Gold leaf, drips and texture are part of the vocabulary; so is restraint.\n\nEvery piece on this site is an original, signed and sold directly by me. If something here speaks to you but has already found a home, I also take a small number of commissions each year.',
	medium: 'Acrylic, gold leaf, mixed media',
	commissions: 'Open — a few each year'
};

export type BankCode = 'cbe' | 'telebirr' | 'boa' | 'cbebirr' | 'dashen' | 'awash' | 'mpesa';

export interface PaymentMethod {
	bank: BankCode;
	label: string;
	/** Name the money should arrive under. Also used to check the receipt. */
	accountName: string;
	/** Account number or phone the buyer sends to. Also sent to verify.et as settlementAccount. */
	account: string;
	/** What the buyer should paste after paying. */
	referenceLabel: string;
	referenceHint: string;
	/** Extra field some banks need to find the receipt. */
	extra?: { name: 'accountSuffix' | 'phone'; label: string; hint: string };
}

// Only list accounts you really own: buyers send real money to whatever is shown here.
export const paymentMethods: PaymentMethod[] = [
	{
		bank: 'telebirr',
		label: 'telebirr',
		accountName: 'Ephrata Fesseha',
		account: '0964603718',
		referenceLabel: 'Transaction number',
		referenceHint: 'The 10-character number in your telebirr SMS, e.g. CJK1ABC2DE. You can also paste the whole SMS.'
	},
	{
		bank: 'cbe',
		label: 'CBE',
		accountName: 'Ephrata Fesseha',
		account: '1000320590818',
		referenceLabel: 'Receipt link or transaction ID',
		referenceHint: 'Paste the receipt link from your CBE SMS, the whole SMS, or the ID starting with FT.'
	}
];
