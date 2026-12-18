import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => (value && value.trim() ? value.trim() : undefined);

export const variables = defineEnvVars({
	VERIFY_ET_API_KEY: {
		description:
			'verify.et API key (starts with VERIFY_BANK_ET_). Needs the verification:write permission. Server-side only.',
		schema: optional
	},
	VERIFY_ET_MOCK: {
		description:
			'Set to "true" to fake payment verification while developing. Receipt references starting with TEST are accepted. Ignored in production.',
		schema: (value) => value === 'true'
	},
	ORDERS_FILE: {
		description: 'Where orders are stored (JSON). Defaults to data/orders.json.',
		schema: (value) => optional(value) ?? 'data/orders.json'
	},
	MONGODB_URI: {
		description: 'MongoDB connection string (mongodb+srv://…). Stores orders when set; required on Vercel, which has no permanent disk.',
		schema: optional
	},
	MONGODB_DB: {
		description: 'Database name for orders. Defaults to "ephrata".',
		schema: (value) => optional(value) ?? 'ephrata'
	},
	VERCEL: {
		description: 'Set to "1" by Vercel at runtime. Used to refuse the file store there, since files don’t persist.',
		schema: (value) => value === '1'
	},
	ADMIN_PASSWORD: {
		description:
			'Password for the /studio login. Leave unset to disable the studio. Changing it signs everyone out.',
		schema: optional
	}
});
