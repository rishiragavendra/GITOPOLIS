'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Telescope } from 'lucide-react';
import { useMemo, useState } from 'react';
import Explorer from '@/components/explorer/Explorer';
import Paper from '@/components/shared/Paper';
import { readAdmin, signIn, signOut } from '@/lib/admin';
import { levelDataset } from '@/lib/data/synthetic';
import { LEVELS, TYPE_NAMES } from '@/lib/scoring/levels';

/** Owner tool: every civilization, one press away. */
function Deck({ onLeave }: { onLeave: () => void }) {
  const [level, setLevel] = useState(12), data = useMemo(() => levelDataset(level), [level]);
  return <Explorer dataset={data} title={`Preview of level ${level}`} lead={{ name: 'Levels', icon: Telescope, node: (
    <div><h2 className="text-[26px]">Observatory</h2><p className="mt-1 text-[15px]">Step into any civilization in either world. These are synthetic previews.</p>
      {[0, 1, 2, 3].map((t) => <section key={t} className="mt-4"><h3 className="text-lg">{TYPE_NAMES[t as 0]}</h3><div className="mt-2 grid gap-3">{LEVELS.filter((l) => l.type === t).map((l) => <button key={l.level} className="plot plot-sm justify-start! plot-dim text-left" aria-pressed={level === l.level} onClick={() => setLevel(l.level)}><span className="num w-6 shrink-0">{l.level}</span>{l.name}</button>)}</div></section>)}
      <button className="quiet mt-5 text-sm underline" onClick={onLeave}>Sign out</button></div>) }} />;
}

export default function Observatory() {
  const client = useQueryClient(), s = useQuery({ queryKey: ['admin'], queryFn: readAdmin, staleTime: 60_000 }), [email, setEmail] = useState(''), [pass, setPass] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), refresh = () => client.invalidateQueries({ queryKey: ['admin'] });
  if (s.data?.admin) return <Deck onLeave={() => void signOut().then(refresh)} />;
  const m = s.data?.methods;
  return (
    <Paper title="Observatory">
      <div className="max-w-md"><h2 className="text-3xl">Owner sign-in</h2><p className="mt-2">The owner of this Gitopolis can visit any of the twelve civilizations here. Everyone can experiment freely in the laboratory.</p>
        {s.isPending ? <div className="digging mt-6 h-3 rounded" /> : <>
          {s.data?.email && <p className="mt-4 font-bold">You are signed in, but this address is not an administrator. <button className="underline" onClick={() => void signOut().then(refresh)}>Sign out</button></p>}
          {m?.google && <a className="plot plot-sun mt-5" href="/api/auth/google/start">Continue with Google</a>}
          {m?.passcode && <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); setBusy(true); setErr(''); void signIn(email, pass).then((r) => { setBusy(false); if (r) setErr(r); else void refresh(); }, () => { setBusy(false); setErr('Sign-in failed. Try again.'); }); }}><label className="block text-sm font-bold">Email<input className="field mt-1" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label><label className="block text-sm font-bold">Passcode<input className="field mt-1" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} /></label><button className="plot plot-go" disabled={busy}>{busy ? 'Checking' : 'Sign in'}</button>{err && <p role="alert" className="font-bold text-accent">{err}</p>}</form>}
          {m && !m.google && !m.passcode && <p className="mt-5 font-bold">Sign-in is not set up on this copy yet. The README explains how to turn it on.</p>}
        </>}
      </div>
    </Paper>
  );
}
