// Where to look and roughly when. Dates are from each theater's last known call, checked in December 2026.
const B = 'https://www.broadwayworld.com/equity-audition/', J = 'https://playbill.com/job/';
export const REGIONS = [['la', 'Auditions in LA'], ['ca', 'California'], ['ny', 'New York'], ['atl', 'Atlanta'], ['more', 'Elsewhere']];

/** held: the month of the last call. */
export const THEATERS = [
  { id: 'theatreworks', region: 'la', name: 'TheatreWorks Silicon Valley', place: 'Bay Area', last: 'Apr 2, 2026', held: '2026-04', url: B + 'TheatreWorks-Silicon-Valley-2026-27-Season-TheatreWorks-Silicon-Valley-2026-50196' },
  { id: 'pioneer', region: 'la', name: 'Pioneer Theatre Company', place: 'Salt Lake City', last: 'Apr 10, 2026', held: '2026-04', url: B + 'Pioneer-Theatre-Company-2026-27-Season-Pioneer-Theatre-Company-2026-50107' },
  { id: 'act', region: 'la', name: 'American Conservatory Theater', place: 'San Francisco', last: 'Apr 2026', held: '2026-04', url: J + 'american-conservatory-theater-2026-27-season-la-epa-04-27-26/170eceb5-bcb3-42fe-a33d-7c3f4118180d' },
  { id: 'arvada', region: 'la', name: 'Arvada Center', place: 'Denver area', last: 'Apr 29, 2026', held: '2026-04', url: J + 'arvada-center-for-the-arts-2026-27-season-la-epa-04-29-26/9e1659e4-8949-47fe-9cd5-69d3b61046c1' },
  { id: 'berkeley', region: 'la', name: 'Berkeley Rep', place: 'Bay Area', last: 'May 7, 2026', held: '2026-05', url: B + 'Berkeley-Repertory-Theatre-2026-27-Season-Berkeley-Repertory-Theatre-2026-50608' },
  { id: 'denver', region: 'la', name: 'Denver Center', place: 'Denver', last: 'May 11 and 12, 2026', held: '2026-05', url: 'https://denvercenter.org/casting' },
  { id: 'osf', region: 'la', name: 'Oregon Shakespeare Festival', place: 'Ashland', last: 'Jun 4, 2026', held: '2026-06', url: 'https://web.playbill.com/job/oregon-shakespeare-festival-2027-season-la-epa-06-04-26/a983e53f-117e-4f07-84ed-ff0857b068c6' },
  { id: 'lajolla', region: 'la', name: 'La Jolla Playhouse', place: 'La Jolla', last: 'Dec 14, 2026', held: '2026-12', url: J + 'la-jolla-playhouse-2027-28-season-la-epa-12-14-26/21200418-e489-4111-9846-1f18c126e4a8' },
  { id: 'tuacahn', region: 'la', name: 'Tuacahn', place: 'Utah, musicals', last: 'every January for two seasons', held: '2026-01', url: B + 'Tuacahn-Center-for-the-Arts-2027-28-Season-Tuacahn-Center-for-the-Arts-2027-52661' },
  { id: 'lamirada', region: 'ca', name: 'La Mirada Theatre / McCoy Rigby', place: 'La Mirada, musicals', last: 'Mar 9, 2026', held: '2026-03', url: B + 'ANASTASIA-Actors-Theater-SeriesInc--2026-49993' },
  { id: 'mtw', region: 'ca', name: 'Musical Theatre West', place: 'Long Beach, musicals', last: 'Mar 14, 2026', held: '2026-03', url: B + 'JOSEPH-AND-THE-AMAZING-TECHNICOLOR-DREAMCOAT-Musical-Theatre-West-2026-49851' },
  { id: 'laguna', region: 'ca', name: 'Laguna Playhouse', place: 'Laguna Beach', last: 'Mar 24, 2026', held: '2026-03', url: J + 'laguna-playhouse-2026-27-season-la-epa-03-24-26/500f3fd8-7b7f-4668-9545-5c82f0431663' },
  { id: 'scr', region: 'ca', name: 'South Coast Repertory', place: 'Costa Mesa', last: 'May 5, 2026', held: '2026-05', url: B + 'South-Coast-Repertory-2026-27-Season-South-Coast-Repertory-2026-50641' },
  { id: 'pasadena', region: 'ca', name: 'Pasadena Playhouse', place: 'Pasadena', last: 'May 29, 2026', held: '2026-05', url: B + 'pasadena-playhouse-2026-27-season-pasadena-playhouse-2026-50967' },
  { id: 'geffen', region: 'ca', name: 'Geffen Playhouse', place: 'Los Angeles', last: 'Jul 27 and 28, 2026', held: '2026-07', url: J + 'geffen-playhouse-2026-27-season-la-epa-07-27-26-07-28-26/e552d492-810f-47c4-8625-39fdc7d09b2f' },
  { id: 'oldglobe', region: 'ca', name: 'Old Globe', place: 'San Diego', last: 'Sep 22, 2025', held: '2025-09', url: 'https://broadwayworld.com/equity-audition/Old-Globe-2026-Season-Old-Globe-2025-48207' },
  { id: 'musiccircus', region: 'ca', name: 'Broadway at Music Circus', place: 'Sacramento, musicals', last: 'Dec 14, 2026', held: '2026-12', url: B + 'Broadway-at-Music-Circus-2027-Season-Broadway-Sacramento-2027-53048' },
  { id: 'offbway', region: 'ny', name: 'Off-Broadway group auditions', place: 'New York, several theaters in one trip', last: 'Jul 13 to 15, 2026', held: '2026-07', url: J + 'institutional-off-broadway-group-auditions-2026-nyc-epa-07-13-26-07-14-26-07-15-26/2903d1ce-84cd-40d1-b8c9-5f837e65af6e' },
  { id: 'outfit', region: 'atl', name: 'Theatrical Outfit', place: 'Atlanta, took video from out of town', last: 'May 8, 2026', held: '2026-05', url: B + 'Theatrical-Outfit-2026-27-Season-Theatrical-Outfit-2026-50693' },
  { id: 'fifth', region: 'more', name: '5th Avenue Theatre', place: 'Seattle, musicals', last: 'Mar 17 and 19, 2026', held: '2026-03', url: J + '5th-avenue-theatre-2026-27-season-seattle-wa-epa-03-17-26-03-19-26/ccecc4c8-53c4-476e-bce9-6113aa82f924' },
  { id: 'goodman', region: 'more', name: 'Goodman', place: 'Chicago, email if you can’t attend', last: 'Jun 9 to 11, 2026', held: '2026-06', url: B + 'Goodman-Theatre-2026-27-Season-Goodman-Theatre-2026-51138' },
  { id: 'arena', region: 'more', name: 'Arena Stage', place: 'Washington, DC, in person', last: 'Jun 17, 2026', held: '2026-06', url: B + 'ARENA-STAGE-2026-27-SEASON--ACT-1--Arena-Stage-2026-51245' }
];

