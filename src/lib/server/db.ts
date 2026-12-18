import { MongoClient, type Db } from 'mongodb';
import { MONGODB_DB, MONGODB_URI, VERCEL } from '$app/env/private';

/**
 * Where everything saved lives (orders, listings, details, uploaded images):
 * - MongoDB, when MONGODB_URI is set (required on Vercel, which has no permanent disk)
 * - otherwise files on disk next to ORDERS_FILE, fine on a VPS or any host with a volume
 */
export type StorageKind = 'mongodb' | 'file' | 'unavailable';

export const storageKind: StorageKind = MONGODB_URI ? 'mongodb' : VERCEL ? 'unavailable' : 'file';

// One client per server process; it connects on first use and pools connections.
export const db: Db | null = MONGODB_URI
	? new MongoClient(MONGODB_URI, {
			maxPoolSize: 5,
			maxIdleTimeMS: 60_000,
			serverSelectionTimeoutMS: 8000,
			connectTimeoutMS: 8000,
			socketTimeoutMS: 10_000, // a stalled database must not hang the page
			ignoreUndefined: true
		}).db(MONGODB_DB)
	: null;
