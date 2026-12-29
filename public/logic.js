// Pure rules: dates, fit, clashes and reading a pasted listing. No page or database code here.

export const STAGES = [['new', 'Matches'], ['submitted', 'Submitted'], ['callback', 'Callback'], ['booked', 'Booked'], ['passed', 'Passed']];
export const UNIONS = ['SAG-AFTRA', 'Equity', 'Non-union'];
export const HOWS = ['Self-tape', 'In person', 'Video submission', 'Online submission'];
export const REASONS = ['Too far', 'Wrong age', 'Pay too low', 'Dates don’t work', 'Not my kind of role', 'Just this one'];

export const DEFAULT_PROFILE = {
  ageMin: null, ageMax: null,
  genders: [], // none chosen means every role is shown
  cities: ['Los Angeles', 'New York', 'Atlanta'],
  unions: ['SAG-AFTRA', 'Equity'],
  kinds: ['screen', 'theater'],
  skipWords: ['student film', 'student short', 'student project', 'thesis film'],
  learned: [],
  kit: [], // headshots, resumes, reels, monologues and songs
  slate: { name: '', height: '', city: '' },
  watch: [], // ids of theaters to be reminded about
  dance: false, // show Equity dancer calls
  equitySeen: 0, // newest Equity call she has looked at
  equityHidden: []
};

