'use client';
import Link from 'next/link';
import Paper from '@/components/shared/Paper';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <Paper title="A crane fell over"><p className="text-lg">This page stopped working. Your settings are safe.</p><div className="mt-5 flex flex-wrap gap-3 pb-2"><button className="plot plot-go" onClick={reset}>Try again</button><Link href="/" className="plot plot-dim">Go home</Link></div></Paper>; }
