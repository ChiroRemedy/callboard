import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { DEFAULT_PROFILE } from './logic.js';

const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is full or blocked: the app still works */ } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } };
const profileFrom = (p) => ({ ...DEFAULT_PROFILE, ...(p || {}) });

/** Try-out mode: no login, saved on this device only. */
function localStore() {
  const K = 'callboard-tryout';
  const all = () => read(K, { roles: [], profile: null });
  return {
    tryout: true,
    async start(onUser) { onUser({ id: 'tryout', email: '' }); },
    async load() { const d = all(); return { roles: d.roles, profile: profileFrom(d.profile), offline: false }; },
    async equity() { return null; },
    async saveRole(r) { const d = all(); const i = d.roles.findIndex((x) => x.id === r.id); if (i < 0) d.roles.push(r); else d.roles[i] = r; write(K, d); },
    async deleteRole(id) { const d = all(); d.roles = d.roles.filter((r) => r.id !== id); write(K, d); },
    async saveProfile(p) { write(K, { ...all(), profile: p }); }
  };
}

function remoteStore() {
  // Read before the client starts, because it clears the address. An invite signs her in with no password yet.
  const landed = new URLSearchParams(location.hash.slice(1));
  let choosePassword = landed.get('type') === 'invite';
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  let user = null;
  const cacheKey = () => `callboard-cache-${user.id}`;
  return {
    tryout: false,
    linkFailed: landed.has('error'),
    async start(onUser, onRecovery) {
      db.auth.onAuthStateChange((event, session) => {
        const next = session?.user || null, changed = next?.id !== user?.id || event === 'INITIAL_SESSION';
        user = next;
        // Supabase holds a lock during this callback, so any further call has to wait until it returns.
        const recover = event === 'PASSWORD_RECOVERY' || (choosePassword && next);
        if (recover) choosePassword = false;
        setTimeout(() => { if (recover) onRecovery(next); else if (changed) onUser(next); }, 0);
      });
    },
    async signIn(email, password) { ok(await db.auth.signInWithPassword({ email, password })); },
    async sendReset(email) { ok(await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin })); },
    async setPassword(password) { ok(await db.auth.updateUser({ password })); },
    async signOut() { if (user) drop(cacheKey()); ok(await db.auth.signOut({ scope: 'local' })); },
    async load() {
      try {
        const [roles, prof] = await Promise.all([
          db.from('roles').select('*').order('created_at').then(ok),
          db.from('profiles').select('data').maybeSingle().then(ok)
        ]);
        const out = { roles: roles.map(({ user_id, ...r }) => trimTimes(r)), profile: profileFrom(prof?.data) };
        write(cacheKey(), out);
        return { ...out, offline: false };
      } catch (e) {
        const saved = read(cacheKey(), null);
        if (!saved) throw e;
        return { ...saved, profile: profileFrom(saved.profile), offline: true };
      }
    },
    async equity() {
      const { data } = await db.auth.getSession();
      const res = await fetch('/api/equity', { headers: { authorization: `Bearer ${data.session?.access_token}` } });
      if (!res.ok) throw new Error(`Equity list: ${res.status}`);
      return res.json();
    },
    async saveRole(r) { ok(await db.from('roles').upsert(r)); },
    async deleteRole(id) { ok(await db.from('roles').delete().eq('id', id)); },
    async saveProfile(p) { ok(await db.from('profiles').upsert({ user_id: user.id, data: p })); }
  };
}

// Postgres returns 17:00:00, a time field wants 17:00.
const trimTimes = (r) => ({ ...r, due_time: r.due_time?.slice(0, 5) ?? null, event_time: r.event_time?.slice(0, 5) ?? null });

export const store = SUPABASE_URL && SUPABASE_KEY ? remoteStore() : localStore();
