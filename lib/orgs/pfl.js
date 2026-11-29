import { fetchDOM, clean, titleCase, abs, monthIndex, inferYear, dateOnly } from '../util.js';

const BASE = 'https://pflmma.com';
export const PFL_SOURCE = { name: 'pflmma.com', url: `${BASE}/rankings` };

export async function pflEvents() {
  const $ = await fetchDOM(`${BASE}/events`);
  const out = [];
  const seen = new Set();
  let pastYear = null;
  let pastMonth = null;
  let pastCount = 0;
  $('.event-card-info').each((_, el) => {
    const $c = $(el);
    // Alt utenfor «Upcoming»-fanen er tidligere stevner (PFL har også eldre arkivfaner)
    const past = $c.closest('#nav-upcoming').length === 0;
    if (past && ++pastCount > 40) return;
    const h6 = $c.find('h6');
    const dateTxt = clean(h6.eq(0).text());
    const timeTxt = clean(h6.eq(1).text());
    const href = $c.find('a[href*="/event/"]').first().attr('href') || '';
    const slug = (href.match(/\/event\/([a-z0-9-]+)/i) || [])[1];
    const key = slug || clean($c.find('h3').first().text());
    if (seen.has(key)) return;
    seen.add(key);
    const m = dateTxt.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})/);
    let start = null;
    if (m && monthIndex(m[1]) != null) {
      const mi = monthIndex(m[1]);
      const d = Number(m[2]);
      // Tidligere stevner står nyest først: år teller ned når måneden «hopper opp»
      let y;
      if (past) {
        y = pastYear == null ? inferYear(mi, d, true) : (mi > pastMonth ? pastYear - 1 : pastYear);
        pastYear = y;
        pastMonth = mi;
      } else y = inferYear(mi, d, false);
      start = dateOnly(y, mi, d);
    }
    // PFL viser dagens dato på stevner uten fastsatt dato – de mangler klokkeslett
    const tba = !past && !timeTxt;
    out.push({
      id: `pfl-${key}`, org: 'PFL', orgId: 'pfl', sport: 'mma',
      name: clean($c.find('h3').first().text()),
      start: tba ? null : start, dateOnly: true, tba, past,
      timeText: timeTxt, venue: clean($c.find('p').first().text()),
      url: href ? abs(BASE, href) : `${BASE}/events`,
      card: slug ? { org: 'pfl', slug } : null,
    });
  });
  if (!out.length) throw new Error('Fant ingen stevner på pflmma.com');
  return out;
}

// Kampkortet bygges med JavaScript på pflmma.com, men siden har schema.org-data (JSON-LD)
// med hver kamp som et SportsEvent: «A vs B» og «Winner: X by Y».
export async function pflCard(slug) {
  const $ = await fetchDOM(`${BASE}/event/${slug}`);
  const nodes = [];
  const walk = (o, d = 0) => {
    if (!o || typeof o !== 'object' || d > 8) return;
    if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1));
    if (o['@type']) nodes.push(o);
    Object.values(o).forEach((v) => walk(v, d + 1));
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    try { walk(JSON.parse($(el).contents().text())); } catch { /* ignorer ugyldig JSON */ }
  });
  const seen = new Set();
  const fights = [];
  for (const n of nodes) {
    if (n['@type'] !== 'SportsEvent' || !/ vs /i.test(n.name || '') || seen.has(n.name)) continue;
    seen.add(n.name);
    const comp = (n.competitor || []).map((c) => clean(c.name)).filter(Boolean);
    const names = comp.length >= 2 ? comp.slice(0, 2) : clean(n.name).split(/\s+vs\.?\s+/i);
    const desc = clean(n.description);
    const m = desc.match(/Winner:\s*(.+?)\s+by\s+(.+)$/i);
    const winner = m ? clean(m[1]).toLowerCase() : '';
    fights.push({
      weightClass: '',
      fighters: names.map((nm) => ({ name: nm || 'TBA', country: '', rank: '', winner: !!winner && nm.toLowerCase() === winner })),
      result: { completed: !!m || /draw|no contest/i.test(desc), detail: m ? clean(m[2]) : (/draw|no contest/i.test(desc) ? desc : '') },
    });
  }
  const main = nodes.find((n) => n['@type'] === 'SportsEvent' && !/ vs /i.test(n.name || ''));
  return { name: clean(main && main.name) || clean($('title').text()).replace(/\s*\|.*$/, ''), venue: clean(main && main.description), url: `${BASE}/event/${slug}`, fights };
}

export async function pflRankings() {
  const $ = await fetchDOM(`${BASE}/rankings`);
  const divisions = [];
  $('.rankings-box').each((_, el) => {
    const $b = $(el);
    const name = titleCase($b.find('.ranking-title h5').first().text());
    if (!name) return;
    const vacant = $b.find('.top-img-box.is-vacant').length > 0;
    const champH4 = $b.find('h4').first();
    champH4.find('br').replaceWith(' ');
    const champ = titleCase(champH4.text());
    const ranked = [];
    $b.find('.ranking-line').each((__, l) => {
      const $l = $(l);
      ranked.push({ rank: clean($l.find('.black-box span').first().text()), name: clean($l.find('.name-box h6').first().text()), change: '' });
    });
    const p4p = /p4p|pound/i.test(name);
    divisions.push({
      name: name.replace(/Men's P4p Top Rank/i, "Pound-for-pound (menn)"),
      champion: p4p ? null : vacant || !champ || /vacant/i.test(champ) ? { name: 'Ledig', note: '' } : { name: champ, note: 'Champion' },
      ranked: ranked.filter((r) => r.name),
    });
  });
  if (!divisions.length) throw new Error('Fant ingen rankinger på pflmma.com');
  return { id: 'pfl', org: 'PFL', sport: 'mma', title: 'PFL', source: PFL_SOURCE, divisions };
}
