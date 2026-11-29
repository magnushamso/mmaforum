import { fetchJSON } from './util.js';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/mma';

// ESPN bruker amerikansk østkysttid for ?dates=
export function etDate(iso) {
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}${g('month')}${g('day')}`;
}

// Kalender: alle stevner i inneværende (og neste) sesong.
export async function leagueCalendar(league) {
  const year = new Date().getUTCFullYear();
  const urls = [`${BASE}/${league.slug}/scoreboard`, `${BASE}/${league.slug}/scoreboard?dates=${year + 1}`];
  const results = await Promise.allSettled(urls.map((u) => fetchJSON(u)));
  const seen = new Map();
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const lg = (r.value.leagues || [])[0];
    for (const c of (lg && lg.calendar) || []) {
      if (!c || !c.startDate || !c.label) continue;
      const ref = c.event && c.event.$ref ? c.event.$ref : '';
      const id = (ref.match(/events\/(\d+)/) || [])[1] || `${c.label}|${c.startDate}`;
      seen.set(id, {
        id: `espn-${id}`, org: league.name, orgId: league.slug, sport: 'mma', name: c.label,
        start: c.startDate, dateOnly: false, venue: '', fallback: true,
        url: `https://www.espn.com/mma/schedule/_/league/${league.slug}`,
        card: { org: 'espn', league: league.slug, date: etDate(c.startDate), name: c.label },
      });
    }
  }
  if (!seen.size && results.every((r) => r.status === 'rejected')) throw results[0].reason;
  return [...seen.values()];
}

function fighter(comp) {
  const a = comp.athlete || {};
  const rec = (comp.records || []).find((r) => r.type === 'total' || r.name === 'overall') || (comp.records || [])[0];
  return {
    name: a.displayName || a.fullName || 'TBA',
    country: (a.flag && a.flag.alt) || '',
    flag: (a.flag && a.flag.href) || '',
    record: (rec && rec.summary) || '',
    winner: comp.winner === true,
    order: comp.order ?? 0,
  };
}

function resultText(c) {
  const st = c.status || {};
  const t = st.type || {};
  const res = st.result || c.result || {};
  const method = res.displayName || res.shortDisplayName || res.description || res.name || '';
  const parts = [];
  if (method) parts.push(method);
  if (t.completed && st.period) parts.push(`R${st.period}${st.displayClock && st.displayClock !== '-' ? ' ' + st.displayClock : ''}`);
  return { state: t.state || 'pre', completed: !!t.completed, detail: parts.join(' · ') || (t.completed ? 'Ferdig' : ''), when: t.shortDetail || '' };
}

// Kampkort for ett stevne.
export async function eventCard(slug, date, name) {
  const j = await fetchJSON(`${BASE}/${slug}/scoreboard?dates=${date}`);
  const events = j.events || [];
  let ev = events.find((e) => name && e.name === name) || events[0];
  if (!ev) return { name: name || '', fights: [] };
  const venue = ev.venues && ev.venues[0];
  const fights = (ev.competitions || []).map((c) => {
    const comps = (c.competitors || []).map(fighter).sort((a, b) => a.order - b.order);
    return {
      id: c.id,
      weightClass: (c.type && (c.type.abbreviation || c.type.text || c.type.name)) || '',
      start: c.date || c.startDate,
      fighters: comps.map((x) => ({ name: x.name, country: x.country, rank: '', record: x.record, winner: x.winner })),
      result: (() => { const r = resultText(c); return { completed: r.completed, detail: r.detail }; })(),
    };
  });
  // ESPN lister ofte prelims først – vis hovedkampen øverst.
  fights.reverse();
  const v = (ev.competitions && ev.competitions[0] && ev.competitions[0].venue) || venue || {};
  const addr = v.address || {};
  return {
    name: ev.name, venue: [v.fullName, addr.city, addr.country].filter(Boolean).join(', '),
    url: `https://www.espn.com/mma/fightcenter/_/id/${ev.id}/league/${slug}`, fights,
  };
}
