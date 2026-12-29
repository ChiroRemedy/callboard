import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../public/logic.js';

const P = { ...L.DEFAULT_PROFILE, ageMin: 35, ageMax: 48 };
const role = (o) => ({ id: 'a', title: 'Dana', project: '', kind: 'screen', format: '', city: 'Los Angeles', union_status: 'SAG-AFTRA', age_min: 38, age_max: 45, notes: '', stage: 'new', tasks: [], ...o });

test('fit: strong, unknowns lower it, blockers hide it, keep brings it back', () => {
  assert.equal(L.fitOf(role(), P).label, 'Strong fit');
  assert.equal(L.fitOf(role({ union_status: '' }), P).label, 'Good fit');
  assert.equal(L.fitOf(role({ union_status: '', city: '' }), P).label, 'Worth a look');
  assert.equal(L.fitOf(role({ age_min: 18, age_max: 20 }), P).hidden, true);
  assert.equal(L.fitOf(role({ union_status: 'Non-union' }), P).hidden, true);
  assert.equal(L.fitOf(role({ city: 'Chicago', keep: true }), P).hidden, false);
  assert.equal(L.fitOf(role({ age_max: null }), P).why[0].text, 'Plays 38 and up');
});
test('a lesson ranks similar roles lower without hiding them', () => {
  const l = L.lessonFrom('Too far', role({ city: 'Atlanta' })), f = L.fitOf(role({ city: 'Atlanta' }), { ...P, learned: [l] });
  assert.equal(f.label, 'Good fit'); assert.equal(f.hidden, false);
  assert.equal(L.lessonFrom('Just this one', role()), null);
});
test('clashes with a booking or callback, not with a submission', () => {
  const a = role({ work_start: '2027-01-11', work_end: '2027-01-15' }), b = role({ id: 'b', stage: 'booked', work_start: '2027-01-14' });
  assert.equal(L.clashOf(a, [a, b]).day, '2027-01-14');
  assert.equal(L.clashOf(a, [a, { ...b, stage: 'submitted' }]), null);
  assert.equal(L.clashOf(a, [a, { ...b, stage: 'callback', event_date: '2027-01-12' }]).day, '2027-01-12');
});
test('dates survive year ends and clock changes', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.daysBetween('2027-03-13', '2027-03-15'), 2);
  assert.equal(L.startOfWeek('2027-01-03'), '2026-12-28');
  assert.equal(L.dueLabel(role({ due_date: '2026-12-29' }), '2026-12-28').text, 'Due tomorrow');
  assert.equal(L.showTime('00:30'), '12:30 am'); assert.equal(L.showTime('12:00'), '12 pm');
});
test('reads a screen listing', () => {
  const r = L.readListing(`Project: Harbor Lights\nProject Type: TV drama\nRole: Dana Whitlock\nFemale, ages 38-45. SAG-AFTRA.\nLocation: Los Angeles, CA\nRate: Scale + 10\nSelf-tape due: Tuesday, December 29 at 12:00 pm PT\nShoot dates: Jan 11-15\nhttps://actorsaccess.com/projects/?x=1`, '2026-12-28');
  assert.deepEqual([r.title, r.project, r.format, r.city, r.age_min, r.age_max, r.union_status, r.kind, r.how], ['Dana Whitlock', 'Harbor Lights', 'TV drama', 'Los Angeles', 38, 45, 'SAG-AFTRA', 'screen', 'Self-tape']);
  assert.deepEqual([r.due_date, r.due_time, r.work_start, r.work_end, r.source], ['2026-12-29', '12:00', '2027-01-11', '2027-01-15', 'Actors Access']);
});
test('reads a theater listing, and leaves out what is not there', () => {
  const r = L.readListing('Show: The Long Table\nRole: Ruth\nEquity Principal Audition, sign up for a time slot\nAudition date: 1/8/2027\nRehearsals begin 3/9/27', '2026-12-28');
  assert.deepEqual([r.kind, r.union_status, r.how, r.event_date, r.work_start], ['theater', 'Equity', 'In person', '2027-01-08', '2027-03-09']);
  assert.equal('due_date' in r, false); assert.equal('age_min' in r, false);
  assert.equal(L.readListing('Due 2/31/2027', '2026-12-28').due_date, undefined);
});
test('form checks', () => {
  assert.deepEqual(L.cleanRole({ title: 'A' }).errors, []);
  assert.equal(L.cleanRole({ title: ' ', age_min: '40', age_max: '30', url: 'javascript:alert(1)' }).errors.length, 3);
});
test('gender: only compared once chosen, read from a listing without guessing', () => {
  const W = { ...P, genders: ['female'] };
  assert.equal(L.fitOf(role({ gender: 'male' }), P).hidden, false);
  assert.equal(L.fitOf(role({ gender: 'male' }), W).hidden, true);
  assert.equal(L.fitOf(role({ gender: 'female' }), W).label, 'Strong fit');
  assert.equal(L.fitOf(role({ gender: 'any' }), W).label, 'Strong fit');
  assert.equal(L.fitOf(role({ gender: '' }), W).label, 'Good fit');
  const g = (t) => L.readListing(t, '2026-12-28').gender;
  assert.equal(g('Role: Dana\nFemale, ages 38-45'), 'female');
  assert.equal(g('Role: Sam\nMan, 40-50'), 'male');
  assert.equal(g('Gender: Any'), 'any');
  assert.equal(g('Role: Dana\nFalls for a man she meets'), undefined);
  assert.equal(g('Male or female, 30-40'), undefined);
  assert.equal(L.cleanRole({ title: 'A', gender: 'x' }).role.gender, '');
});
test('history: a callback still counts after a pass, and offices match by name', () => {
  const past = (o) => role({ stage: 'passed', format: 'TV drama, co-star', ...o });
  const a = past({ id: 'a', extra: { casting: 'Alder Street', log: [{ s: 'submitted', d: '2026-12-01' }, { s: 'callback', d: '2026-12-05' }, { s: 'passed', d: '2026-12-09' }] } }), b = past({ id: 'b', stage: 'submitted' });
  assert.deepEqual(L.rates([a, b, role({ id: 'c' }), role({ id: 'd', stage: 'skipped' })]), [{ name: 'TV drama', sent: 2, back: 1 }]);
  assert.deepEqual(L.seenBefore(role({ id: 'z', extra: { casting: ' alder street' } }), [a, b]).map((r) => r.id), ['a']);
  assert.deepEqual(L.seenBefore(role({ id: 'z' }), [a, b]), []);
});
test('theater reminders land the month before, across the new year', () => {
  assert.equal(L.lookDate('2026-04', '2026-12-28'), '2027-03-01');
  assert.equal(L.lookDate('2026-01', '2026-12-28'), '2026-12-01');
  assert.equal(L.lookDate('2026-12', '2026-12-28'), '2027-11-01');
  assert.equal(L.lookDate('2025-09', '2026-12-28'), '2027-08-01');
  assert.equal(L.lookDate('2026-01', '2027-02-02'), '2027-12-01');
});
test('slate and file name', () => {
  assert.equal(L.slateText(role(), { name: 'Ann Lee', height: '5 foot 6', city: '' }), 'Hi, I’m Ann Lee. I’m 5 foot 6, based in Los Angeles, and I’m reading for Dana.');
  assert.equal(L.fileName(role({ title: 'Nurse / José', project: '' }), { name: 'Ann Lee' }), 'NurseJose_AnnLee.mp4');
});
test('student films and non-union work are skipped; open or unknown status is not', () => {
  const read = (t) => { const g = L.readListing(t, '2026-12-28', P.cities); return L.fitOf(role({ union_status: '', ...g, title: 'Dana', city: 'Los Angeles', age_min: 38, age_max: 45 }), P); };
  assert.equal(read('Project Type: Student Film\nRole: Dana\nSAG-AFTRA').hidden, true);
  assert.equal(read('Role: Dana\nThis is a student film shooting in LA. SAG-AFTRA').hidden, true);
  assert.equal(read('Project Type: Short film\nRole: Dana\nNon-union').hidden, true);
  assert.equal(read('Project Type: Commercial\nRole: Dana, a college student\nSAG-AFTRA').hidden, false);
  assert.equal(read('Project Type: Commercial\nRole: Dana\nUnion / Non-union').hidden, false);
  assert.equal(read('Project Type: Commercial\nRole: Dana').hidden, false);
});
