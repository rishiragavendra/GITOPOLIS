export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { analyse } from '@/lib/analyse';
import { cached, handler } from '@/lib/server/http';
import { getDataset } from '@/lib/server/service';

export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const pair = await Promise.all([getDataset(q, 'a'), getDataset(q, 'b')]);
  return cached({ cities: pair.map((data) => { const { score, civ } = analyse(data); return { data, score, civilization: civ }; }) });
}, { name: 'compare', limit: 20 });
