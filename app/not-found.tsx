import Link from 'next/link';
import Paper from '@/components/shared/Paper';
export default function NotFound() { return <Paper title="Uncharted land"><div data-notfound><p className="text-lg">Nothing has been built at this address.</p><div className="mt-5 flex flex-wrap gap-3 pb-2"><Link href="/" className="plot plot-go">Build a city</Link><Link href="/laboratory" className="plot plot-dim">Visit the laboratory</Link></div></div></Paper>; }
