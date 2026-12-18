import type { Site } from './site.ts';

// TODO: adjust answers to how you actually work.
export const faq = (site: Site) => [
	{
		q: 'How does paying work?',
		a: 'At checkout you’ll see my telebirr and CBE details. Send the amount from your own app, then paste the transaction number or receipt link from the SMS. It’s checked in seconds through verify.et, and the painting is reserved for you straight away.'
	},
	{
		q: 'Is my payment safe?',
		a: 'This site never asks for card numbers or passwords — you pay from your own app, to an account in my name. The reference you paste is only used to confirm the transfer arrived.'
	},
	{
		q: 'How is the painting delivered?',
		a: 'Within Addis Ababa I deliver by hand, wrapped and protected. For other cities or abroad we’ll arrange a courier together after your order — I’ll contact you within a day.'
	},
	{
		q: 'Are the paintings framed?',
		a: 'Most are sold as stretched canvas, ready to hang with the edges painted. Pieces sold framed say so in their details. I’m happy to recommend a framer.'
	},
	{
		q: 'Do you take commissions?',
		a: `Yes, a few each year. Email ${site.email} with what you have in mind — subject, size and where it will hang — and I’ll reply with ideas and a price.`
	},
	{
		q: 'What if I paid but the piece just sold?',
		a: 'If two people pay at the same moment, the second payment is recorded and refunded in full. You’ll be told on screen and I’ll contact you the same day.'
	}
];
