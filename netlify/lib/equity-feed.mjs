// Reads BroadwayWorld's public list of Equity auditions at most twice a day. Keeps the basics and a link, nothing more.
const SITE = 'https://www.broadwayworld.com', PAGES = ['/theatre-auditions/', '/auditions/Los-Angeles-CA'];
const FRESH = 12 * 3600e3, RETRY = 3600e3;

const NAMED = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', eacute: 'é' };
const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n) => (h || d ? String.fromCodePoint(Math.min(parseInt(h || d, h ? 16 : 10), 0x10ffff)) : NAMED[n] ?? all)).replace(/\s+/g, ' ').trim().slice(0, 200);

export function parseCalls(html) {
  const calls = [];
  for (const [, card] of html.matchAll(/<article class="bww-audition-card">([\s\S]*?)<\/article>/g)) {
    const [, path, title] = card.match(/<h4[^>]*>\s*<a href="(\/equity-audition\/[\w.%~-]+-(?:\d+))[^"]*"[^>]*>([\s\S]*?)<\/a>/) || [];
    const meta = card.match(/<p class="bww-audition-card__meta">([\s\S]*?)<\/p>/)?.[1] || '';
    const parts = [...meta.matchAll(/<(span|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => text(m[2])).filter((t) => t && t !== '·');
    const day = parts.at(-1)?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!path || !day || parts.length < 4) continue;
    const [theater, type, place] = parts;
    calls.push({ id: +path.match(/\d+$/)[0], title: text(title), theater, type, place, date: `${day[3]}-${day[1].padStart(2, '0')}-${day[2].padStart(2, '0')}`, url: SITE + path });
  }
  return calls;
}

/** saved: { get, set } for one JSON value. If the site can't be read, the last good list stays. */
export async function getFeed({ saved, get = fetch, now = Date.now() }) {
  const old = (await saved.get()) || { calls: [], updated: 0, tried: 0 };
  if (now - old.updated < FRESH || now - old.tried < RETRY) return old;
  await saved.set({ ...old, tried: now });
  try {
    const found = new Map();
    for (const page of PAGES) {
      const res = await get(SITE + page, { headers: { 'user-agent': 'CallboardReader/1.0 (personal audition calendar)' }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`The list answered ${res.status}`);
      for (const c of parseCalls(await res.text())) found.set(c.id, c);
    }
    if (!found.size) throw new Error('No auditions found on the page. Its layout may have changed.');
    const today = new Date(now - 86400e3).toISOString().slice(0, 10);
    for (const c of old.calls) if (c.date >= today && !found.has(c.id)) found.set(c.id, c);
    const next = { calls: [...found.values()].filter((c) => c.date >= today), updated: now, tried: now };
    await saved.set(next);
    return next;
  } catch (e) {
    console.error('Equity list:', e.message);
    return { ...old, tried: now, problem: e.message };
  }
}
