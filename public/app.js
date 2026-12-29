import { store } from './store.js';
import * as L from './logic.js';
import { THEATERS, REGIONS, CALLS, TRIPS } from './theaters.js';

const root = document.getElementById('app'), toastEl = document.getElementById('toast');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => L.iso(new Date());
const link = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

const S = {
  user: null, screen: 'loading', view: 'matches', roles: [], profile: { ...L.DEFAULT_PROFILE }, offline: false,
  kind: 'all', sort: 'due', sel: null, open: false, asking: false, week: null, form: null, tape: false, past: false, region: 'la', equity: null, equityBad: false, area: 'near', seen: 0, kitEdit: null, undo: null, note: '', loginEmail: ''
};
const byId = (id) => S.roles.find((r) => r.id === id);

// ---------- saving ----------
let toastTimer;
function toast(text, undo) {
  S.undo = undo || null;
  toastEl.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button" data-do="undo">Undo</button>' : ''}`;
  toastEl.className = 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.className = ''; S.undo = null; }, undo ? 9000 : 2500);
}
const problem = (e) => (navigator.onLine === false || /fetch|network|load failed/i.test(e?.message || '') ? 'No connection. That change was not saved.' : 'That did not save. Please try again.');

/** Shows the change at once, then saves it. If saving fails, puts everything back. */
async function change(apply, save, done) {
  const roles = S.roles, profile = S.profile;
  apply(); render();
  try { await save(); if (done) done(); return true; }
  catch (e) { console.error(e); S.roles = roles; S.profile = profile; render(); toast(problem(e)); return false; }
}
const putRole = (r) => { S.roles = S.roles.some((x) => x.id === r.id) ? S.roles.map((x) => (x.id === r.id ? r : x)) : [...S.roles, r]; };
const saveRole = (r, done) => change(() => putRole(r), () => store.saveRole(r), done);
const saveProfile = (p, done) => change(() => { S.profile = p; }, () => store.saveProfile(p), done);

function moveRole(r, stage, text, extra = {}) {
  const before = r;
  S.open = false; S.asking = false; S.tape = false;
  return saveRole({ ...r, ...extra, extra: { ...r.extra, log: [...(r.extra?.log || []), { s: stage, d: today() }] }, stage, stage_date: today() }, () => toast(text, () => saveRole(before)));
}

// ---------- sign in ----------
function authScreen() {
  const recover = S.screen === 'password', forgot = S.screen === 'forgot';
  return `<main class="auth"><h1>Callboard</h1><form data-form="${recover ? 'password' : forgot ? 'forgot' : 'login'}">
    ${recover ? '<p>Choose a password. You will use it to sign in on your phone and computer.</p>' : `<label>Email<input id="email" name="email" type="email" autocomplete="username" required value="${esc(S.loginEmail)}"></label>`}
    ${forgot ? '<p>We will email you a link to choose a password.</p>' : `<label>${recover ? 'New password' : 'Password'}<input id="password" name="password" type="password" minlength="${recover ? 10 : 1}" autocomplete="${recover ? 'new-password' : 'current-password'}" required></label>`}
    <p class="err" role="alert">${esc(S.note)}</p>
    <button class="main">${recover ? 'Save password' : forgot ? 'Email me a link' : 'Sign in'}</button>
    ${recover || forgot ? '' : '<p>You’ll stay signed in on this device until you sign out.</p>'}
    ${recover ? '' : `<button type="button" class="text" data-do="${forgot ? 'to-login' : 'to-forgot'}">${forgot ? 'Back to sign in' : 'First time here, or forgot your password?'}</button>`}
  </form></main>`;
}

// ---------- pages ----------
const NAV = [['matches', 'Matches'], ['calendar', 'Calendar'], ['tracker', 'Tracker'], ['kit', 'Kit'], ['theaters', 'Theaters'], ['fit', 'My fit']];
const chips = (list, on, act) => list.map(([id, text]) => `<button type="button" class="chip" aria-pressed="${on === id}" data-do="${act}" data-v="${id}">${text}</button>`).join('');

function split() {
  const rated = S.roles.filter((r) => r.stage === 'new').map((r) => ({ r, fit: L.fitOf(r, S.profile), clash: L.clashOf(r, S.roles), due: L.dueLabel(r, today()) }));
  const late = rated.filter((x) => x.due.late), live = rated.filter((x) => !x.due.late);
  return { shown: live.filter((x) => !x.fit.hidden), hidden: live.filter((x) => x.fit.hidden), late };
}
const clashText = (c) => `Date clash ${L.showDay(c.day, { month: 'short', day: 'numeric' })}: ${c.with.project || c.with.title}`;

