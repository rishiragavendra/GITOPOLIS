import type { Metadata } from 'next';
import { Suspense } from 'react';
import Compare from '@/components/pages/Compare';
export const metadata: Metadata = { title: 'Compare' };
export default function Page() { return <Suspense><Compare /></Suspense>; }
