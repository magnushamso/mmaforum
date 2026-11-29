import { fetchDOM, clean, abs } from '../util.js';

const BASE = 'https://www.onefc.com';
export const ONE_SOURCE = { name: 'onefc.com', url: `${BASE}/athlete-rankings/` };

export async function oneEvents() {
  const $ = await fetchDOM(`${BASE}/events/`);
  const seen = new Map();
  $('a.title').each((_, el) => {
    const $a = $(el);
    const href = $a.attr('href') || '';
    const slug = (href.match(/\/events\/([a-z0-9-]+)/i) || [])[1];
    if (!slug || seen.has(slug)) return;
    // Nærmeste forelder som inneholder akkurat dette stevnet og en dato
    const $box = $a.parents().filter((__, p) => $(p).find('.datetime').length > 0).first();
    if (!$box.length || $box.find('a.title').length > 1) return;
    const ts = Number(($box.find('.datetime').first().attr('data-timestamp') || '').replace(/\D/g, ''));
    seen.set(slug, {
      id: `one-${slug}`, org: 'ONE', orgId: 'one', sport: 'mma',
      name: clean($a.text()),
      start: ts ? new Date(ts * 1000).toISOString() : null, dateOnly: false,
      venue: clean($box.find('.location').first().text()),
      url: abs(BASE, href), card: { org: 'one', slug },
    });
  });
  if (!seen.size) throw new Error('Fant ingen stevner på onefc.com');
  return [...seen.values()];
}

export async function oneCard(slug) {
  const $ = await fetchDOM(`${BASE}/events/${slug}/`);
  const fights = [];
  $('.event-matchup').each((_, el) => {
    const $m = $(el);
    const names = $m.find('.stats tr.vs td');
    const countries = $m.find('.stats tr').eq(1).find('td');
    const win1 = $m.find('.face1 .sticker.is-win').length > 0;
    const win2 = $m.find('.face2 .sticker.is-win').length > 0;
    const $st = $m.find('.sticker.is-win').first();
    const method = clean($st.find('span.opacity-50').first().text()) || clean($st.find('span').last().text());
    const f = (i, w) => ({ name: clean(names.eq(i).text()) || 'TBA', country: clean(countries.eq(i).text()), rank: '', winner: w });
    fights.push({
      weightClass: clean($m.find('.title').first().text()),
      fighters: [f(0, win1), f(1, win2)],
      result: { completed: win1 || win2 || $m.find('.sticker.is-draw, .sticker.is-nc').length > 0, detail: method },
    });
  });
  return { name: clean($('title').text()).replace(/\s*-\s*ONE Championship.*$/, ''), url: `${BASE}/events/${slug}/`, fights };
}

export async function oneRankings() {
  const $ = await fetchDOM(`${BASE}/athlete-rankings/`);
  const divisions = [];
  $('.ranking-section').each((_, el) => {
    const $s = $(el);
    const name = clean($s.find('h3.ranking-header').first().text());
    if (!name) return;
    let champion = null;
    const ranked = [];
    $s.find('table tr').each((__, tr) => {
      const $t = $(tr);
      const rank = clean($t.find('td.rank').text());
      const nm = clean($t.find('td.name').text());
      if (!nm) return;
      const country = clean($t.find('td.country').text());
      if (/champion/i.test(rank)) champion = { name: nm, note: 'World Champion', country };
      else ranked.push({ rank, name: nm, country, change: '' });
    });
    divisions.push({ name, champion, ranked });
  });
  if (!divisions.length) throw new Error('Fant ingen rankinger på onefc.com');
  return { id: 'one', org: 'ONE', sport: 'mma', title: 'ONE Championship', source: ONE_SOURCE, divisions };
}

const sportOf = (t) => (/grappling/i.test(t) ? 'grappling' : /mma/i.test(t) ? 'mma' : 'striking');

export async function oneChampions() {
  const $ = await fetchDOM(`${BASE}/world-champions/`);
  const rows = [];
  let pending = null;
  $('h4.champion-title, h3').each((_, el) => {
    const $e = $(el);
    if ($e.is('h4')) { pending = clean($e.text()); return; }
    if (pending) {
      // «Welterweight Submission Grappling & Lightweight MMA» → én rad per tittel
      pending.replace(/\s*World Champion$/i, '').split(/\s*&\s*/).forEach((t) => rows.push({ title: clean(t), name: clean($e.text()) }));
      pending = null;
    }
  });
  if (!rows.length) throw new Error('Fant ingen champions på onefc.com');
  const src = { name: 'onefc.com', url: `${BASE}/world-champions/` };
  const group = (sport, title) => ({
    id: `one-${sport}`, org: 'ONE', sport: sport === 'striking' ? 'mma' : sport, title, source: src,
    headers: ['Tittel', 'Champion'],
    rows: rows.filter((r) => sportOf(r.title) === sport).map((r) => [r.title, r.name]),
  });
  return [group('mma', 'ONE – MMA'), group('striking', 'ONE – Muay Thai og kickboksing'), group('grappling', 'ONE – Submission grappling')].filter((g) => g.rows.length);
}
