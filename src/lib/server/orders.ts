import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { MongoServerError, type Collection, type Db } from 'mongodb';
import { ORDERS_FILE } from '$app/env/private';
import { db, storageKind } from './db.ts';
import type { VerifiedPayment } from './verify';

/**
 * Where orders live:
 * - MongoDB, when MONGODB_URI is set (required on Vercel, which has no permanent disk)
 * - otherwise one JSON file on disk (ORDERS_FILE), fine on a VPS or any host with a volume
 * On Vercel without MongoDB, storage reports "unavailable" and checkout stays closed,
 * so nobody pays for an order that can't be saved.
 */

export type OrderStatus = 'paid' | 'refund_due';

export interface Order {
	id: string;
	createdAt: string;
	status: OrderStatus;
	artwork: { slug: string; title: string; price: number };
	buyer: { name: string; email: string; phone: string; address: string; note?: string };
	payment: VerifiedPayment & { submittedReference: string };
	/** Set when a check couldn't be completed automatically and the artist should look. */
	review?: string;
}

export type NewOrder = Omit<Order, 'id' | 'createdAt' | 'status'>;
export type RecordResult = { order: Order; duplicate: false } | { order: Order | null; duplicate: true };

interface Store {
	list(): Promise<Order[]>;
	get(id: string): Promise<Order | undefined>;
	soldSlugs(): Promise<Set<string>>;
	usedRefs(refs: string[]): Promise<boolean>;
	record(input: NewOrder): Promise<RecordResult>;
}

export const normalizeRef = (ref: string) => ref.trim().toUpperCase().replace(/\s+/g, '');

function refsOf(order: Pick<Order, 'payment'>) {
	const p = order.payment;
	return [...new Set([p.submittedReference, p.referenceNumber, p.receiptNumber].filter((r): r is string => !!r).map(normalizeRef))];
}

const newest = (a: Order, b: Order) => b.createdAt.localeCompare(a.createdAt);

// --- MongoDB --------------------------------------------------------------

/** An order as stored: `refs` holds every reference of its receipt, normalized. */
type OrderDoc = Omit<Order, 'id'> & { _id: string; refs: string[] };

function mongoStore(db: Db): Store {
	const orders: Collection<OrderDoc> = db.collection('orders');

	// These indexes are what stop a receipt being used twice or a painting being sold twice,
	// so nothing is written until they exist.
	let indexes: Promise<unknown> | undefined;
	function ready() {
		indexes ??= orders
			.createIndexes([
				{ key: { refs: 1 }, name: 'receipt_once', unique: true },
				{ key: { 'artwork.slug': 1 }, name: 'sold_once', unique: true, partialFilterExpression: { status: 'paid' } }
			])
			.catch((err) => {
				indexes = undefined; // try again next time
				throw err;
			});
		return indexes;
	}

	const toOrder = ({ _id, refs, ...rest }: OrderDoc): Order => ({ id: _id, ...rest });
	const clashOn = (err: unknown, field: string) =>
		err instanceof MongoServerError && err.code === 11000 && field in (err.keyPattern ?? {});

	return {
		async list() {
			return (await orders.find().sort({ createdAt: -1 }).toArray()).map(toOrder);
		},
		async get(id) {
			const doc = await orders.findOne({ _id: id });
			return doc ? toOrder(doc) : undefined;
		},
		async soldSlugs() {
			return new Set(await orders.distinct('artwork.slug', { status: 'paid' }));
		},
		async usedRefs(refs) {
			return !!refs.length && !!(await orders.findOne({ refs: { $in: refs } }, { projection: { _id: 1 } }));
		},
		async record(input) {
			await ready();
			const refs = refsOf(input);
			const order: Order = { ...input, id: randomUUID(), createdAt: new Date().toISOString(), status: 'paid' };

			// Each insert is atomic: it either claims the receipt and the painting together, or neither.
			for (const status of ['paid', 'refund_due'] as const) {
				order.status = status;
				const { id, ...rest } = order;
				try {
					await orders.insertOne({ _id: id, ...rest, refs });
					return { order, duplicate: false };
				} catch (err) {
					if (clashOn(err, 'refs')) {
						const other = await orders.findOne({ refs: { $in: refs } });
						return { order: other ? toOrder(other) : null, duplicate: true };
					}
					// Another buyer paid for this painting first: save it again as a refund.
					if (status === 'paid' && clashOn(err, 'artwork.slug')) continue;
					throw err;
				}
			}
			throw new Error('unreachable');
		}
	};
}

