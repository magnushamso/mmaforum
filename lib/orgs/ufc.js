import { fetchDOM, clean, abs } from '../util.js';

const BASE = 'https://www.ufc.com';
export const UFC_SOURCE = { name: 'UFC.com', url: `${BASE}/rankings` };

function eventName(slug, head) {
  const n = (slug.match(/^ufc-(\d+)$/) || [])[1];
  if (n) return `UFC ${n}: ${head}`;
  if (/fight-night/.test(slug)) return `UFC Fight Night: ${head}`;
  return head.toUpperCase().startsWith('UFC') ? head : `UFC: ${head}`;
}

export async function ufcEvents() {
  const pages = await Promise.allSettled([fetchDOM(`${BASE}/events`), fetchDOM(`${BASE}/events?page=1`)]);
  if (pages[0].status === 'rejected') throw pages[0].reason;
  const seen = new Map();
  for (const p of pages) {
    if (p.status !== 'fulfilled') continue;
    const $ = p.value;
    $('.c-card-event--result').each((_, el) => {
      const $c = $(el);
      const a = $c.find('.c-card-event--result__headline a').first();
      const href = a.attr('href') || '';
      const slug = (href.match(/\/event\/([a-z0-9-]+)/) || [])[1];
      if (!slug || seen.has(slug)) return;
      const d = $c.find('.c-card-event--result__date').first();
      const ts = Number(d.attr('data-main-card-timestamp') || d.attr('data-prelims-card-timestamp') || d.attr('data-early-card-timestamp') || 0);
      const loc = $c.find('.c-card-event--result__location');
      const venue = [clean(loc.find('.field--name-taxonomy-term-title').first().text()), clean(loc.find('.field--name-location').first().text())].filter(Boolean).join(', ') || clean(loc.text());
      seen.set(slug, {
        id: `ufc-${slug}`, org: 'UFC', orgId: 'ufc', sport: 'mma',
        name: eventName(slug, clean(a.text())),
        start: ts ? new Date(ts * 1000).toISOString() : null, dateOnly: false,
        venue, url: abs(BASE, href), card: { org: 'ufc', slug },
      });
    });
  }
  return [...seen.values()];
}

export async function ufcCard(slug) {
  const $ = await fetchDOM(`${BASE}/event/${slug}`);
  const fights = [];
  $('.c-listing-fight').each((_, el) => {
    const $f = $(el);
    const ranks = $f.find('.c-listing-fight__ranks-row .js-listing-fight__corner-rank');
    const corner = (side, i) => {
      const $c = $f.find(`.c-listing-fight__corner--${side}`).first();
      const outcome = ($c.find('[class*="c-listing-fight__outcome--"]').attr('class') || '').match(/outcome--(\w+)/);
      return {
        name: clean($f.find(`.c-listing-fight__corner-name--${side}`).first().text()) || 'TBA',
        country: clean($f.find(`.c-listing-fight__country--${side} .c-listing-fight__country-text`).first().text()),
        rank: clean(ranks.eq(i).text()),
        winner: !!(outcome && outcome[1] === 'win'),
        outcome: outcome ? outcome[1] : '',
      };
    };
    const $r = $f.find('.c-listing-fight__results--desktop').first();
    const round = clean($r.find('.round').first().text());
    const time = clean($r.find('.time').first().text());
    const method = clean($r.find('.method').first().text());
    const red = corner('red', 0);
    const blue = corner('blue', 1);
    const completed = !!(method || red.outcome || blue.outcome);
    fights.push({
      weightClass: clean($f.find('.c-listing-fight__class-text').first().text()),
      fighters: [red, blue],
      result: { completed, detail: [method, round && `R${round}`, time].filter(Boolean).join(' · ') },
    });
  });
  return { name: clean($('title').text()).replace(/\s*\|.*$/, ''), url: `${BASE}/event/${slug}`, fights };
}

export async function ufcRankings() {
  const $ = await fetchDOM(`${BASE}/rankings`);
  const divisions = [];
  const seen = new Set();
  $('.view-grouping').each((_, el) => {
    const $g = $(el);
    const name = clean($g.find('.view-grouping-header').first().text());
    if (!name || seen.has(name)) return;
    seen.add(name);
    const champName = clean($g.find('.rankings--athlete--champion h5').first().text());
    const champNote = clean($g.find('.rankings--athlete--champion h6').first().text());
    const ranked = [];
    $g.find('tbody tr').each((__, tr) => {
      const $t = $(tr);
      const nm = clean($t.find('.views-field-title').text());
      if (!nm) return;
      ranked.push({ rank: clean($t.find('.views-field-weight-class-rank, .views-field-meta-weight-class-rank').first().text()), name: nm, change: clean($t.find('.views-field-weight-class-rank-change, .views-field-meta-weight-class-rank-change').first().text()) });
    });
    // Pound-for-pound har ingen champion – UFC viser bare #1 øverst på listen
    const p4p = /pound/i.test(name);
    divisions.push({ name, champion: champName && !p4p ? { name: champName, note: champNote } : null, ranked });
  });
  if (!divisions.length) throw new Error('Fant ingen rankinger på UFC.com');
  return { id: 'ufc', org: 'UFC', sport: 'mma', title: 'UFC', source: UFC_SOURCE, divisions };
}