/** Announced calls. Each one disappears after its last day. */
export const CALLS = [
  { until: '2027-01-13', when: 'Jan 12 and 13', name: 'Theatre SilCo, Colorado', text: 'In North Hollywood. Two contrasting monologues, 1 minute each.', url: B + 'Theatre-SilCo-2027-Season-Theatre-SilCo-2027-53076',
    add: { keep: true, title: 'Principal roles', project: 'Theatre SilCo 2027 season', kind: 'theater', format: 'Season call', city: 'Silverthorne, Colorado', how: 'In person', union_status: 'Equity', event_date: '2027-01-12', event_time: '09:00', source: 'BroadwayWorld', notes: 'Auditions in North Hollywood, Jan 12 and 13.' } },
  { until: '2027-01-26', when: 'Jan 25 and 26', name: 'Atlanta Unifieds', text: 'One audition seen by many companies. It is full, with a free waitlist.', url: 'https://www.georgiatheatreconference.com/unifieds' }
];

export const TRIPS = [
  { when: 'April to mid-May', where: 'Stay home in Los Angeles', text: 'Six out-of-town theaters held calls here between Apr 2 and May 12 last season.' },
  { when: 'Early May', where: 'Atlanta, by video', text: 'Theatrical Outfit held its call May 8 and took video from out of town until May 15.' },
  { when: 'Mid-July', where: 'New York', text: 'The Off-Broadway group auditions ran Jul 13 to 15.' }
];