// --- JSON file ------------------------------------------------------------

function fileStore(path: string): Store {
	const file = resolve(path);
	let queue: Promise<unknown> = Promise.resolve();

	async function readAll(): Promise<Order[]> {
		try {
			return JSON.parse(await readFile(file, 'utf8')) as Order[];
		} catch (err: any) {
			if (err?.code === 'ENOENT') return [];
			throw err;
		}
	}

	async function writeAll(orders: Order[]) {
		await mkdir(dirname(file), { recursive: true });
		const tmp = file + '.tmp';
		await writeFile(tmp, JSON.stringify(orders, null, '\t'));
		await rename(tmp, file);
	}

	// one write at a time, so two checkouts can't clobber each other
	function exclusive<T>(fn: () => Promise<T>): Promise<T> {
		const run = queue.then(fn, fn);
		queue = run.catch(() => {});
		return run;
	}

	return {
		async list() {
			return (await readAll()).sort(newest);
		},
		async get(id) {
			return (await readAll()).find((o) => o.id === id);
		},
		async soldSlugs() {
			return new Set((await readAll()).filter((o) => o.status === 'paid').map((o) => o.artwork.slug));
		},
		async usedRefs(refs) {
			return (await readAll()).some((o) => refsOf(o).some((r) => refs.includes(r)));
		},
		record(input) {
			return exclusive(async () => {
				const orders = await readAll();
				const refs = refsOf(input);
				const existing = orders.find((o) => refsOf(o).some((r) => refs.includes(r)));
				if (existing) return { order: existing, duplicate: true as const };

				const taken = orders.some((o) => o.status === 'paid' && o.artwork.slug === input.artwork.slug);
				const order: Order = {
					...input,
					id: randomUUID(),
					createdAt: new Date().toISOString(),
					status: taken ? 'refund_due' : 'paid'
				};
				orders.push(order);
				await writeAll(orders);
				return { order, duplicate: false as const };
			});
		}
	};
}

// --- pick one ---------------------------------------------------------------

export { storageKind };

const store: Store | null = db ? mongoStore(db) : storageKind === 'file' ? fileStore(ORDERS_FILE) : null;

if (storageKind === 'unavailable') {
	console.error('[orders] Running on Vercel without a database — checkout is disabled. Set MONGODB_URI.');
}

export async function listOrders() {
	return store ? store.list() : [];
}

export async function getOrder(id: string) {
	return store?.get(id);
}

export async function soldSlugs() {
	if (!store) return new Set<string>();
	try {
		return await store.soldSlugs();
	} catch (err) {
		// never take the whole site down because the order store hiccuped
		console.error('[orders] could not read sold pieces', err);
		return new Set<string>();
	}
}

export async function isReferenceUsed(...refs: (string | undefined)[]) {
	if (!store) return false;
	return store.usedRefs(refs.filter((r): r is string => !!r).map(normalizeRef));
}

/**
 * Records a verified payment. If the receipt was already used, returns the earlier
 * order (duplicate: true). If someone else bought the piece a moment earlier, the
 * order is saved as refund_due so the artist can return the money.
 */
export async function recordOrder(input: NewOrder): Promise<RecordResult> {
	if (!store) throw new Error('Order storage is not configured');
	return store.record(input);
}
