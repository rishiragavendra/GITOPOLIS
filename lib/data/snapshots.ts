import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
/** Build-time only. */
export function snapshotLogins(): string[] {
  const dir = path.join(process.cwd(), 'public', 'snapshots');
  const list = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
  return list.length ? list : ['octocat']; // a static export needs at least one page
}
