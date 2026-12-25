// Dev tool: node scripts/shot.mjs <outDir> <name>=<path> ... [--size=1440x900] [--wait=2500]
import { chromium } from '@playwright/test';
const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const [width, height] = opt('size', '1440x900').split('x').map(Number), base = opt('base', 'http://localhost:3000'), out = args[0];
const browser = await chromium.launch({ channel: process.env.SHOT_CHANNEL ?? 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
await Promise.all(args.slice(1).filter((a) => !a.startsWith('--')).map(async (a) => {
  const i = a.indexOf('='), name = a.slice(0, i), page = await browser.newPage({ viewport: { width, height } }), errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || /THREE|WebGL/.test(m.text())) errs.push(m.text().slice(0, 700)); }); page.on('pageerror', (e) => errs.push(String(e.stack ?? e).slice(0, 700)));
  await page.goto(base + a.slice(i + 1), { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 25000 }).catch(() => errs.push('no ready'));
  await page.waitForTimeout(+opt('wait', 2500));
  await page.screenshot({ path: `${out}/${name}.png` }); console.log(name, errs.slice(0, 4).join('\n') || 'ok'); await page.close();
}));
await browser.close();
