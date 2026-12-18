import { storageKind } from '#lib/server/db.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = () => ({ storage: storageKind });
