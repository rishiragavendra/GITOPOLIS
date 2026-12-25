import 'server-only';
import { authReady } from './session';

/** Posting on a member's behalf, only after they connect LinkedIn and press Post themselves. */
export const linkedinConfigured = () => authReady() && Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);
export const TOKEN_COOKIE = 'gitopolis_li';
export const STATE_COOKIE = 'gitopolis_listate';

// Characters LinkedIn's "little text" format reserves. Hashtags are left alone so they still link.
export const escapeCommentary = (s: string) => s.replace(/[\\|{}@[\]()<>*_~]/g, (c) => `\\${c}`);

const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'LinkedIn-Version': process.env.LINKEDIN_VERSION || '202611',
  'X-Restli-Protocol-Version': '2.0.0',
});
const api = async (url: string, init: RequestInit) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`linkedin ${r.status}`);
  return r;
};

export async function publish(token: string, text: string, image: Buffer | null) {
  const me = (await (await api('https://api.linkedin.com/v2/userinfo', { headers: headers(token) })).json()) as { sub: string };
  const owner = `urn:li:person:${me.sub}`;
  let media: string | null = null;
  if (image) {
    const init = (await (await api('https://api.linkedin.com/rest/images?action=initializeUpload', {
      method: 'POST', headers: { ...headers(token), 'Content-Type': 'application/json' }, body: JSON.stringify({ initializeUploadRequest: { owner } }),
    })).json()) as { value: { uploadUrl: string; image: string } };
    const target = new URL(init.value.uploadUrl);
    if (target.protocol !== 'https:' || !/(^|\.)linkedin\.com$/.test(target.hostname)) throw new Error('linkedin upload host');
    await api(target.href, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' }, body: new Uint8Array(image) });
    media = init.value.image;
  }
  const res = await api('https://api.linkedin.com/rest/posts', {
    method: 'POST', headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      author: owner, commentary: escapeCommentary(text), visibility: 'PUBLIC', lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false,
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      ...(media ? { content: { media: { id: media, title: 'My GITOPOLIS civilization', altText: 'A 3D city built from a year of GitHub contributions' } } } : {}),
    }),
  });
  return res.headers.get('x-restli-id');
}
