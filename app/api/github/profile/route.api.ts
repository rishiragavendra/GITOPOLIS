export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { fetchProfile } from '@/lib/github/public';
import { cached, handler } from '@/lib/server/http';
import { requireLogin } from '@/lib/server/service';

export const GET = handler(async (req) => {
  const login = requireLogin(new URL(req.url).searchParams.get('user'));
  return cached(await fetchProfile(login, { token: process.env.GITHUB_TOKEN }));
}, { name: 'profile' });
