export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { analyse } from '@/lib/analyse';
import { cached, handler } from '@/lib/server/http';
import { getDataset } from '@/lib/server/service';

export const GET = handler(async (req) => {
  const data = await getDataset(new URL(req.url).searchParams);
  const { score, civ, achievements } = analyse(data);
  return cached({ login: data.profile.login, source: data.source, range: data.range, total: data.total, score, civilization: civ, achievements, fetchedAt: data.fetchedAt });
}, { name: 'civilization' });
