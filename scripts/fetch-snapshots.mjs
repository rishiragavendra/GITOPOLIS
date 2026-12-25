// Saves exact contribution calendars for the names in config/showcase.json, for static hosting.
// Needs GITHUB_TOKEN. In GitHub Actions the built-in token is enough.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN: skipping snapshots. The site falls back to public GitHub search.'); process.exit(0); }
const { logins } = JSON.parse(readFileSync('config/showcase.json', 'utf8')), now = new Date(), thisYear = now.getUTCFullYear();
const gql = async (query, variables) => {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'gitopolis' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(20_000) });
  const b = await r.json(); if (!r.ok || b.errors) throw new Error(`GitHub answered ${r.status}: ${b.errors?.[0]?.message ?? b.message}`); return b.data.user;
};
mkdirSync('public/snapshots', { recursive: true });
let failed = 0;
for (const login of logins) {
  if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(login)) { console.error(`Skipped invalid name: ${login}`); continue; }
  try {
    const u = await gql('query($l:String!){user(login:$l){login name avatarUrl(size:256) bio url createdAt followers{totalCount} following{totalCount} repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){totalCount nodes{primaryLanguage{name color}}}}}', { l: login });
    const first = Math.max(+u.createdAt.slice(0, 4), thisYear - 11), years = {}, restricted = {};
    for (let y = first; y <= thisYear; y++) {
      const c = (await gql('query($l:String!,$f:DateTime!,$t:DateTime!){user(login:$l){contributionsCollection(from:$f,to:$t){restrictedContributionsCount contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}', { l: login, f: `${y}-01-01T00:00:00Z`, t: `${y}-12-31T23:59:59Z` })).contributionsCollection;
      const today = now.toISOString().slice(0, 10), days = c.contributionCalendar.weeks.flatMap((w) => w.contributionDays).filter((d) => d.date.startsWith(`${y}-`) && d.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1));
      years[y] = days.map((d) => d.contributionCount); restricted[y] = c.restrictedContributionsCount;
    }
    const langs = new Map(); for (const { primaryLanguage: l } of u.repositories.nodes) if (l) { const e = langs.get(l.name) ?? { name: l.name, color: l.color ?? '#8b9a8f', repos: 0 }; e.repos++; langs.set(l.name, e); }
    writeFileSync(`public/snapshots/${u.login.toLowerCase()}.json`, JSON.stringify({ profile: { login: u.login, name: u.name, avatarUrl: u.avatarUrl, bio: u.bio, url: u.url, createdAt: u.createdAt, publicRepos: u.repositories.totalCount, followers: u.followers.totalCount, following: u.following.totalCount }, languages: [...langs.values()].sort((a, b) => b.repos - a.repos).slice(0, 8), years, restricted, fetchedAt: now.toISOString() }));
    console.log(`${u.login}: ${Object.entries(years).map(([y, c]) => `${y} ${c.reduce((a, b) => a + b, 0)}`).join(', ')}`);
  } catch (e) { failed++; console.error(`${login}: ${e.message}`); }
}
if (failed) console.log(`${failed} snapshot(s) missing. Those cities fall back to public GitHub search.`);
