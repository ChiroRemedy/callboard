// A free database pauses after about a week without activity, so this makes a few small requests a day.
import { SUPABASE_URL, SUPABASE_KEY } from '../../public/config.js';

export default async () => {
  if (!SUPABASE_URL) return;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ping`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'content-type': 'application/json' }, body: '{}' });
  if (!res.ok) throw new Error(`Check-in failed: ${res.status}`);
};
export const config = { schedule: '0 */6 * * *' };