function equityNote() {
  const n = newNear().length;
  return n ? `<div class="news"><p><strong>${n} new Equity audition${n === 1 ? '' : 's'}</strong> in California or by video</p><button type="button" data-do="view" data-v="theaters">Take a look</button></div>` : '';
}
function matches() {
  const { shown, hidden, late } = split();
  const list = shown.filter((x) => S.kind === 'all' || x.r.kind === S.kind)
    .sort((a, b) => (S.sort === 'fit' ? a.fit.score - b.fit.score : 0) || (L.nextDate(a.r) || '9').localeCompare(L.nextDate(b.r) || '9') || a.r.title.localeCompare(b.r.title));
  const cur = list.find((x) => x.r.id === S.sel) || list[0];
  if (!S.roles.length) return `${equityNote()}<section class="empty"><h2>Add your first role</h2><p>Paste a casting alert or listing. The app pulls out the role, dates and city, and you check it before saving.</p><button class="main" data-do="add">Add a role</button></section>`;
  const small = (items, text) => (items.length ? `<details><summary>${text}</summary><ul class="small">${items.map((x) => `<li><span><strong>${esc(x.r.title)}</strong>${x.r.project ? ', ' + esc(x.r.project) : ''}<br>${esc(x.due.late ? x.due.text : x.fit.blockers.join('. '))}</span><button type="button" data-do="${x.due.late ? 'edit' : 'keep'}" data-id="${esc(x.r.id)}">${x.due.late ? 'Edit' : 'Show it'}</button></li>`).join('')}</ul></details>` : '');
  return `${S.open ? '' : equityNote()}<div class="two ${S.open && cur ? 'opened' : ''}">
    <section class="list" aria-label="Matching roles">
      <div class="bar"><div class="chips">${chips([['all', 'All'], ['screen', 'Screen'], ['theater', 'Theater']], S.kind, 'kind')}</div>
        <label class="inline">Sort<select id="sort" data-change="sort"><option value="due"${S.sort === 'due' ? ' selected' : ''}>Due soonest</option><option value="fit"${S.sort === 'fit' ? ' selected' : ''}>Best fit</option></select></label></div>
      <div class="rows">${list.map(({ r, fit, clash, due }) => `<button type="button" class="row" aria-current="${cur.r === r}" data-do="open" data-id="${esc(r.id)}">
        <span><strong>${esc(r.title)}</strong>${r.project ? `<span>${esc(r.project)}</span>` : ''}<small>${esc([r.format, r.city].filter(Boolean).join(', '))}</small>${r.union_status ? '' : '<small class="warn">Union status not listed</small>'}${clash ? `<small class="warn">${esc(clashText(clash))}</small>` : ''}</span>
        <span class="side"><b class="${due.soon ? 'warn' : ''}">${esc(due.text)}</b><i class="fit f${fit.score}">${fit.label}</i></span></button>`).join('') || '<p class="pad">Nothing here right now.</p>'}</div>
      ${small(hidden, `${hidden.length} skipped for you`)}${small(late, `${late.length} past the deadline`)}
    </section>
    ${cur ? (S.tape && L.isTape(cur.r) ? tape(cur) : detail(cur)) : ''}
  </div>`;
}

function detail({ r, fit, clash, due }) {
  const left = r.tasks.filter((t) => !t.done).length, day = L.nextDate(r), time = r.due_date ? r.due_time : r.event_time;
  const range = (a, b) => (a ? (b && b !== a ? `${L.showDay(a)} to ${L.showDay(b)}` : L.showDay(a)) : '');
  const facts = [['How', r.how], ['Union', r.union_status], ['Pay', r.pay], ['Audition', r.event_date && `${L.showDay(r.event_date)}${r.event_time ? ' at ' + L.showTime(r.event_time) : ''}`], ['Work', range(r.work_start, r.work_end)], ['Where', r.city], ['Casting', r.extra?.casting]].filter((f) => f[1]);
  const kit = L.kitFor(S.profile.kit, r.kind), before = L.seenBefore(r, S.roles);
  return `<article class="detail" aria-label="Role details">
    <button type="button" class="back" data-do="back">Back to all roles</button>
    <header><h2>${esc(r.title)}</h2><p>${esc([r.project, r.format].filter(Boolean).join(', '))}</p>${r.notes ? `<p class="notes">${esc(r.notes)}</p>` : ''}</header>
    ${clash ? `<p class="clash">${esc(clashText(clash))}. Ask about dates before you submit.</p>` : ''}
    <section class="todo"><div class="head"><h3>What you need to do</h3><b class="warn">${esc(due.text)}${day && time ? ' at ' + L.showTime(time) : ''}</b></div>
      ${r.tasks.map((t, i) => `<div class="task"><label><input type="checkbox" id="task-${i}" data-change="task" data-id="${esc(r.id)}" data-i="${i}"${t.done ? ' checked' : ''}><span>${esc(t.text)}</span></label><button type="button" class="x" data-do="task-remove" data-id="${esc(r.id)}" data-i="${i}" aria-label="Remove: ${esc(t.text)}">Remove</button></div>`).join('')}
      <form data-form="task" data-id="${esc(r.id)}" class="addtask"><input id="new-task" name="text" maxlength="200" aria-label="Add a step" placeholder="Add a step"><button>Add</button></form>
      <div class="actions"><button type="button" class="main" data-do="submitted" data-id="${esc(r.id)}">Mark as submitted${left ? ` (${left} to do)` : ''}</button>
        ${link(r.url) ? `<a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Full breakdown${r.source ? ' on ' + esc(r.source) : ''}</a>` : ''}
        ${L.isTape(r) ? '<button type="button" data-do="tape">Self-tape helper</button>' : ''}
        <button type="button" class="text" data-do="ask">Not for me</button></div>
      ${S.asking ? `<div class="why"><strong>Why not?</strong><div class="chips">${L.REASONS.map((q) => `<button type="button" data-do="skip" data-id="${esc(r.id)}" data-v="${esc(q)}">${q}</button>`).join('')}</div></div>` : ''}
    </section>
    <div class="cols"><section><h3>The basics</h3><dl>${facts.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('') || '<dd>Nothing added yet</dd>'}</dl></section>
      <section><h3>Why it’s here: ${fit.label.toLowerCase()}</h3><ul class="reasons">${fit.why.map((w) => `<li><b class="${w.tag}">${{ yes: 'Yes', no: 'No', check: 'Check' }[w.tag]}</b><span>${esc(w.text)}</span></li>`).join('')}</ul></section></div>
    ${before.length ? `<section><h3>You’ve read for ${esc(r.extra.casting)} before</h3><ul class="small">${before.slice(0, 5).map((x) => `<li><span>${pastText(x)}</span></li>`).join('')}</ul></section>` : ''}
    ${kit.length ? `<section><h3>From your kit</h3><ul class="small">${kit.map((k) => `<li><span><strong>${esc(k.name)}</strong>${k.note ? ', ' + esc(k.note) : ''}${L.isStale(k, today()) ? '<br><b class="warn">Due for a refresh</b>' : ''}</span>${kitLink(k)}</li>`).join('')}</ul></section>` : ''}
    <button type="button" class="edit" data-do="edit" data-id="${esc(r.id)}">Edit this role</button>
  </article>`;
}

const kitLink = (k) => (link(k.url) ? `<a class="btn" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(k.name)}">Open</a>` : '');
const stageName = (s) => L.STAGES.find(([id]) => id === s)?.[1] || 'Skipped';
const pastText = (r) => `<strong>${esc(r.title)}</strong>${r.project ? ', ' + esc(r.project) : ''}<br>${esc([stageName(r.stage) + (r.stage_date ? ' ' + L.showDay(r.stage_date, { month: 'short', day: 'numeric', year: 'numeric' }) : ''), r.extra?.wore && `wore ${r.extra.wore}`, r.extra?.sent && `sent ${r.extra.sent}`].filter(Boolean).join(', '))}`;

