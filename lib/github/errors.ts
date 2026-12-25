export type GitHubErrorCode = 'invalid_username' | 'invalid_range' | 'not_found' | 'rate_limited' | 'timeout' | 'network' | 'upstream' | 'unauthorized' | 'cancelled';

const COPY: Record<GitHubErrorCode, string> = {
  invalid_username: 'That does not look like a GitHub username. Try something like octocat or github.com/octocat.',
  invalid_range: 'That date range is not available. Pick a year since the account was created.',
  not_found: 'GitHub has no public profile with that name. Check the spelling.',
  rate_limited: 'GitHub is limiting requests right now. Wait a minute, then try again.',
  timeout: 'GitHub took too long to answer. Try again.',
  network: 'GitHub could not be reached. Check your connection, then try again.',
  upstream: 'GitHub returned an error. Try again shortly.',
  unauthorized: 'The GitHub token on this server was rejected. The site owner needs to replace it.',
  cancelled: 'Cancelled.',
};
const STATUS: Record<GitHubErrorCode, number> = { invalid_username: 400, invalid_range: 400, not_found: 404, rate_limited: 429, timeout: 504, network: 502, upstream: 502, unauthorized: 503, cancelled: 499 };

export class GitHubError extends Error {
  status: number;
  constructor(public code: GitHubErrorCode, public retryAfter?: number) {
    super(COPY[code]);
    this.status = STATUS[code];
  }
}
