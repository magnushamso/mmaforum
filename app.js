(() => {
  'use strict';

  // ---------- Branding etter domene ----------
  const SITES = {
    mma: { name: 'MMAforum', logo: 'M', accent: '#d7263d', title: 'MMAforum', tagline: 'MMA, grappling og boksing – kamper, resultater, rankinger og champions' },
    sub: { name: 'Submission', logo: 'S', accent: '#1f9aa8', title: 'Submission', tagline: 'Grappling, MMA og boksing – kamper, resultater, rankinger og champions' },
  };
  const host = location.hostname;
  const site = /submission/i.test(host) || new URLSearchParams(location.search).get('site') === 'sub' ? SITES.sub : SITES.mma;
  document.documentElement.style.setProperty('--accent', site.accent);
  document.getElementById('brandName').textContent = site.name;
  document.getElementById('logo').textContent = site.logo;
  document.getElementById('tagline').textContent = site.tagline;
  document.title = `${site.title} – kamper, resultater, rankinger og champions`;
  const fav = document.querySelector('link[rel=icon]');
  fav.href = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='${site.accent}'/><text x='16' y='22' font-size='16' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>${site.logo}</text></svg>`)}`;

  // ---------- Hjelpere ----------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
  const TZ = 'Europe/Oslo';
  const fmt = (iso, o) => new Intl.DateTimeFormat('nb-NO', { timeZone: TZ, ...o }).format(new Date(iso));
  const day = (iso) => fmt(iso, { day: 'numeric' });
  const mon = (iso) => fmt(iso, { month: 'short' }).replace('.', '');
  const longDate = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = (iso) => fmt(iso, { hour: '2-digit', minute: '2-digit' });
  const ago = (iso) => {
    if (!iso) return '';
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 60) return `${Math.max(m, 1)} min siden`;
    if (m < 1440) return `${Math.round(m / 60)} t siden`;
    const d = Math.round(m / 1440);
    return d < 8 ? `${d} d siden` : fmt(iso, { day: 'numeric', month: 'short' });
  };
  const WEIGHT = {
    'Heavyweight': 'Tungvekt', 'Light Heavyweight': 'Lett tungvekt', 'Middleweight': 'Mellomvekt', 'Welterweight': 'Weltervekt',
    'Lightweight': 'Lettvekt', 'Featherweight': 'Fjærvekt', 'Bantamweight': 'Bantamvekt', 'Flyweight': 'Fluevekt', 'Strawweight': 'Stråvekt',
    "Women's Bantamweight": 'Bantamvekt (K)', "Women's Flyweight": 'Fluevekt (K)', "Women's Strawweight": 'Stråvekt (K)', "Women's Featherweight": 'Fjærvekt (K)',
    'Catchweight': 'Catchweight', 'Cruiserweight': 'Cruiservekt',
    "Men's Pound-for-Pound Top Rank": 'Pound-for-pound (menn)', "Women's Pound-for-Pound Top Rank": 'Pound-for-pound (kvinner)',
    "Women's Bantamweight Title": 'Bantamvekt (K)',
  };
  const WEIGHT_LC = Object.fromEntries(Object.entries(WEIGHT).map(([k, v]) => [k.toLowerCase(), v]));
  const wc = (s) => {
    const t = String(s || '').trim();
    const m = t.match(/^(.*?)(\s+(?:title\s+)?bout)?$/i);
    const base = (m ? m[1] : t).toLowerCase();
    const no = WEIGHT_LC[base];
    if (no) return no + (/title/i.test(t) ? ' – tittelkamp' : '');
    return t;
  };
  const SPORT = { mma: 'MMA', grappling: 'Grappling', boxing: 'Boksing' };

  const cache = {};
  async function api(path) {
    if (cache[path]) return cache[path];
    const p = fetch(path).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Feil ${r.status}`);
      return j;
    });
    cache[path] = p;
    p.catch(() => delete cache[path]);
    return p;
  }

  const view = $('#view');
  const filters = $('#filters');
  const loading = (t = 'Laster …') => { view.innerHTML = `<div class="state">${esc(t)}</div>`; };
  const error = (e, retry) => {
    view.innerHTML = `<div class="state err">Kunne ikke hente data: ${esc(e.message)}<br><br><button class="btn" id="retry">Prøv igjen</button></div>`;
    $('#retry').onclick = retry;
  };
  const setUpdated = (iso, src) => { $('#updated').textContent = iso ? `Sist hentet ${fmt(iso, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${src ? ' fra ' + src : ''}.` : ''; };

  // ---------- Filter-UI ----------
  const state = { org: 'all', sport: 'all', q: '', pastShown: 30 };
  const isSub = site === SITES.sub;
  function chips(options, key, onChange, withSearch) {
    filters.innerHTML = options.map(([v, l]) => `<button class="chip${state[key] === v ? ' active' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('') +
      (withSearch ? `<input class="search" type="search" placeholder="${esc(withSearch)}" value="${esc(state.q)}" aria-label="Søk">` : '');
    filters.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { state[key] = b.dataset.v; filters.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b)); onChange(); }));
    const s = $('.search', filters);
    if (s) s.oninput = () => { state.q = s.value; onChange(); };
  }
  const match = (txt) => !state.q || txt.toLowerCase().includes(state.q.trim().toLowerCase());

  // ---------- Stevner ----------
  const ORG_ORDER = ['ufc', 'pfl', 'one', 'adcc', 'ibjjf'];
  let EVENTS = {};
  function eventRow(e, past, i) {
    EVENTS[i] = e;
    const now = Date.now();
    const st = e.start ? Date.parse(e.start) : null;
    const live = !past && st && !e.dateOnly && st - 3 * 3600e3 <= now && st + 8 * 3600e3 >= now;
    const badge = live ? `<span class="badge live">I DAG · ${esc(e.org)}</span>` : `<span class="badge">${esc(e.org)}</span>`;
    const when = !e.start ? 'Dato ikke fastsatt' : e.dateText && e.dateOnly ? e.dateText : e.dateOnly ? longDate(e.start) : `${longDate(e.start)} · kl. ${time(e.start)}`;
    const meta = [when, e.venue].filter(Boolean).join(' · ');
    return `<article class="event" data-i="${i}">
      <button aria-expanded="false">
        <div class="date">${e.start ? `<b>${esc(day(e.start))}</b><span>${esc(mon(e.start))}</span>` : '<b>?</b><span>TBA</span>'}</div>
        <div><div class="ev-name">${esc(e.name)}</div><div class="ev-meta">${esc(meta)}</div></div>
        ${badge}
      </button>
      <div class="card" hidden></div>
    </article>`;
  }

  function fightRow(f) {
    const [a = {}, b = {}] = f.fighters;
    const rank = (x) => (x.rank ? `<span class="rk">${esc(x.rank)}</span>` : '');
    const side = (x, right) => `<div class="f${right ? ' right' : ''}${x.winner ? ' win' : ''}">
        <div class="n">${right ? '' : rank(x)}${esc(x.name || 'TBA')}${right ? rank(x) : ''}</div>
        <div class="r">${esc([x.record, x.country].filter(Boolean).join(' · '))}</div></div>`;
    const r = f.result || {};
    return `<div class="fight">${side(a)}<div class="mid"><b>${esc(wc(f.weightClass) || 'VS')}</b>${esc(r.completed ? r.detail || 'Ferdig' : '')}</div>${side(b, true)}</div>`;
  }
  const officialLink = (url, org) => `<p class="small"><a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">Se stevnet hos ${esc(org)} ↗</a></p>`;

  async function openCard(art) {
    const btn = $('button', art);
    const box = $('.card', art);
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    box.hidden = open;
    if (open || box.dataset.loaded) return;
    const e = EVENTS[art.dataset.i];
    if (!e.card) {
      box.dataset.loaded = '1';
      box.innerHTML = `<p class="muted small">${esc(e.org)} publiserer resultater og deltakerlister på egne sider.</p>${officialLink(e.url, e.org)}`;
      return;
    }
    box.innerHTML = '<div class="state small">Henter kampkort …</div>';
    try {
      const q = new URLSearchParams(e.card).toString();
      const c = await api(`/api/card?${q}`);
      box.dataset.loaded = '1';
      const head = c.venue ? `<p class="muted small">${esc(c.venue)}</p>` : '';
      box.innerHTML = head + (c.fights && c.fights.length ? c.fights.map(fightRow).join('') : '<div class="state small">Kampkortet er ikke klart ennå.</div>') + officialLink(c.url || e.url, e.org);
    } catch (err) {
      box.innerHTML = `<div class="state small err">${esc(err.message)}</div>${officialLink(e.url, e.org)}`;
    }
  }

  async function renderEvents(past) {
    const draw = (d) => {
      EVENTS = {};
      let list = (past ? d.past : d.upcoming).filter((e) => (state.org === 'all' || e.orgId === state.org) && match(`${e.name} ${e.venue || ''}`));
      const total = list.length;
      list = list.slice(0, past ? state.pastShown : 80);
      view.innerHTML = list.length
        ? list.map((e, i) => eventRow(e, past, i)).join('') + (past && total > list.length ? '<div class="state"><button class="btn" id="more">Vis flere</button></div>' : '')
        : `<div class="state">${past ? 'Ingen resultater' : 'Ingen kommende stevner'} funnet.</div>`;
      view.querySelectorAll('.event').forEach((a) => ($('button', a).onclick = () => openCard(a)));
      const more = $('#more');
      if (more) more.onclick = () => { state.pastShown += 30; draw(d); };
      const first = view.querySelector('.event');
      if (first && !state.q && EVENTS[0] && EVENTS[0].card) openCard(first);
      if (d.errors && d.errors.length) view.insertAdjacentHTML('beforeend', `<p class="muted small">Utilgjengelig nå: ${esc(d.errors.join(' · '))}</p>`);
    };
    loading();
    try {
      const d = await api('/api/events');
      const all = [...d.upcoming, ...d.past];
      const names = Object.fromEntries(all.map((e) => [e.orgId, e.org]));
      const orgs = Object.keys(names).sort((a, b) => ORG_ORDER.indexOf(a) - ORG_ORDER.indexOf(b));
      if (state.org !== 'all' && !names[state.org]) state.org = 'all';
      chips([['all', 'Alle'], ...orgs.map((o) => [o, names[o]])], 'org', () => draw(d), 'Søk etter stevne eller sted …');
      setUpdated(d.updated, 'organisasjonenes egne nettsider');
      draw(d);
    } catch (e) { error(e, () => renderEvents(past)); }
  }

  // ---------- Rankinger og champions ----------
  const srcLine = (s, updated) => (s ? `<p class="muted small">Kilde: <a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.name)}</a>${updated ? ` · oppdatert ${esc(updated)}` : ''}</p>` : '');

  function divisionTable(dv) {
    const rows = [];
    if (dv.champion) rows.push(`<tr class="champ"><td>${/interim/i.test(dv.champion.note) ? 'IC' : 'C'}</td><td>${esc(dv.champion.name)}</td><td class="muted">${esc(dv.champion.country || '')}</td></tr>`);
    if (dv.interim) rows.push(`<tr class="champ"><td>IC</td><td>${esc(dv.interim.name)}</td><td></td></tr>`);
    dv.ranked.forEach((r) => rows.push(`<tr><td>${esc(r.rank)}</td><td>${esc(r.name)}</td><td class="muted">${esc(r.country || r.change || '')}</td></tr>`));
    return `<div><h3 class="sub">${esc(wc(dv.name))}</h3><div class="tbl-wrap"><table><tbody>${rows.join('')}</tbody></table></div></div>`;
  }

  async function renderRankings() {
    loading();
    try {
      const d = await api('/api/rankings');
      const ids = d.lists.map((l) => [l.id, l.id.startsWith('ibf') ? `Boksing ${l.id === 'ibf-w' ? 'K' : 'M'}` : l.org]);
      if (state.rank === undefined || !ids.some(([id]) => id === state.rank)) state.rank = ids[0] && ids[0][0];
      const draw = () => {
        const l = d.lists.find((x) => x.id === state.rank);
        if (!l) { view.innerHTML = '<div class="state">Ingen rankinger.</div>'; return; }
        const divs = l.divisions.filter((dv) => match([dv.name, dv.champion && dv.champion.name, ...dv.ranked.map((r) => r.name)].join(' ')));
        view.innerHTML = `<h2 class="section">${esc(l.title)}</h2>${srcLine(l.source, l.updated)}<p class="muted small">C = champion · IC = interim champion</p>
          <div class="grid2">${divs.map(divisionTable).join('') || '<div class="state">Ingen treff.</div>'}</div>` +
          (d.errors && d.errors.length ? `<p class="muted small">Utilgjengelig nå: ${esc(d.errors.join(' · '))}</p>` : '');
      };
      chips(ids, 'rank', draw, 'Søk etter utøver …');
      setUpdated(d.updated, 'organisasjonenes egne nettsider');
      draw();
    } catch (e) { error(e, renderRankings); }
  }

  async function renderChampions() {
    loading();
    try {
      const d = await api('/api/champions');
      const draw = () => {
        const lists = d.lists.filter((l) => state.sport === 'all' || l.sport === state.sport);
        view.innerHTML = lists.map((l) => {
          const rows = l.rows.filter((r) => match(r.join(' ')));
          if (!rows.length) return '';
          return `<h2 class="section"><span class="tag">${esc(SPORT[l.sport] || l.sport)}</span>${esc(l.title)}</h2>${srcLine(l.source, l.updated)}
            <div class="tbl-wrap"><table><thead><tr>${l.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
              .map((r) => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="muted"' : ''}>${esc(i === 0 ? wc(c) : c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        }).join('') || '<div class="state">Ingen treff.</div>';
        if (d.errors && d.errors.length) view.insertAdjacentHTML('beforeend', `<p class="muted small">Utilgjengelig nå: ${esc(d.errors.join(' · '))}</p>`);
      };
      chips([['all', 'Alle'], ['mma', 'MMA'], ['grappling', 'Grappling'], ['boxing', 'Boksing']], 'sport', draw, 'Søk etter utøver …');
      setUpdated(d.updated, 'organisasjonenes egne nettsider');
      draw();
    } catch (e) { error(e, renderChampions); }
  }

  // ---------- Nyheter ----------
  let newsDefaulted = false;
  async function renderNews() {
    if (isSub && !newsDefaulted) { state.sport = 'grappling'; newsDefaulted = true; }
    loading();
    try {
      const d = await api('/api/news');
      const draw = () => {
        const items = d.items.filter((i) => (state.sport === 'all' || i.sport === state.sport) && match(i.title));
        view.innerHTML = items.length
          ? `<ul class="news">${items.slice(0, 80).map((i) => `<li><a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener">
              <div class="t">${esc(i.title)}</div><div class="m"><span class="tag">${esc(SPORT[i.sport])}</span>${esc(i.source)} · ${esc(ago(i.date))}</div></a></li>`).join('')}</ul>`
          : '<div class="state">Ingen saker funnet.</div>';
        if (d.failed && d.failed.length) view.insertAdjacentHTML('beforeend', `<p class="muted small">Utilgjengelige kilder nå: ${esc(d.failed.join(', '))}</p>`);
      };
      chips([['all', 'Alle'], ['mma', 'MMA'], ['grappling', 'Grappling'], ['boxing', 'Boksing']], 'sport', draw, 'Søk i nyheter …');
      setUpdated(d.updated, 'RSS');
      draw();
    } catch (e) { error(e, renderNews); }
  }

  // ---------- Kilder ----------
  const SOURCES = [
    ['MMA', [
      ['UFC.com', 'https://www.ufc.com/events', 'Offisielle kampkort, resultater og rankinger (datakilde her)'],
      ['ESPN MMA', 'https://www.espn.com/mma/schedule', 'Terminliste og resultater (reservekilde her)'],
      ['Tapology', 'https://www.tapology.com/fightcenter', 'Stevner fra nesten alle organisasjoner, også regionale'],
      ['Sherdog', 'https://www.sherdog.com/', 'Nyheter og Fight Finder med kamprekorder'],
      ['MMA Fighting', 'https://www.mmafighting.com/', 'Nyheter og resultater'],
      ['MMA Junkie', 'https://mmajunkie.usatoday.com/', 'Nyheter og resultater'],
      ['ONE Championship', 'https://www.onefc.com/events/', 'Stevner, champions og rankinger (datakilde her)'],
      ['PFL', 'https://pflmma.com/', 'Stevner, resultater, rankinger og champions (datakilde her)'],
      ['Fight Matrix', 'https://www.fightmatrix.com/', 'Uavhengige, statistiske rankinger'],
    ]],
    ['Grappling', [
      ['ADCC', 'https://adcombat.com/adcc-events/', 'Stevner og resultater (datakilde her)'],
      ['IBJJF', 'https://ibjjf.com/events/calendar', 'Kalender for de store mesterskapene (datakilde her)'],
      ['FloGrappling', 'https://www.flograppling.com/', 'Nyheter, resultater og rankinger (strømming krever abonnement)'],
      ['BJJ Heroes', 'https://www.bjjheroes.com/', 'Utøverdatabase med kamprekorder'],
      ['Jits Magazine', 'https://jitsmagazine.com/', 'Nyheter og resultater (RSS her)'],
      ['BJJEE', 'https://www.bjjee.com/', 'Nyheter (RSS her)'],
      ['BJJ World', 'https://bjj-world.com/', 'Nyheter, teknikk og anmeldelser (RSS her)'],
      ['ONE Championship', 'https://www.onefc.com/', 'Submission grappling-titler'],
    ]],
    ['Boksing', [
      ['BoxRec', 'https://boxrec.com/', 'Den mest komplette databasen for rekorder og rankinger (krever gratis innlogging)'],
      ['The Ring', 'https://www.ringmagazine.com/', 'Ring-rankinger og lineære titler'],
      ['ESPN Boxing', 'https://www.espn.com/boxing/', 'Terminliste og nyheter'],
      ['BoxingScene', 'https://www.boxingscene.com/', 'Nyheter og resultater (RSS her)'],
      ['WBC', 'https://wbcboxing.com/', 'Offisielle rankinger og champions'],
      ['WBA', 'https://www.wbaboxing.com/', 'Offisielle rankinger og champions'],
      ['WBO', 'https://www.wboboxing.com/', 'Offisielle rankinger og champions'],
      ['IBF', 'https://www.ibf-usba-boxing.com/ratings/', 'Ratinger og alle fire verdensmestere per vektklasse (datakilde her)'],
    ]],
  ];
  function renderSources() {
    filters.innerHTML = '';
    setUpdated(null);
    view.innerHTML = `<p class="muted">Gode offentlige kilder for kampsportnyheter, terminlister og resultater.</p>` +
      SOURCES.map(([g, list]) => `<div class="src"><h2 class="section">${esc(g)}</h2><ul>${list.map(([n, u, d]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(n)}</b></a> – <span class="muted">${esc(d)}</span></li>`).join('')}</ul></div>`).join('');
  }

  // ---------- Ruting ----------
  const ROUTES = { upcoming: () => renderEvents(false), results: () => renderEvents(true), rankings: renderRankings, champions: renderChampions, news: renderNews, sources: renderSources };
  function go() {
    const tab = (location.hash.slice(1) in ROUTES) ? location.hash.slice(1) : 'upcoming';
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    state.q = '';
    state.pastShown = 30;
    ROUTES[tab]();
  }
  document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => { location.hash = b.dataset.tab; }));
  window.addEventListener('hashchange', go);
  go();
})();
