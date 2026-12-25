import type { Metadata } from 'next';
import { Suspense } from 'react';
import CityFromQuery from '@/components/explorer/CityFromQuery';

export const metadata: Metadata = { title: 'City' };
export default function Page() { return <Suspense><CityFromQuery /></Suspense>; }
