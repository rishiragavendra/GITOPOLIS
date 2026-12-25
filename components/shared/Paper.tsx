import type { ReactNode } from 'react';
import Link from 'next/link';
import { Brand, ThemeSwitch } from './ui';

/** Reading pages: one wide slab resting on the sky. */
export default function Paper({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-h-svh bg-sky px-3 pb-16 md:px-6"><header className="mx-auto flex max-w-5xl items-start justify-between gap-3 py-4"><div className="slab-thin px-3 py-1.5"><Brand /></div><div className="flex gap-2"><Link href="/" className="plot plot-sm max-sm:hidden">Build a city</Link><ThemeSwitch compact /></div></header><main className="mx-auto max-w-5xl pt-8"><h1 className="carved mb-10 text-[clamp(2.4rem,6vw,4.6rem)]">{title}</h1><div className="slab p-5 md:p-10">{children}</div></main></div>;
}