function tape({ r, due }) {
  const s = { ...L.DEFAULT_PROFILE.slate, ...S.profile.slate }, x = r.extra || {}, takes = x.takes || [];
  const f = (k, text, ph) => `<label>${text}<input id="slate-${k}" name="${k}" maxlength="80" value="${esc(s[k])}" placeholder="${ph}"></label>`;
  return `<article class="detail tape" aria-label="Self-tape helper">
    <button type="button" class="edit" data-do="tape-close">Back to ${esc(r.title)}</button>
    <header><h2>Self-tape: ${esc(r.title)}</h2><p class="warn"><b>${esc(due.text)}${L.nextDate(r) === r.due_date && r.due_time ? ' at ' + L.showTime(r.due_time) : ''}</b></p></header>
    <section class="slate"><h3>Your slate</h3><p>“${esc(L.slateText(r, s))}”</p></section>
    <details${s.name ? '' : ' open'}><summary>Change slate details</summary><form data-form="slate" class="grid">${f('name', 'Name', 'As casting knows you')}${f('height', 'Height', '5 foot 6')}${f('city', 'Based in', 'Los Angeles')}<button>Save</button></form></details>
    <div class="cols"><section><h3>Before you roll</h3><ul class="dots"><li>Check the listing for its own framing and slate rules first</li><li>Phone sideways, chest up, eyes near the top third</li><li>Plain wall, light in front of you</li><li>Reader close to the lens and quieter than you</li>${r.kind === 'theater' ? '<li>For a song, test the music level against your voice</li>' : ''}</ul></section>
      <section><h3>Name the file</h3><p class="file">${esc(L.fileName(r, s))}</p><button type="button" data-do="copy" data-v="${esc(L.fileName(r, s))}">Copy name</button></section></div>
    <section><h3>Takes</h3>${takes.map((t, i) => `<div class="task"><label><input type="radio" name="best" id="take-${i}" data-change="best" data-id="${esc(r.id)}" data-i="${i}"${x.best === i ? ' checked' : ''}><span>Take ${i + 1}${t ? ': ' + esc(t) : ''}${x.best === i ? ' <b>Sending this one</b>' : ''}</span></label></div>`).join('') || '<p>Nothing logged yet.</p>'}
      <form data-form="take" data-id="${esc(r.id)}" class="addtask"><input id="new-take" name="text" maxlength="200" aria-label="Note about this take" placeholder="Note about this take"><button>Log a take</button></form>
      ${takes.length ? `<button type="button" class="text" data-do="take-undo" data-id="${esc(r.id)}">Remove the last take</button>` : ''}</section>
    <form data-form="wore" data-id="${esc(r.id)}" class="addtask"><input id="wore" name="text" maxlength="200" aria-label="What you’re wearing" placeholder="What you’re wearing, for the callback" value="${esc(x.wore)}"><button>Save</button></form>
  </article>`;
}

function kitPage() {
  const e = S.kitEdit || {}, p = S.profile;
  return `<div class="two kitpage"><div>${L.KIT.map(([type, name]) => {
    const items = p.kit.filter((k) => k.type === type);
    return `<section><h2>${name}</h2>${items.length ? `<ul class="small">${items.map((k) => `<li><span><strong>${esc(k.name)}</strong>${k.use ? `, ${k.use}` : ''}${k.note ? `<br>${esc(k.note)}` : ''}${k.updated ? `<br><small class="${L.isStale(k, today()) ? 'warn' : ''}">Updated ${L.showDay(k.updated, { month: 'short', day: 'numeric', year: 'numeric' })}${L.isStale(k, today()) ? ', due for a refresh' : ''}</small>` : ''}</span><span class="btns">${kitLink(k)}<button type="button" data-do="kit-edit" data-id="${esc(k.id)}" aria-label="Edit ${esc(k.name)}">Edit</button></span></li>`).join('')}</ul>` : '<p class="pad">None yet</p>'}</section>`;
  }).join('')}</div>
    <section class="kitform"><h2>${e.id ? 'Edit' : 'Add to your kit'}</h2><form data-form="kit" class="stack">
      <label>What is it<select id="k-type" name="type">${L.KIT.map(([v, t]) => `<option value="${v}"${e.type === v ? ' selected' : ''}>${t.slice(0, -1)}</option>`).join('')}</select></label>
      <label>Name<input id="k-name" name="name" maxlength="100" required value="${esc(e.name)}" placeholder="Warm, blue sweater"></label>
      <label>Use it for<select id="k-use" name="use"><option value="">Screen and theater</option><option value="screen"${e.use === 'screen' ? ' selected' : ''}>Screen only</option><option value="theater"${e.use === 'theater' ? ' selected' : ''}>Theater only</option></select></label>
      <label>Notes<input id="k-note" name="note" maxlength="200" value="${esc(e.note)}" placeholder="2 minutes, dramatic"></label>
      <label>Link to the file<input id="k-url" name="url" type="url" maxlength="1000" value="${esc(e.url)}" placeholder="https://"></label>
      <label>Last updated<input id="k-updated" name="updated" type="date" value="${esc(e.updated)}"></label>
      <p class="err" role="alert">${esc(e.error)}</p>
      <div class="actions"><button class="main">Save</button>${e.id ? `<button type="button" data-do="kit-cancel">Cancel</button><button type="button" class="text" data-do="kit-remove" data-id="${esc(e.id)}">Remove</button>` : ''}</div></form></section></div>`;
}

const equityFit = () => L.equityFor(S.equity?.calls || [], S.profile, today());
const newNear = () => equityFit().filter((c) => c.id > S.profile.equitySeen && L.areaOf(c) === 'near' && !S.roles.some((r) => r.url === c.url));

