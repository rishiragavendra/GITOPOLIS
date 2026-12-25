import type { Metadata } from 'next';
import Observatory from '@/components/pages/Observatory';
export const metadata: Metadata = { title: 'Observatory', robots: { index: false } };
export default function Page() { return <Observatory />; }
