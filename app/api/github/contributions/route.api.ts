export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { cached, handler } from '@/lib/server/http';
import { getDataset } from '@/lib/server/service';

/** The full dataset the 3D world is built from. */
export const GET = handler(async (req) => cached(await getDataset(new URL(req.url).searchParams)), { name: 'contributions' });