function equityList() {
  if (store.tryout) return '';
  const all = equityFit(), here = all.filter((c) => L.areaOf(c) === S.area), n = (a) => all.filter((c) => L.areaOf(c) === a).length;
  const more = '<a href="https://www.broadwayworld.com/theatre-auditions/" target="_blank" rel="noopener noreferrer">See the full list on BroadwayWorld</a>';
  if (!S.equity) return `<section><h2>Equity auditions</h2><p>${S.equityBad ? `The list didn’t load. ${more}.` : 'Loading the list.'}</p></section>`;
  return `<section><h2>Equity auditions</h2><p>${S.equity.updated ? `Checked ${new Date(S.equity.updated).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. ` : ''}Confirm the details on Equity before you go. ${more}.</p>
    <div class="chips regions">${chips([['near', `California and video (${n('near')})`], ['ny', `New York (${n('ny')})`], ['more', `Elsewhere (${n('more')})`]], S.area, 'area')}</div>
    <label class="check"><input type="checkbox" id="dance" data-change="dance"${S.profile.dance ? ' checked' : ''}><span>Include dancer calls</span></label>
    ${here.length ? `<ul class="small planner">${here.map((c) => {
      const added = S.roles.some((r) => r.url === c.url);
      return `<li><span><strong>${esc(c.title)}</strong>${c.id > S.seen && !added ? ' <b class="warn">New</b>' : ''}<br>${esc(L.callType(c))}, ${esc(c.theater)}<br><b>${esc(L.showDay(c.date))}</b>, ${L.byVideo(c) ? 'by video' : esc(c.place)}</span><span class="btns"><a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" aria-label="Listing for ${esc(c.title)}">Listing</a>${added ? '<b class="added">Added</b>' : `<button type="button" data-do="equity-add" data-id="${c.id}" aria-label="Add ${esc(c.title)}, ${esc(L.callType(c))}">Add it</button><button type="button" class="text" data-do="equity-hide" data-id="${c.id}" aria-label="Hide ${esc(c.title)}, ${esc(L.callType(c))}">Hide</button>`}</span></li>`;
    }).join('')}</ul>` : '<p class="pad">Nothing here right now.</p>'}</section>`;
}
async function loadEquity() {
  if (store.tryout) return;
  try { S.equity = await store.equity(); S.equityBad = false; } catch (e) { console.warn(e); S.equityBad = true; }
  if (S.screen !== 'app' || S.form || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  render();
  if (S.view === 'theaters') sawEquity();
}
/** Remembers the newest call she has seen, so the note on Matches goes away. */
function sawEquity() {
  const top = Math.max(0, ...(S.equity?.calls || []).map((c) => c.id));
  S.seen = Math.max(S.seen, S.profile.equitySeen);
  if (top > S.profile.equitySeen) saveProfile({ ...S.profile, equitySeen: top });
}

function theaters() {
  const now = today(), calls = CALLS.filter((c) => c.until >= now), soon = (d) => d <= now;
  const list = THEATERS.filter((t) => t.region === S.region).map((t) => ({ t, look: L.lookDate(t.held, now) })).sort((a, b) => a.look.localeCompare(b.look) || a.t.name.localeCompare(b.t.name));
  const month = (d) => L.showDay(d, { month: 'long', year: 'numeric' });
  return `<div class="stack wide-gap">
    ${equityList()}
    ${calls.length ? `<section><h2>Group auditions</h2><ul class="small planner">${calls.map((c) => `<li><span><strong>${c.name}</strong>, ${c.when}<br>${c.text}</span><span class="btns"><a class="btn" href="${c.url}" target="_blank" rel="noopener noreferrer" aria-label="Listing for ${c.name}">Listing</a></span></li>`).join('')}</ul></section>` : ''}
    <section><h2>When to look for the next one</h2><p>Based on each theater’s last call. Remind me puts a note in your calendar the month before.</p>
      <div class="chips regions">${chips(REGIONS, S.region, 'region')}</div>
      <ul class="small planner">${list.map(({ t, look }) => `<li><span><strong>${t.name}</strong><br>${t.place}. Last call ${t.last}<br><b class="${soon(look) ? 'warn' : ''}">${soon(look) ? 'Look now' : `Look from ${month(look)}`}</b></span><span class="btns"><a class="btn" href="${t.url}" target="_blank" rel="noopener noreferrer" aria-label="Last listing for ${t.name}">Last listing</a><button type="button" aria-pressed="${S.profile.watch.includes(t.id)}" data-do="watch" data-id="${t.id}" aria-label="Remind me about ${t.name}">${S.profile.watch.includes(t.id) ? 'Reminder on' : 'Remind me'}</button></span></li>`).join('')}</ul></section>
    <section><h2>Planning the year</h2><div class="trips">${TRIPS.map((t) => `<div class="card"><small>${t.when}</small><strong>${t.where}</strong><span>${t.text}</span></div>`).join('')}</div></section></div>`;
}

function history() {
  const past = S.roles.filter(L.wasTried).sort((a, b) => (b.stage_date || '').localeCompare(a.stage_date || '')), by = new Map();
  if (!past.length) return '<p class="pad">Once you submit for a role, it shows up here with the casting office, what you wore and what you sent.</p>';
  for (const r of past) { const who = (r.extra?.casting || '').trim(), key = who.toLowerCase(); by.set(key, { who, items: [...(by.get(key)?.items || []), r] }); }
  const groups = [...by.values()].sort((a, b) => !a.who - !b.who);
  return `<div class="cols fitpage"><section><h2>Callbacks by kind of work</h2><ul class="rates">${L.rates(S.roles).map((g) => `<li><span>${esc(g.name)}</span><b>${g.back} of ${g.sent}</b><progress max="${g.sent}" value="${g.back}" aria-label="${esc(g.name)} callbacks"></progress></li>`).join('')}</ul></section>
    <section><h2>By casting office</h2>${groups.map((g) => `<h3>${esc(g.who || 'Casting office not added')}</h3><ul class="small">${g.items.map((r) => `<li><span>${pastText(r)}</span><button type="button" data-do="edit" data-id="${esc(r.id)}" aria-label="Edit ${esc(r.title)}">Edit</button></li>`).join('')}</ul>`).join('')}</section></div>`;
}

function calendar() {
  const start = S.week || L.startOfWeek(today()), now = today();
  const days = Array.from({ length: 28 }, (_, i) => L.addDays(start, i)), looks = THEATERS.filter((t) => S.profile.watch.includes(t.id)).map((t) => ({ t, day: L.lookDate(t.held, now) })), looksOn = (d) => looks.filter((l) => l.day === d), has = days.some((d) => L.eventsOn(d, S.roles).length || looksOn(d).length);
  return `<div class="bar"><div class="chips"><button type="button" data-do="cal" data-v="-28">Earlier</button><button type="button" data-do="cal" data-v="0">Today</button><button type="button" data-do="cal" data-v="28">Later</button></div><strong>${L.showDay(start, { month: 'short', day: 'numeric' })} to ${L.showDay(days[27], { month: 'short', day: 'numeric', year: 'numeric' })}</strong></div>
    <div class="cal">${days.map((d) => { const ev = L.eventsOn(d, S.roles), lk = looksOn(d); return `<div class="day${ev.length || lk.length ? '' : ' none'}${d === now ? ' now' : ''}"><small>${L.showDay(d)}</small>${ev.map((e) => `<button type="button" class="ev ${e.tone}" data-do="goto" data-id="${esc(e.role.id)}"><b>${e.kind}${e.time ? ' ' + L.showTime(e.time) : ''}</b>${esc(e.role.title)}</button>`).join('')}${lk.map((l) => `<button type="button" class="ev look" data-do="view" data-v="theaters"><b>Start looking</b>${l.t.name}</button>`).join('')}</div>`; }).join('')}</div>
    ${has ? '' : '<p class="pad onlysmall">Nothing in these four weeks.</p>'}`;
}

function tracker() {
  const cols = L.STAGES.filter(([id]) => id !== 'new'), tabs = `<div class="bar"><div class="chips">${chips([['now', 'Right now'], ['past', 'History']], S.past ? 'past' : 'now', 'past')}</div></div>`;
  if (S.past) return tabs + history();
  return `${tabs}<div class="board">${cols.map(([id, name]) => {
    const items = S.roles.filter((r) => r.stage === id).sort((a, b) => (b.stage_date || '').localeCompare(a.stage_date || ''));
    return `<section><h2 class="s-${id}">${name} (${items.length})</h2>${items.map((r) => `<div class="card"><strong>${esc(r.title)}</strong>${r.project ? `<span>${esc(r.project)}</span>` : ''}
      <small>${esc(id === 'callback' && r.event_date ? `Callback ${L.showDay(r.event_date)}${r.event_time ? ' at ' + L.showTime(r.event_time) : ''}` : id === 'booked' && r.work_start ? `Works ${L.showDay(r.work_start)}` : r.stage_date ? `${name} ${L.showDay(r.stage_date, { month: 'short', day: 'numeric' })}` : '')}</small>
      ${id === 'callback' && !r.event_date ? `<label class="date">When is it?<input type="date" id="cb-${esc(r.id)}" data-change="callback-date" data-id="${esc(r.id)}"></label>` : ''}
      <select id="st-${esc(r.id)}" aria-label="Status for ${esc(r.title)}" data-change="stage" data-id="${esc(r.id)}">${L.STAGES.map(([v, t]) => `<option value="${v}"${v === id ? ' selected' : ''}>${v === 'new' ? 'Back to matches' : t}</option>`).join('')}</select>
      <button type="button" class="edit" data-do="edit" data-id="${esc(r.id)}">Edit</button></div>`).join('') || '<p class="pad">None yet</p>'}</section>`;
  }).join('')}</div>`;
}

function fitPage() {
  const p = S.profile, box = (group, v, text) => `<label class="check"><input type="checkbox" id="${group}-${esc(v).replace(/\W/g, '')}" data-change="toggle" data-g="${group}" data-v="${esc(v)}"${p[group].includes(v) ? ' checked' : ''}><span>${esc(text)}</span></label>`;
  const tags = (group, list, act) => list.map((t, i) => `<li><span>${esc(t)}</span><button type="button" data-do="${act}" data-g="${group}" data-i="${i}" aria-label="Remove ${esc(t)}">Remove</button></li>`).join('');
  return `<div class="cols fitpage">
    <section><h2>Playing age</h2><form data-form="ages" class="ages"><label>From<input id="age-from" name="min" type="number" inputmode="numeric" min="0" max="120" value="${esc(p.ageMin)}"></label><label>To<input id="age-to" name="max" type="number" inputmode="numeric" min="0" max="120" value="${esc(p.ageMax)}"></label><button>Save</button></form></section>
    <section><h2>Roles you play</h2>${L.GENDERS.map(([v, t]) => box('genders', v, t)).join('')}<p>Leave all unticked to see every role.</p></section>
    <section><h2>Work</h2>${box('kinds', 'screen', 'Film, TV and commercials')}${box('kinds', 'theater', 'Theater, including musicals')}</section>
    <section><h2>Cities you’ll work in</h2><ul class="tags">${tags('cities', p.cities, 'tag-remove')}</ul><form data-form="tag" data-g="cities" class="addtask"><input id="new-city" name="text" maxlength="60" aria-label="Add a city" placeholder="Add a city"><button>Add</button></form></section>
    <section><h2>Contracts</h2>${L.UNIONS.map((u) => box('unions', u, u)).join('')}</section>
    <section><h2>Always skip</h2><p>Roles that mention these words go to the skipped list.</p><ul class="tags">${tags('skipWords', p.skipWords, 'tag-remove')}</ul><form data-form="tag" data-g="skipWords" class="addtask"><input id="new-word" name="text" maxlength="60" aria-label="Add a word to skip" placeholder="A word or phrase"><button>Add</button></form></section>
    <section><h2>Learned from “Not for me”</h2>${p.learned.length ? `<ul class="tags">${tags('learned', p.learned.map((l) => `${l.reason}: ${l.value}`), 'tag-remove')}</ul>` : '<p>Nothing yet. When you pass on a role and say why, similar ones rank lower.</p>'}</section>
    ${store.tryout ? '' : `<section><h2>Account</h2><p>${esc(S.user.email)}</p><button type="button" data-do="signout">Sign out</button></section>`}
  </div>`;
}

// ---------- add and edit ----------
function formPage() {
  const f = S.form, v = f.values, field = (k, text, type = 'text', more = '') => `<label>${text}<input id="f-${k}" name="${k}" type="${type}" value="${esc(v[k])}" ${more}></label>`;
  const pick = (k, text, list) => `<label>${text}<select id="f-${k}" name="${k}">${list.map(([a, b]) => `<option value="${esc(a)}"${(v[k] || '') === a ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  return `<section class="formpage"><h2>${f.id ? 'Edit role' : 'Add a role'}</h2>
    ${f.id ? '' : `<form data-form="paste"><label>Paste a casting alert or listing<textarea id="paste" name="text" rows="5" placeholder="Paste the text here, or skip this and fill in the form"></textarea></label><button>Fill in the form</button></form>`}
    ${f.read ? `<p class="read" role="status">${esc(f.read)}</p>` : ''}
    <form data-form="role" class="grid" novalidate>
      ${field('title', 'Role', 'text', 'maxlength="200" required')}${field('project', 'Project', 'text', 'maxlength="200"')}
      ${pick('kind', 'Work', [['screen', 'Screen'], ['theater', 'Theater']])}${field('format', 'Type', 'text', 'maxlength="200" placeholder="TV drama, guest star"')}
      ${field('city', 'City', 'text', 'maxlength="200" list="cities"')}<datalist id="cities">${S.profile.cities.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      ${pick('union_status', 'Contract', [['', 'Not listed'], ...L.UNIONS.map((u) => [u, u])])}
      <div class="pair">${field('age_min', 'Age from', 'number', 'inputmode="numeric" min="0" max="120"')}${field('age_max', 'Age to', 'number', 'inputmode="numeric" min="0" max="120"')}</div>
      ${pick('gender', 'Role is for', [['', 'Not listed'], ...L.GENDERS, ['any', 'Any gender']])}
      ${pick('how', 'How to audition', L.HOWS.map((h) => [h, h]))}
      <div class="pair">${field('due_date', 'Due date', 'date')}${field('due_time', 'Due time', 'time')}</div>
      <div class="pair">${field('event_date', 'Audition or callback', 'date')}${field('event_time', 'Time', 'time')}</div>
      <div class="pair">${field('work_start', 'Work starts', 'date')}${field('work_end', 'Work ends', 'date')}</div>
      ${field('pay', 'Pay', 'text', 'maxlength="200"')}
      ${field('casting', 'Casting office', 'text', 'maxlength="200"')}
      ${f.id ? field('wore', 'What you wore', 'text', 'maxlength="200"') + field('sent', 'What you sent', 'text', 'maxlength="200" placeholder="Take 2, dramatic monologue"') : ''}
      ${field('source', 'Where it’s listed', 'text', 'maxlength="200" placeholder="Actors Access"')}${field('url', 'Link to the full breakdown', 'url', 'maxlength="1000" placeholder="https://"')}
      <label class="wide">Your notes<textarea id="f-notes" name="notes" rows="3" maxlength="2000">${esc(v.notes)}</textarea></label>
      <div class="err wide" role="alert">${(f.errors || []).map(esc).join(' ')}</div>
      <div class="actions wide"><button class="main">Save role</button><button type="button" data-do="cancel">Cancel</button>${f.id ? `<button type="button" class="text" data-do="delete" data-id="${esc(f.id)}">Delete this role</button>` : ''}</div>
    </form></section>`;
}

// ---------- drawing ----------
function heading() {
  if (S.form) return ['', ''];
  if (S.view === 'matches') {
    const { shown } = split(), n = shown.length, soon = shown.filter((x) => { const d = L.nextDate(x.r); return d && L.daysBetween(today(), d) <= 7; }).length;
    return [S.roles.length ? (n ? `${n} role${n === 1 ? ' is' : 's are'} right for you` : 'You’re all caught up') : 'Welcome', S.roles.length ? (soon ? `${soon} due in the next 7 days` : 'Nothing due in the next 7 days') : 'Everything you audition for, in one place'];
  }
  return { calendar: ['Your next four weeks', 'Deadlines, auditions, callbacks and work days'], tracker: S.past ? ['How it’s been going', 'Every role you’ve submitted for'] : ['Where everything stands', 'Change a status as you hear back'], kit: ['Your audition kit', 'What you send, ready to grab'], theaters: ['Theater planner', 'Who to watch, and when'], fit: ['What fits me', 'These settings decide what shows up in Matches'] }[S.view];
}

function render() {
  if (S.screen === 'loading') return void (root.innerHTML = '<p class="loading">Opening your roles</p>');
  if (S.screen === 'error') return void (root.innerHTML = `<main class="auth"><h1>Callboard</h1><p>Your roles could not be loaded. Check your connection and try again.</p><button class="main" data-do="reload">Try again</button></main>`);
  if (S.screen !== 'app') return void (root.innerHTML = authScreen());
  const focus = document.activeElement?.id, [h, sub] = heading();
  root.innerHTML = `<header class="top"><div class="wrap"><div class="line"><span class="brand">Callboard</span>
      <nav aria-label="Main">${NAV.map(([id, t]) => `<button type="button" aria-current="${!S.form && S.view === id ? 'page' : 'false'}" data-do="view" data-v="${id}">${t}</button>`).join('')}</nav>
      <button type="button" class="add" data-do="add">Add a role</button></div>${h ? `<h1>${h}</h1><p>${sub}</p>` : ''}</div></header>
    ${S.offline ? '<p class="strip">No connection. This is your last saved copy, and changes won’t save.</p>' : ''}
    ${store.tryout ? '<p class="strip">Try-out version: saved on this device only.</p>' : ''}
    <main class="wrap">${S.form ? formPage() : { matches, calendar, tracker, kit: kitPage, theaters, fit: fitPage }[S.view]()}</main>`;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
const go = (patch) => { if (patch.form) toastEl.className = ''; Object.assign(S, patch); render(); scrollTo(0, 0); };

// ---------- actions ----------
const ACT = {
  undo() { const u = S.undo; S.undo = null; toastEl.className = ''; u?.(); },
  reload: () => location.reload(),
  'to-forgot': () => go({ screen: 'forgot', note: '', loginEmail: document.getElementById('email')?.value || '' }),
  'to-login': () => go({ screen: 'login', note: '' }),
  signout: async () => { try { await store.signOut(); } catch (e) { toast(problem(e)); } },
  view: (d) => { S.seen = S.profile.equitySeen; go({ view: d.v, form: null, open: false, asking: false, tape: false, kitEdit: null }); if (d.v === 'theaters') sawEquity(); },
  past: (d) => { S.past = d.v === 'past'; render(); },
  region: (d) => { S.region = d.v; render(); },
  tape: () => { S.tape = true; S.open = true; S.asking = false; render(); scrollTo(0, 0); },
  'tape-close': () => { S.tape = false; render(); },
  async copy(d) { try { await navigator.clipboard.writeText(d.v); toast('Copied.'); } catch { toast('Copying isn’t available here. Press and hold the name instead.'); } },
  'take-undo'(d) { const r = byId(d.id), takes = r.extra.takes.slice(0, -1); saveRole({ ...r, extra: { ...r.extra, takes, best: r.extra.best < takes.length ? r.extra.best : null } }); },
  'kit-edit': (d) => { S.kitEdit = { ...S.profile.kit.find((k) => k.id === d.id) }; render(); document.querySelector('.kitform').scrollIntoView({ block: 'start' }); },
  'kit-cancel': () => { S.kitEdit = null; render(); },
  'kit-remove'(d) { const old = S.profile.kit, k = old.find((x) => x.id === d.id); S.kitEdit = null; saveProfile({ ...S.profile, kit: old.filter((x) => x !== k) }, () => toast(`${k.name} removed.`, () => saveProfile({ ...S.profile, kit: [...S.profile.kit, k] }))); },
  watch(d) { const on = S.profile.watch.includes(d.id); saveProfile({ ...S.profile, watch: on ? S.profile.watch.filter((x) => x !== d.id) : [...S.profile.watch, d.id] }, () => toast(on ? 'Reminder removed.' : 'Reminder added to your calendar.')); },
  area: (d) => { S.area = d.v; render(); },
  'equity-add': (d) => go({ form: { values: L.roleFromCall(S.equity.calls.find((c) => c.id === +d.id)) } }),
  'equity-hide'(d) { const id = +d.id, live = new Set(S.equity.calls.map((c) => c.id)), old = S.profile.equityHidden; saveProfile({ ...S.profile, equityHidden: [...old.filter((x) => live.has(x)), id] }, () => toast('Hidden.', () => saveProfile({ ...S.profile, equityHidden: S.profile.equityHidden.filter((x) => x !== id) }))); },
  kind: (d) => { S.kind = d.v; S.open = false; render(); },
  open: (d) => { S.sel = d.id; S.open = true; S.asking = false; S.tape = false; render(); if (matchMedia('(max-width: 819px)').matches) scrollTo(0, 0); },
  back: () => { S.open = false; S.tape = false; render(); },
  ask: () => { S.asking = !S.asking; render(); },
  add: () => go({ form: { values: { kind: 'screen', how: 'Self-tape' } } }),
  edit: (d) => go({ form: { id: d.id, values: { ...byId(d.id), casting: byId(d.id).extra?.casting, wore: byId(d.id).extra?.wore, sent: byId(d.id).extra?.sent } } }),
  cancel: () => go({ form: null }),
  keep: (d) => { S.sel = d.id; saveRole({ ...byId(d.id), keep: true }); },
  submitted: (d) => { const r = byId(d.id); moveRole(r, 'submitted', `${r.title} moved to your tracker.`); },
  async skip(d) {
    const r = byId(d.id), lesson = L.lessonFrom(d.v, r), old = S.profile;
    const known = lesson && old.learned.some((l) => l.field === lesson.field && l.value === lesson.value && l.reason === lesson.reason);
    S.asking = false; S.open = false;
    if (!(await saveRole({ ...r, stage: 'skipped', stage_date: today(), skip_reason: d.v }))) return;
    if (lesson && !known && !(await saveProfile({ ...old, learned: [...old.learned, lesson] }))) return;
    toast(`${r.title} removed.${lesson ? ' Similar roles will rank lower.' : ''}`, async () => { await saveRole(r); if (lesson && !known) await saveProfile({ ...S.profile, learned: S.profile.learned.filter((l) => l !== lesson) }); });
  },
  delete(d) {
    const r = byId(d.id);
    S.form = null;
    change(() => { S.roles = S.roles.filter((x) => x.id !== r.id); }, () => store.deleteRole(r.id), () => toast(`${r.title} deleted.`, () => saveRole(r)));
  },
  'task-remove': (d) => { const r = byId(d.id); saveRole({ ...r, tasks: r.tasks.filter((_, i) => i !== +d.i) }); },
  cal: (d) => { S.week = +d.v ? L.addDays(S.week || L.startOfWeek(today()), +d.v) : null; render(); },
  goto(d) { const r = byId(d.id); if (r.stage !== 'new') return go({ view: 'tracker' }); const shown = split().shown.some((x) => x.r === r); return shown ? go({ view: 'matches', kind: 'all', sel: r.id, open: true, asking: false, tape: false }) : ACT.edit(d); },
  'tag-remove': (d) => saveProfile({ ...S.profile, [d.g]: S.profile[d.g].filter((_, i) => i !== +d.i) })
};

const CHANGE = {
  sort: (el) => { S.sort = el.value; render(); },
  task: (el) => { const r = byId(el.dataset.id); saveRole({ ...r, tasks: r.tasks.map((t, i) => (i === +el.dataset.i ? { ...t, done: el.checked } : t)) }); },
  stage: (el) => { const r = byId(el.dataset.id), name = L.STAGES.find(([v]) => v === el.value)[1]; moveRole(r, el.value, `${r.title} moved to ${name}.`, el.value === 'callback' && r.stage !== 'callback' ? { event_date: null, event_time: null } : {}); },
  dance: (el) => saveProfile({ ...S.profile, dance: el.checked }),
  best: (el) => { const r = byId(el.dataset.id), i = +el.dataset.i; saveRole({ ...r, extra: { ...r.extra, best: i, sent: `Take ${i + 1}` } }); },
  'callback-date': (el) => { if (el.value) saveRole({ ...byId(el.dataset.id), event_date: el.value }); },
  toggle: (el) => { const { g, v } = el.dataset, list = S.profile[g].filter((x) => x !== v); saveProfile({ ...S.profile, [g]: el.checked ? [...list, v] : list }); }
};

const friendly = (e) => (/invalid login/i.test(e?.message) ? 'That email or password isn’t right.' : /rate|too many|security purposes/i.test(e?.message) ? 'Too many tries. Wait a minute and try again.' : /same|different from the old/i.test(e?.message) ? 'Choose a password you haven’t used here before.' : /weak|at least|characters/i.test(e?.message) ? 'Choose a longer password.' : 'That didn’t work. Check your connection and try again.');

const SUBMIT = {
  async login(f) { S.loginEmail = f.email; try { await store.signIn(f.email.trim(), f.password); } catch (e) { S.note = friendly(e); render(); } },
  async forgot(f) { S.loginEmail = f.email; try { await store.sendReset(f.email.trim()); S.screen = 'login'; S.note = 'Check your email for the link.'; } catch (e) { S.note = friendly(e); } render(); },
  async password(f) { try { await store.setPassword(f.password); S.note = ''; recovering = false; await enter(S.user); toast('Password saved.'); } catch (e) { S.note = friendly(e); render(); } },
  task(f, el) { const r = byId(el.dataset.id), text = f.text.trim(); if (text) saveRole({ ...r, tasks: [...r.tasks, { text, done: false }] }); },
  paste(f) {
    const got = L.readListing(f.text, today(), S.profile.cities), n = Object.keys(got).filter((k) => !['kind', 'how'].includes(k)).length;
    S.form = { values: { ...S.form.values, ...(n ? got : {}) }, read: n ? 'Filled in what I could find. Check it before saving.' : 'I couldn’t find any details in that text. Please fill in the form.' };
    render();
  },
  async role(f) {
    const { role, errors } = L.cleanRole(f), old = S.form.id && byId(S.form.id);
    if (errors.length) { S.form = { ...S.form, values: { ...S.form.values, ...f }, errors }; render(); return document.querySelector('.err').scrollIntoView({ block: 'center' }); }
    const more = Object.fromEntries(['casting', 'wore', 'sent'].filter((k) => k in f).map((k) => [k, f[k].trim().slice(0, 200)]));
    role.extra = { ...old?.extra, ...more };
    const r = old ? { ...old, ...role } : { id: crypto.randomUUID(), stage: 'new', stage_date: null, skip_reason: null, keep: !!S.form.values.keep, tasks: L.defaultTasks(role.how), created_at: new Date().toISOString(), ...role };
    const form = S.form;
    S.form = null; S.sel = r.id;
    if (!old) S.view = 'matches';
    scrollTo(0, 0);
    const fit = L.fitOf(r, S.profile);
    if (!(await saveRole(r, () => toast(r.stage === 'new' && fit.hidden ? `Saved to the skipped list: ${fit.blockers[0]}.` : 'Saved.')))) { S.form = { ...form, values: { ...form.values, ...f } }; render(); }
  },
  slate(f) { saveProfile({ ...S.profile, slate: { name: f.name.trim(), height: f.height.trim(), city: f.city.trim() } }, () => toast('Saved.')); },
  take(f, el) { const r = byId(el.dataset.id); saveRole({ ...r, extra: { ...r.extra, takes: [...(r.extra?.takes || []), f.text.trim()] } }); },
  wore(f, el) { const r = byId(el.dataset.id); saveRole({ ...r, extra: { ...r.extra, wore: f.text.trim() } }, () => toast('Saved.')); },
  kit(f) {
    const old = S.kitEdit?.id, k = { id: old || crypto.randomUUID(), type: f.type, name: f.name.trim(), use: f.use, note: f.note.trim(), url: f.url.trim(), updated: f.updated || '' };
    const error = !k.name ? 'Give it a name.' : k.url && !link(k.url) ? 'The link should start with https://' : '';
    if (error) { S.kitEdit = { ...k, id: old, error }; return render(); }
    S.kitEdit = null;
    saveProfile({ ...S.profile, kit: old ? S.profile.kit.map((x) => (x.id === old ? k : x)) : [...S.profile.kit, k] }, () => toast('Saved.'));
  },
  ages(f) {
    const n = (v) => (v.trim() === '' ? null : Number(v)), a = n(f.min), b = n(f.max);
    if ((a == null) !== (b == null) || [a, b].some((x) => x != null && !Number.isInteger(x)) || (a != null && a > b)) return toast('Enter both ages, youngest first.');
    saveProfile({ ...S.profile, ageMin: a, ageMax: b }, () => toast('Saved.'));
  },
  tag(f, el) { const g = el.dataset.g, t = f.text.trim(); if (t && !S.profile[g].some((x) => x.toLowerCase() === t.toLowerCase())) saveProfile({ ...S.profile, [g]: [...S.profile[g], t] }); }
};

document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) ACT[b.dataset.do]?.(b.dataset); });
document.addEventListener('change', (e) => { const k = e.target.dataset?.change; if (k) CHANGE[k](e.target); });
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const el = e.target, btn = el.querySelector('button.main');
  if (btn) btn.disabled = true;
  try { await SUBMIT[el.dataset.form](Object.fromEntries(new FormData(el)), el); } finally { if (btn) btn.disabled = false; }
});

// ---------- start ----------
async function enter(user) {
  S.user = user;
  if (!user) return go({ screen: 'login', roles: [], profile: { ...L.DEFAULT_PROFILE }, form: null, view: 'matches', open: false });
  try { Object.assign(S, await store.load()); if (!recovering) go({ screen: 'app', note: '' }); loadEquity(); }
  catch (e) { console.error(e); if (!recovering) go({ screen: 'error' }); }
}
async function refresh() {
  if (S.screen !== 'app' || S.form || store.tryout || document.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  try { Object.assign(S, await store.load()); render(); loadEquity(); } catch { /* keep what is on screen */ }
}
document.addEventListener('visibilitychange', refresh);
addEventListener('online', refresh);

let recovering = false;
store.start((u) => { if (recovering) { S.user = u; return; } enter(u); }, (u) => { recovering = true; S.user = u; go({ screen: 'password', note: '' }); });
if (store.linkFailed) S.note = 'That link has expired or was already used. Tap “First time here” below to get a new one.';
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js');
