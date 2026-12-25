import type { Metadata } from 'next';
import Paper from '@/components/shared/Paper';
import Settings from '@/components/pages/Settings';
export const metadata: Metadata = { title: 'Settings' };
export default function Page() { return <Paper title="Settings"><Settings /></Paper>; }
