export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { fetchLanguages } from '@/lib/github/public';
import { cached, handler } from '@/lib/server/http';
import { requireLogin } from '@/lib/server/service';

export const GET = handler(async (req) => {
  const login = requireLogin(new URL(req.url).searchParams.get('user'));
  return cached({ login, languages: await fetchLanguages(login, { token: process.env.GITHUB_TOKEN }), note: 'Languages describe repositories. They are never tied to a day.' });
}, { name: 'repositories' });
