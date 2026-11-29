import { fetchJSON, clean } from '../util.js';

// IBF publiserer et åpent JSON-API med egne ratinger og alle fire verdensmestere (IBF, WBA, WBC, WBO).
const API = 'https://www.ibf-usba-boxing.com/wp-json/ratings/v1/filter';
const PAGE = 'https://www.ibf-usba-boxing.com/ratings/';

function person(s) {
  const first = String(s || '').split(';')[0];
  const [name = '', country = ''] = first.split(',').map(clean);
  if (!name) return null;
  if (/vacant/i.test(name)) return { name: 'Ledig', country: '' };
  return { name, country };
}
const decode = (s) => clean(String(s || '').replace(/&#8211;|&ndash;/g, '–').replace(/&amp;/g, '&'));

async function latest(org) {
  const first = await fetchJSON(`${API}?weight=heavyweight&org=${org}`);
  const month = first && first[0] && first[0].rating_month;
  if (!month) throw new Error('IBF: fant ingen ratingmåned');
  const all = await fetchJSON(`${API}?date=${month}&org=${org}&ppp=-1`);
  return { month, items: (all || []).sort((a, b) => Number(b.sort_weight || 0) - Number(a.sort_weight || 0)) };
}

const division = (wc) => {
  const w = decode(wc);
  const name = w.replace(/\s*\(.*$/, '');
  const lbs = (w.match(/\(([^)]*LBS?)\)/i) || [])[1] || '';
  return lbs ? `${name} (${lbs.replace(/\s+/g, ' ')})` : name;
};
const monthLabel = (m) => `${m.slice(6, 8)}.${m.slice(4, 6)}.${m.slice(0, 4)}`;

export async function boxing(org = 'ibf') {
  const female = org === 'ibf-female';
  const { month, items } = await latest(org);
  const src = { name: 'IBF (ibf-usba-boxing.com)', url: PAGE };
  const label = female ? 'kvinner' : 'menn';
  const rankings = {
    id: female ? 'ibf-w' : 'ibf', org: 'IBF', sport: 'boxing', title: `Boksing ${label} – IBF-ratinger`, updated: monthLabel(month), source: src,
    divisions: items.map((it) => {
      const champ = person(it.champ);
      const interim = person(it.interim_champ);
      const ranked = String(it.ratings || '').split(';').map((x, i) => {
        const p = person(x);
        return p ? { rank: String(i + 1), name: p.name, country: p.country, change: '' } : null;
      }).filter(Boolean);
      return {
        name: division(it.wc),
        champion: champ ? { name: champ.name, note: 'IBF-mester', country: champ.country } : null,
        interim: interim ? { name: interim.name, note: 'Interim' } : null,
        ranked,
      };
    }),
  };
  const champions = {
    id: female ? 'box-w' : 'box-m', org: 'Boksing', sport: 'boxing', title: `Boksing ${label} – verdensmestere`, updated: monthLabel(month), source: src,
    headers: ['Vektklasse', 'IBF', 'WBA', 'WBC', 'WBO'],
    rows: items.map((it) => [division(it.wc), ...['champ', 'wba', 'wbc', 'wbo'].map((k) => {
      const p = person(it[k]);
      return p ? p.name : '–';
    })]),
  };
  return { rankings, champions };
}
