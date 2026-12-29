import { getStore } from '@netlify/blobs';
import { getFeed } from '../lib/equity-feed.mjs';
import { SUPABASE_URL, SUPABASE_KEY } from '../../public/config.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });

export default async (req) => {
  const store = getStore('equity'), saved = { get: () => store.get('list', { type: 'json' }), set: (v) => store.setJSON('list', v) };
  // A health check anyone can call: a count and a time, no listings.
  if (new URL(req.url).searchParams.has('status')) {
    const f = await getFeed({ saved });
    return json({ count: f.calls.length, updated: f.updated, problem: f.problem || null });
  }
  const authorization = req.headers.get('authorization') || '';
  const who = authorization.startsWith('Bearer ') && (await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, authorization } }));
  if (!who || !who.ok) return json({ error: 'Please sign in' }, 401);
  const { calls, updated } = await getFeed({ saved });
  return json({ calls, updated });
};
export const config = { path: '/api/equity' };
