import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import CityFromQuery from '@/components/explorer/CityFromQuery';
import { parseGitHubLogin } from '@/lib/github/username';
import { snapshotLogins } from '@/lib/data/snapshots';

type P = { params: Promise<{ username: string }> };
/** Only the static build lists pages up front: one for every saved snapshot. The server renders any name on demand. */
export function generateStaticParams() { return process.env.GITOPOLIS_STATIC === '1' ? snapshotLogins().map((username) => ({ username })) : []; }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const login = parseGitHubLogin(decodeURIComponent((await params).username)); if (!login) return { title: 'City not found' };
  const title = `${login}’s city`, description = `Walk through ${login}’s year on GitHub as a living 3D city.`, image = process.env.GITOPOLIS_STATIC === '1' ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/og.png` : `/api/og?user=${login}`;
  return { title, description, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] } };
}
export default async function Page({ params }: P) {
  const login = parseGitHubLogin(decodeURIComponent((await params).username)); if (!login) notFound();
  return <Suspense><CityFromQuery user={login} /></Suspense>;
}
