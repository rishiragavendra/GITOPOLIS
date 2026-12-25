export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { cached, handler } from '@/lib/server/http';
import { getDataset } from '@/lib/server/service';

export const GET = handler(async (req) => {
  const data = await getDataset(new URL(req.url).searchParams);
  return cached({ login: data.profile.login, source: data.source, years: data.history.map(({ days, ...y }) => ({ ...y, observedDays: days?.length ?? 0 })) });
}, { name: 'history' });
