// Static build for GitHub Pages, written to ./out
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '/GITOPOLIS';
rmSync('.next', { recursive: true, force: true });
const r = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit', env: { ...process.env, GITOPOLIS_STATIC: '1', NEXT_PUBLIC_STATIC: '1', NEXT_PUBLIC_BASE_PATH: base, NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:4000' } });
if (r.status) process.exit(r.status);
writeFileSync('out/.nojekyll', '');
