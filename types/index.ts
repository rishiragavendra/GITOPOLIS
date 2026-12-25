export type ThemeId = 'terra' | 'sakura';

/** Where the numbers in a dataset came from. Shown to the user at all times. */
export type DataSource =
  | 'calendar' // GitHub GraphQL contribution calendar, exact
  | 'snapshot' // the same calendar, saved by the scheduled GitHub workflow
  | 'public-search' // public commits, pull requests and issues from GitHub's search API
  | 'demo' // synthetic, labelled demonstration data
  | 'lab'; // synthetic, built by the visitor in the laboratory

export interface DayCount {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface Profile {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;
  url: string;
  createdAt: string | null;
  publicRepos: number | null;
  followers: number | null;
  following: number | null;
}

export interface Breakdown {
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
  /** Aggregate private contributions the person chose to show; never itemised. */
  restricted: number;
}

export interface LanguageShare {
  name: string;
  color: string;
  repos: number;
}

export interface YearSummary {
  year: number;
  total: number;
  activeDays: number;
  score: number;
  level: number;
  sustained: boolean;
  days?: DayCount[];
}

export interface Dataset {
  source: DataSource;
  profile: Profile;
  range: { from: string; to: string; label: string; year: number | null };
  /** Every day of the range up to and including today. Future days are absent. */
  days: DayCount[];
  total: number;
  breakdown: Breakdown | null;
  languages: LanguageShare[];
  years: number[];
  history: YearSummary[];
  fetchedAt: string;
  stale?: boolean;
  notes: string[];
}
