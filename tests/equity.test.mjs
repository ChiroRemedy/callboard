import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCalls, getFeed } from '../netlify/lib/equity-feed.mjs';
import * as L from '../public/logic.js';

const card = (id, title, type, place, date) => `<article class="bww-audition-card">
  <h4 class="bww-audition-card__title">
    <a href="/equity-audition/X-${id}">${title}</a>
  </h4>
  <p class="bww-audition-card__meta">
    <span>Some &amp; Co</span>    <span class="bww-audition-card__dot" aria-hidden="true">·</span><span>${type}</span> <span class="bww-audition-card__dot" aria-hidden="true">·</span>
      <a href="/auditions/P">${place}</a>  <span class="bww-audition-card__dot" aria-hidden="true">·</span><span>${date}</span>  </p>
  <a href="/equity-audition/X-${id}" class="bww-audition-card__link">Get audition information</a>
</article>`;
const page = card(5, 'SHOW &#8217;27', 'Equity Ensemble Singers (All genders)', 'Los Angeles, CA', '1/9/2027') + card(6, 'B', 'Equity Principal Actors', 'Video Submission', '1/22/2027') +
  card(7, 'C', 'Equity Singers (Male Characters)', 'New York, NY', '1/22/2027') + card(8, 'D', 'Equity Stage Managers', 'Chicago, IL', '1/22/2027') + card(9, 'E', 'Equity Ensemble Dancers (Female Characters)', 'Chicago, IL', '1/22/2027') + card(4, 'Past', 'Open Call', 'Chicago, IL', '12/1/2026') + '<article class="bww-audition-card">broken</article>';
const now = Date.parse('2026-12-29T01:00:00Z');
const box = (v = null) => ({ v, get: async () => box.v ?? null, set: async (x) => { box.v = x; } });

test('reads the cards and skips broken ones', () => {
  const c = parseCalls(page);
  assert.equal(c.length, 6);
  assert.deepEqual(c[0], { id: 5, title: 'SHOW ’27', theater: 'Some & Co', type: 'Equity Ensemble Singers (All genders)', place: 'Los Angeles, CA', date: '2027-01-09', url: 'https://www.broadwayworld.com/equity-audition/X-5' });
});
test('fits: no stage managers, dancers off by default, only characters she plays', () => {
  const ids = (p) => L.equityFor(parseCalls(page), { ...L.DEFAULT_PROFILE, genders: ['female'], ...p }, '2026-12-28').map((c) => c.id);
  assert.deepEqual(ids(), [5, 6]);
  assert.deepEqual(ids({ dance: true, equityHidden: [5] }), [6, 9]);
  assert.deepEqual(ids({ genders: [] }), [5, 6, 7]);
  assert.deepEqual(parseCalls(page).slice(0, 3).map(L.areaOf), ['near', 'near', 'ny']);
  const r = L.roleFromCall(parseCalls(page)[1]);
  assert.equal(r.due_date, '2027-01-22'); assert.equal(r.how, 'Video submission');
});
test('reads the site at most twice a day, and keeps the last list when it fails', async () => {
  box.v = null; let hits = 0, ok = true;
  const get = async () => { hits++; return ok ? new Response(page) : new Response('', { status: 403 }); }, saved = box();
  assert.equal((await getFeed({ saved, get, now })).calls.length, 5);
  await getFeed({ saved, get, now: now + 3600e3 }); assert.equal(hits, 2);
  ok = false;
  const f = await getFeed({ saved, get, now: now + 13 * 3600e3 });
  assert.equal(f.calls.length, 5); assert.match(f.problem, /403/); assert.equal(hits, 3);
  await getFeed({ saved, get, now: now + 13.5 * 3600e3 }); assert.equal(hits, 3);
});
