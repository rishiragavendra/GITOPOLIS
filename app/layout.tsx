import type { Metadata, Viewport } from 'next';
import { Bagel_Fat_One, Dela_Gothic_One, Zen_Maru_Gothic } from 'next/font/google';
import Providers from '@/components/shared/Providers';
import './globals.css';

const terra = Bagel_Fat_One({ weight: '400', subsets: ['latin'], variable: '--font-terra', display: 'swap' });
const sakura = Dela_Gothic_One({ weight: '400', subsets: ['latin'], variable: '--font-sakura', display: 'swap' });
const zen = Zen_Maru_Gothic({ weight: ['500', '700', '900'], subsets: ['latin'], variable: '--font-zen', display: 'swap' });
/** Static hosting cannot send headers, so the policy travels in the page there. */
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://avatars.githubusercontent.com; connect-src 'self' https://api.github.com https://avatars.githubusercontent.com; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: { default: 'Gitopolis: your GitHub year as a living city', template: '%s | Gitopolis' },
  description: 'Every commit builds your world. Every day shapes your civilization. Turn a GitHub year into a 3D city that rewards steady habits.',
  openGraph: { type: 'website', siteName: 'Gitopolis', images: [{ url: `${base}/og.png`, width: 1200, height: 630, alt: 'A miniature 3D city on a floating slab of earth' }] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#6ec8ef' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-theme="terra" className={`${terra.variable} ${sakura.variable} ${zen.variable}`} suppressHydrationWarning>{process.env.GITOPOLIS_STATIC === '1' && <head><meta httpEquiv="Content-Security-Policy" content={csp} /></head>}<body><Providers>{children}</Providers></body></html>;
}
