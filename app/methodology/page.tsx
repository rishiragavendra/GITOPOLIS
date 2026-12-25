import type { Metadata } from 'next';
import Paper from '@/components/shared/Paper';
import { LEVELS, SUSTAINED_SCORE, TYPE_NAMES } from '@/lib/scoring/levels';
import { METRICS, type MetricId, WEIGHTS } from '@/lib/scoring/score';
import { TIERS } from '@/lib/scoring/tiers';

export const metadata: Metadata = { title: 'How it works' };
const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-12 mb-3 text-3xl first:mt-0">{children}</h2>;
export default function Page() {
  return (
    <Paper title="How it works">
      <div className="[&_p]:max-w-[68ch] [&_p]:mt-3">
        <H>One rule above the others</H>
        <p>Contribution count decides how tall a single day stands. Consistency decides everything around it: bridges, railway, parks, research, energy and the level itself. A thousand contributions in three days makes three towers in a field. The same thousand across two hundred days makes a civilization.</p>
        <H>What a day builds</H>
        <div className="scroll"><table className="w-full min-w-[480px] text-left"><thead><tr><th className="py-2">Contributions</th><th>In Terra</th><th>In Sakura</th></tr></thead><tbody>{TIERS.map((t) => <tr key={t.tier} className="border-t-2 border-dim"><td className="num py-2 font-black">{t.max === Infinity ? `${t.min} or more` : t.min === t.max ? t.min : `${t.min} to ${t.max}`}</td><td>{t.terra}</td><td>{t.sakura}</td></tr>)}</tbody></table></div>
        <p>Height grows with the logarithm of the count and stops at 250, so one enormous day never breaks the skyline.</p>
        <H>The civilization score</H>
        <dl>{(Object.keys(WEIGHTS) as MetricId[]).map((id) => <div key={id} className="grid gap-x-6 border-t-2 border-dim py-3 md:grid-cols-[210px_90px_1fr]"><dt className="font-black">{METRICS[id].label}</dt><dd className="num font-bold">{WEIGHTS[id] * 100} points</dd><dd>{METRICS[id].how}</dd></div>)}</dl>
        <p>Coming back after a break of two weeks or more adds up to three points. Days that have not happened yet are never counted, and a score is marked provisional until sixty days have passed.</p>
        <H>The twelve levels</H>
        <p>The scale borrows its shape from Kardashev’s idea of civilization types. It is a game, not a measurement. A year is sustained when its score reaches {SUSTAINED_SCORE}.</p>
        <div className="scroll mt-4"><table className="num w-full min-w-[760px] text-left text-[15px]"><thead><tr><th className="py-2">Level</th><th>Name</th><th>Score</th><th>Active days</th><th>Months</th><th>Sustained years</th><th>Raises</th></tr></thead><tbody>{LEVELS.map((l, i) => <tr key={l.level} className={`border-dim ${i && LEVELS[i - 1].type !== l.type ? 'border-t-[6px]' : 'border-t-2'}`}><td className="py-2 font-black">{l.level}</td><td className="pr-3">{l.name}<span className="block text-[13px] text-soft">{TYPE_NAMES[l.type]}</span></td><td>{l.score}</td><td>{l.activeDays}</td><td>{l.activeMonths}</td><td>{l.sustainedYears || 'None'}</td><td>{l.unlocks}</td></tr>)}</tbody></table></div>
        <H>Where the numbers come from</H>
        <p>With a server token, Gitopolis asks GitHub’s GraphQL API for the contribution calendar, the same one on a profile page. It covers commits, pull requests, issues and reviews. Private work appears only as an anonymous total, and only for people who turned that on.</p>
        <p>Without a token it uses GitHub’s public search to count commits, pull requests and issues by the day they were made. That view can be smaller than the profile graph. For very active accounts it reaches back only as far as search allows, and earlier days are left out rather than shown as idle.</p>
        <p>Languages describe repositories. Gitopolis never claims to know which language you wrote on a given day.</p>
        <H>What it does not mean</H>
        <p>The score does not measure skill, productivity or worth, and there is no global ranking. Please do not make empty commits for a taller tower. Rest days are gardens, and the city looks better with some.</p>
        <H>Privacy</H>
        <p>Only the username is ever read from what you type. Settings stay in your browser. Nothing tracks you across sites.</p>
      </div>
    </Paper>
  );
}