export const GENDERS = [['female', 'Women'], ['male', 'Men'], ['nonbinary', 'Nonbinary']];
export const genderText = (g) => (g === 'any' ? 'Any gender' : GENDERS.find(([id]) => id === g)?.[1] || '');

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
export const startOfWeek = (s) => addDays(s, -((parseDay(s).getDay() + 6) % 7));
export const showDay = (s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => parseDay(s).toLocaleDateString('en-US', opts);
export const showTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'am' : 'pm'}`;
};

/** The next date that matters for a role that has not been submitted: its deadline, or the audition itself. */
export const nextDate = (r) => r.due_date || r.event_date || null;

export function dueLabel(r, today) {
  const day = nextDate(r);
  if (!day) return { text: 'No deadline', soon: false, late: false };
  const n = daysBetween(today, day), word = r.due_date ? 'Due' : 'Audition';
  if (n < 0) return { text: `Was ${word.toLowerCase()} ${showDay(day, { month: 'short', day: 'numeric' })}`, soon: false, late: true };
  const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : showDay(day);
  return { text: `${word} ${when}`, soon: n <= 2, late: false };
}

const has = (list, v) => list.some((x) => x.toLowerCase() === String(v).toLowerCase());

/** Compares a role with the profile. A "no" hides the role from Matches unless it was kept on purpose. */
export function fitOf(r, p) {
  const why = [], add = (tag, text) => why.push({ tag, text });
  if (r.age_min == null && r.age_max == null) add('check', 'No age range listed');
  else if (p.ageMin == null || p.ageMax == null) add('check', 'Add your playing age in My fit to compare');
  else {
    const lo = r.age_min ?? 0, hi = r.age_max ?? 120, range = r.age_max == null ? `${lo} and up` : r.age_min == null ? `up to ${hi}` : `${lo} to ${hi}`;
    add(lo <= p.ageMax && hi >= p.ageMin ? 'yes' : 'no', `Plays ${range}`);
  }
  if (p.genders.length) {
    if (!r.gender) add('check', 'Gender not listed');
    else add(r.gender === 'any' || p.genders.includes(r.gender) ? 'yes' : 'no', r.gender === 'any' ? 'Any gender' : `Role for ${genderText(r.gender).toLowerCase()}`);
  }
  if (!r.city) add('check', 'No city listed');
  else add(has(p.cities, r.city) ? 'yes' : 'no', has(p.cities, r.city) ? `Works in ${r.city}` : `${r.city} isn’t one of your cities`);
  if (!r.union_status) add('check', 'Union status not listed');
  else add(has(p.unions, r.union_status) ? 'yes' : 'no', r.union_status);
  if (!p.kinds.includes(r.kind)) add('no', r.kind === 'theater' ? 'Theater is turned off' : 'Screen work is turned off');
  const text = [r.title, r.project, r.format, r.notes].join(' ').toLowerCase();
  for (const w of p.skipWords) if (w && text.includes(w.toLowerCase())) add('no', `Mentions “${w}”`);
  for (const l of p.learned) {
    if (l.field === 'city' && r.city && l.value.toLowerCase() === r.city.toLowerCase()) add('check', `You passed on ${l.value} before: ${l.reason.toLowerCase()}`);
    if (l.field === 'format' && r.format && l.value.toLowerCase() === r.format.toLowerCase()) add('check', `You passed on “${l.value}” before: ${l.reason.toLowerCase()}`);
  }
  const no = why.filter((w) => w.tag === 'no'), checks = why.filter((w) => w.tag === 'check').length;
  const hidden = no.length > 0 && !r.keep;
  const score = no.length ? 3 : Math.min(checks, 2);
  return { why, hidden, score, label: ['Strong fit', 'Good fit', 'Worth a look', 'Kept by you'][score], blockers: no.map((w) => w.text) };
}

/** What a "Not for me" reason teaches. Age and dates belong to one role, so they teach nothing general. */
export function lessonFrom(reason, r) {
  if (reason === 'Too far' && r.city) return { reason, field: 'city', value: r.city };
  if (['Pay too low', 'Not my kind of role'].includes(reason) && r.format) return { reason, field: 'format', value: r.format };
  return null;
}

const workRange = (r) => (r.work_start ? [r.work_start, r.work_end || r.work_start] : null);
const overlap = (a, b) => { const s = a[0] > b[0] ? a[0] : b[0], e = a[1] < b[1] ? a[1] : b[1]; return s <= e ? s : null; };

/** First date on which this role collides with a callback or a booking. */
export function clashOf(r, roles) {
  const mine = [workRange(r), r.event_date ? [r.event_date, r.event_date] : null].filter(Boolean);
  for (const b of roles) {
    if (b.id === r.id) continue;
    const held = b.stage === 'booked' ? workRange(b) : b.stage === 'callback' && b.event_date ? [b.event_date, b.event_date] : null;
    if (!held) continue;
    for (const m of mine) { const day = overlap(m, held); if (day) return { day, with: b }; }
  }
  return null;
}

export function eventsOn(day, roles) {
  const out = [];
  for (const r of roles) {
    if (r.stage === 'skipped' || r.stage === 'passed') continue;
    if (r.stage === 'new' && r.due_date === day) out.push({ kind: 'Due', tone: 'due', time: r.due_time, role: r });
    if (r.event_date === day) out.push({ kind: r.stage === 'callback' ? 'Callback' : 'Audition', tone: 'event', time: r.event_time, role: r });
    const w = workRange(r);
    if (r.stage === 'booked' && w && day >= w[0] && day <= w[1]) out.push({ kind: 'Booked', tone: 'booked', time: null, role: r });
  }
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

export function defaultTasks(how) {
  const list = {
    'Self-tape': ['Read the full breakdown', 'Download the sides', 'Tape and pick a take', 'Record the slate', 'Submit'],
    'In person': ['Read the full breakdown', 'Sign up for a time', 'Prepare the monologue or sides', 'Bring headshot and resume'],
    'Video submission': ['Read the full breakdown', 'Record the video', 'Update resume', 'Send it'],
    'Online submission': ['Read the full breakdown', 'Choose headshot and reel', 'Submit']
  }[how] || ['Read the full breakdown', 'Submit'];
  return list.map((text) => ({ text, done: false }));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = String.raw`(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)?(?:(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?)`;

function toDay(m, at, today) {
  const month = m[at] ? +m[at] : MONTHS.indexOf(m[at + 3].toLowerCase()) + 1, day = +(m[at + 1] || m[at + 4]);
  let year = m[at + 2] || m[at + 5];
  if (month < 1 || month > 12 || day < 1) return null;
  const make = (y) => { const d = new Date(y, month - 1, day); return d.getMonth() === month - 1 ? iso(d) : null; };
  if (year) return make(+year < 100 ? 2000 + +year : +year);
  year = +today.slice(0, 4);
  const guess = make(year);
  // A listing without a year means the next time that date comes round.
  return guess && daysBetween(today, guess) < -60 ? make(year + 1) : guess;
}

const label = (text, names) => {
  const m = text.match(new RegExp(String.raw`^[ \t*•-]*(?:${names})[ \t]*[:\-–][ \t]*(.+)$`, 'im'));
  return m ? m[1].trim().slice(0, 140) : '';
};

/** A story line can mention anyone, so "man" and "woman" count only on a gender line or beside an age. */
function readGender(t) {
  const line = label(t, 'gender|sex'), near = t.match(/\b(women|woman|men|man)\b[\s,(]{1,3}(?:ages?\b|\d{2})/i)?.[1] || '', text = (line || `${t.match(/\b(?:female|male|non-?binary)\b/gi)?.join(' ') || ''} ${near}`).toLowerCase();
  if (/\b(?:any|all|open)\b/.test(line.toLowerCase()) || /\b(?:any|all) genders?\b/i.test(t)) return 'any';
  const found = [[/\b(?:female|woman|women)\b/, 'female'], [/\b(?:male|man|men)\b/, 'male'], [/\bnon-?binary\b/, 'nonbinary']].filter(([re]) => re.test(text));
  return found.length === 1 ? found[0][1] : '';
}

/** Best effort only: the result fills in a form that is checked before saving. The pasted text itself is not kept. */
export function readListing(text, today, cities = DEFAULT_PROFILE.cities) {
  const t = text.replace(/\r/g, '').replace(/\u00a0/g, ' '), low = t.toLowerCase(), r = {};
  r.title = label(t, 'role(?: name)?|character(?: name)?');
  r.project = label(t, 'project(?: name| title)?|production(?: title)?|show|title');
  r.format = label(t, 'project type|type|format|category');
  const student = low.match(/\b(?:student (?:film|short|project)|thesis film)/)?.[0];
  if (student && !r.format.toLowerCase().includes(student)) r.format = [student[0].toUpperCase() + student.slice(1), r.format].filter(Boolean).join(', ');
  r.pay = label(t, 'pay|rate|compensation|salary|contract');
  const place = label(t, 'location|city|shoot(?:ing)? location|region');
  r.city = [...cities, 'Los Angeles', 'New York', 'Atlanta', 'Chicago', 'San Diego', 'San Francisco'].find((c) => (place || t).toLowerCase().includes(c.toLowerCase())) || (place ? place.split(/[,(]/)[0].trim().slice(0, 60) : '');
  const age = t.match(/(?:ages?|age range|plays?|playing|to play)\D{0,20}(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})/i) || t.match(/\b(\d{2})\s*(?:-|–|to)\s*(\d{2})\s*(?:years?|yrs?|y\/?o)/i);
  if (age && +age[1] <= +age[2]) { r.age_min = +age[1]; r.age_max = +age[2]; }
  r.casting = label(t, 'casting(?: director| office| by)?|cd');
  r.gender = readGender(t);
  // A listing open to both union and non-union actors is left for her to check, not hidden.
  const nonUnion = /non[- ]?union/.test(low), union = /sag[- ]?aftra|\bsag\b|\bequity\b|\baea\b/.test(low) || /\bunion\b/.test(low.replace(/non[- ]?union/g, ''));
  r.union_status = nonUnion ? (union ? '' : 'Non-union') : /sag[- ]?aftra|\bsag\b/.test(low) ? 'SAG-AFTRA' : /\bequity\b|\baea\b|\blort\b/.test(low) ? 'Equity' : '';
  r.kind = /\bequity\b|\baea\b|\blort\b|\bepa\b|\btheat(?:er|re)\b|\bstage play\b|\bmusical\b/.test(low) && !/sag[- ]?aftra/.test(low) ? 'theater' : 'screen';
  r.how = /self[- ]?tape/.test(low) ? 'Self-tape' : /video submission|submit (?:a )?video/.test(low) ? 'Video submission' : /in[- ]person|\bepa\b|time slot|sign[- ]?up/.test(low) ? 'In person' : 'Online submission';
  const due = t.match(new RegExp(String.raw`(?:due|deadline|submit by|submissions? (?:due|close|end)s?|respond by)\D{0,25}?${DATE}(?:[^\n]{0,12}?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m)?`, 'i'));
  if (due) {
    r.due_date = toDay(due, 1, today);
    if (due[7]) r.due_time = `${pad((+due[7] % 12) + (due[9].toLowerCase() === 'p' ? 12 : 0))}:${due[8] || '00'}`;
  }
  const ev = t.match(new RegExp(String.raw`audition(?:s| dates?)?\D{0,20}?${DATE}`, 'i'));
  if (ev) r.event_date = toDay(ev, 1, today);
  const work = t.match(new RegExp(String.raw`(?:shoots?|shooting|work|filming|rehearsals?|start)(?: dates?| starts?| begins?)?\D{0,20}?${DATE}(?:\s*(?:-|–|to|through)\s*(?:${DATE}|(\d{1,2})\b))?`, 'i'));
  if (work) {
    r.work_start = toDay(work, 1, today);
    if (work[7] || work[10]) r.work_end = toDay(work, 7, today);
    else if (work[13] && r.work_start) r.work_end = r.work_start.slice(0, 8) + pad(work[13]);
    if (r.work_end && r.work_end < r.work_start) r.work_end = null;
  }
  const url = t.match(/https:\/\/[^\s<>"')]+/);
  if (url) r.url = url[0];
  r.source = /actorsaccess|actors access|breakdown/.test(low) ? 'Actors Access' : /broadwayworld/.test(low) ? 'BroadwayWorld' : /actorsequity|equity/.test(low) ? 'Actors’ Equity' : /castingnetworks|casting networks/.test(low) ? 'Casting Networks' : '';
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v != null));
}

/** Turns form text into a row, or lists what is wrong. */
export function cleanRole(f) {
  const s = (k, n = 200) => (f[k] || '').trim().slice(0, n), num = (k) => (s(k) === '' ? null : Number(s(k))), errors = [];
  const r = {
    title: s('title'), project: s('project'), kind: f.kind === 'theater' ? 'theater' : 'screen', format: s('format'), city: s('city'),
    how: HOWS.includes(f.how) ? f.how : 'Online submission', union_status: UNIONS.includes(f.union_status) ? f.union_status : '', gender: genderText(f.gender) ? f.gender : '', pay: s('pay'),
    age_min: num('age_min'), age_max: num('age_max'), due_date: s('due_date') || null, due_time: s('due_time') || null,
    event_date: s('event_date') || null, event_time: s('event_time') || null, work_start: s('work_start') || null, work_end: s('work_end') || null,
    source: s('source'), url: s('url', 1000), notes: s('notes', 2000)
  };
  if (!r.title) errors.push('Add the role name.');
  if ([r.age_min, r.age_max].some((n) => n != null && !(Number.isInteger(n) && n >= 0 && n <= 120))) errors.push('Ages should be whole numbers.');
  else if (r.age_min != null && r.age_max != null && r.age_min > r.age_max) errors.push('The youngest age is higher than the oldest.');
  if (r.work_end && !r.work_start) errors.push('Add the first work date too.');
  if (r.work_start && r.work_end && r.work_end < r.work_start) errors.push('The last work date is before the first.');
  if (r.url && !/^https?:\/\/\S+$/i.test(r.url)) errors.push('The link should start with https://');
  return { role: r, errors };
}

// ---------- kit, self-tape, history ----------
export const KIT = [['headshot', 'Headshots'], ['resume', 'Resumes'], ['reel', 'Reels'], ['monologue', 'Monologues'], ['song', 'Songs']];
export const kitFor = (kit, kind) => kit.filter((k) => !k.use || k.use === kind);
export const isStale = (k, today) => k.type === 'resume' && !!k.updated && daysBetween(k.updated, today) > 120;
export const isTape = (r) => ['Self-tape', 'Video submission'].includes(r.how);

export const slateText = (r, s) => `Hi, I’m ${s.name || '[your name]'}. I’m ${s.height ? `${s.height}, ` : ''}based in ${s.city || 'Los Angeles'}, and I’m ${r.kind === 'theater' && r.project ? `auditioning for ${r.project.replace(/ *\(.*?\)/g, '')}` : `reading for ${r.title}`}.`;
export function fileName(r, s) {
  const part = (t) => t.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim().split(/ +/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('').slice(0, 40);
  return [part(r.title), part(r.project || ''), part(s.name || '') || 'YourName'].filter(Boolean).join('_') + '.mp4';
}

const TRIED = ['submitted', 'callback', 'booked', 'passed'];
const reached = (r) => new Set([...(r.extra?.log || []).map((l) => l.s), r.stage]);
export const wasTried = (r) => TRIED.some((s) => reached(r).has(s));

/** How often each kind of work led to a callback or a booking. */
export function rates(roles) {
  const by = new Map();
  for (const r of roles.filter(wasTried)) {
    const name = (r.format || '').split(',')[0].trim() || (r.kind === 'theater' ? 'Theater' : 'Screen'), key = name.toLowerCase(), g = by.get(key) || { name, sent: 0, back: 0 }, got = reached(r);
    g.sent++;
    if (got.has('callback') || got.has('booked')) g.back++;
    by.set(key, g);
  }
  return [...by.values()].sort((a, b) => b.sent - a.sent || a.name.localeCompare(b.name));
}

/** Earlier submissions to the same casting office. */
export function seenBefore(r, roles) {
  const who = (r.extra?.casting || '').trim().toLowerCase();
  return who ? roles.filter((x) => x.id !== r.id && wasTried(x) && (x.extra?.casting || '').trim().toLowerCase() === who).sort((a, b) => (b.stage_date || '').localeCompare(a.stage_date || '')) : [];
}

/** Listings go up some weeks ahead, so start looking the month before the anniversary of the last call. */
export function lookDate(held, today) {
  let y = +held.slice(0, 4) + 1;
  const m = held.slice(5, 7);
  while (`${y}-${m}` < today.slice(0, 7)) y++;
  return iso(new Date(y, +m - 2, 1));
}

// ---------- Equity auditions ----------
export const byVideo = (c) => /video|submission/i.test(c.place);
export const areaOf = (c) => (byVideo(c) || /, CA$/.test(c.place) ? 'near' : /^New York, NY$/.test(c.place) ? 'ny' : 'more');

/** Calls she could go to: performers only, and not the ones for characters she doesn't play. */
export function equityFor(calls, p, today) {
  return calls.filter((c) => {
    if (c.date < today || /stage manager/i.test(c.type) || p.equityHidden.includes(c.id)) return false;
    if (/dancer/i.test(c.type) && !p.dance) return false;
    const only = /\bfemale characters/i.test(c.type) ? 'female' : /\bmale characters/i.test(c.type) ? 'male' : '';
    return !only || !p.genders.length || p.genders.includes(only);
  }).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
export const callType = (c) => (/singer/i.test(c.type) ? 'Singers' : /dancer/i.test(c.type) ? 'Dancers' : /principal/i.test(c.type) ? 'Principal roles' : c.type);
export const roleFromCall = (c) => ({
  title: callType(c), project: c.title, kind: 'theater', city: byVideo(c) ? '' : c.place.replace(/, CA$/, ''), how: byVideo(c) ? 'Video submission' : 'In person',
  union_status: 'Equity', [byVideo(c) ? 'due_date' : 'event_date']: c.date, source: 'BroadwayWorld', url: c.url, notes: `${c.theater}. Check the time and place on the listing.`, keep: true
});
