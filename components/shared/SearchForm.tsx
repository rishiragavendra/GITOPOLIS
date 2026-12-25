'use client';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { GitHubError } from '@/lib/github/errors';
import { parseGitHubLogin } from '@/lib/github/username';
import { cityPath } from '@/lib/site';

export default function SearchForm({ cta = 'Build my city' }: { cta?: string }) {
  const router = useRouter(), id = useId(), [v, setV] = useState(''), [err, setErr] = useState('');
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); const l = parseGitHubLogin(v); if (l) router.push(cityPath(l)); else setErr(v.trim() ? new GitHubError('invalid_username').message : 'Enter a GitHub username first.'); }}>
      <label htmlFor={id} className="mb-1.5 inline-block font-black">GitHub username or profile link</label>
      <div className="flex gap-2.5 max-sm:flex-col"><input id={id} className="field" value={v} onChange={(e) => { setV(e.target.value); setErr(''); }} placeholder="github.com/octocat" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!err} aria-describedby={err ? `${id}e` : undefined} /><button className="plot plot-go shrink-0">{cta}</button></div>
      {err && <p id={`${id}e`} role="alert" className="mt-3 text-sm font-bold text-accent">{err}</p>}
    </form>
  );
}
