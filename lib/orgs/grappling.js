import { fetchDOM, fetchJSON, clean, abs, monthIndex, dateOnly } from '../util.js';

// ---------- ADCC ----------
const ADCC = 'https://adcombat.com';

function adccList($, past) {
  const out = [];
  $('.rw-list-container article').each((_, el) => {
    const $a = $(el);
    const link = $a.find('h2.entry-title a').first();
    const name = clean(link.text());
    if (!name) return;
    const mi = monthIndex($a.find('.rw-date-month').first().text());
    const d = Number(clean($a.find('.rw-date-day').first().text()));
    const y = Number(clean($a.find('.rw-date-year').first().text()));
    const href = link.attr('href') || '';
    out.push({
      id: `adcc-${(href.match(/adcc-events\/([^/]+)/) || [])[1] || name}`,
      org: 'ADCC', orgId: 'adcc', sport: 'grappling', name,
      start: dateOnly(y, mi, d), dateOnly: true, past,
      venue: clean($a.find('.rw-event-location').first().text()).slice(0, 120),
      url: abs(ADCC, href), card: null,
      major: /world|worlds|trials|championship/i.test(name),
    });
  });
  return out;
}

export async function adccEvents() {
  const [up, past] = await Promise.allSettled([fetchDOM(`${ADCC}/adcc-events/`), fetchDOM(`${ADCC}/adcc-events/results/`)]);
  if (up.status === 'rejected' && past.status === 'rejected') throw up.reason;
  return [
    ...(up.status === 'fulfilled' ? adccList(up.value, false) : []),
    ...(past.status === 'fulfilled' ? adccList(past.value, true) : []),
  ];
}

// ---------- IBJJF ----------
const IBJJF = 'https://ibjjf.com';
const MAJOR = /^(World Adult|World Master|World NoGi|Pan|European|Brasileiro|American Nationals|Asian|Pan Pacific|South America|BJJ Pro|Special Events)$/i;

export async function ibjjfEvents() {
  const j = await fetchJSON(`${IBJJF}/api/v1/events/calendar.json`, {
    headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: `${IBJJF}/events/calendar` }, timeout: 14000,
  });
  const list = (j && j.infosite_events) || [];
  const year = new Date().getUTCFullYear();
  return list
    .filter((e) => MAJOR.test(clean(e.championshipType)) && e.year >= year - 1)
    .map((e) => {
      const mi = monthIndex(e.month);
      return {
        id: `ibjjf-${e.id}`, org: 'IBJJF', orgId: 'ibjjf', sport: 'grappling',
        name: clean(e.name), start: dateOnly(e.year, mi, e.startDay), dateOnly: true,
        dateText: `${e.intervalDays || ''} ${e.year}`.trim(),
        past: e.status === 'finished',
        venue: [clean(e.local), clean(e.city)].filter(Boolean).join(', '),
        url: e.pageUrl ? abs(IBJJF, e.pageUrl) : `${IBJJF}/events/calendar`, card: null, major: true,
      };
    });
}
