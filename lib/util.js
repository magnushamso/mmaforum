import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 mmaforum.no';

export async function fetchText(url, { timeout = 10000, accept = 'text/html,application/xhtml+xml,*/*', headers = {} } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9', ...headers },
      signal: ctrl.signal,
      redirect: 'follow',
    });
    if (!r.ok) throw new Error(`${r.status} fra ${new URL(url).hostname}`);
    return await r.text();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`Tidsavbrudd fra ${new URL(url).hostname}`);
    throw e;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchJSON(url, opts = {}) {
  return JSON.parse(await fetchText(url, { ...opts, accept: 'application/json' }));
}

export async function fetchDOM(url, opts) {
  return cheerio.load(await fetchText(url, opts));
}

export const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const titleCase = (s) => clean(s).toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
export const monthIndex = (m) => MONTHS[String(m || '').slice(0, 3).toLowerCase()];

// Dato uten klokkeslett → kl. 12:00 UTC (havner på riktig dag i Norge)
export function dateOnly(y, m, d) {
  if (y == null || m == null || !d) return null;
  return new Date(Date.UTC(y, m, d, 12)).toISOString();
}

// «Fri, Dec 11» uten år: velg året som gir nærmeste dato i riktig retning.
export function inferYear(m, d, past) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const cands = [y - 1, y, y + 1].map((yy) => Date.UTC(yy, m, d, 12));
  const t = Date.now();
  if (past) return new Date(Math.max(...cands.filter((c) => c <= t + 864e5))).getUTCFullYear();
  const fut = cands.filter((c) => c >= t - 2 * 864e5);
  return new Date(Math.min(...fut)).getUTCFullYear();
}

export const abs = (base, href) => {
  try { return new URL(href, base).toString(); } catch { return ''; }
};

// Cache på Vercels CDN: ferske data i `fresh` sek, gammel kopi serveres mens ny hentes.
export function send(res, data, fresh = 900, status = 200) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', `public, s-maxage=${fresh}, stale-while-revalidate=86400`);
  res.status(status).send(JSON.stringify(data));
}

export function fail(res, err) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(502).json({ error: String((err && err.message) || err) });
}

// Kjører flere kilder parallelt; feil i én stopper ikke resten.
export async function gather(tasks) {
  const settled = await Promise.allSettled(tasks.map((t) => t.run()));
  const ok = [];
  const errors = [];
  settled.forEach((r, i) => (r.status === 'fulfilled' ? ok.push(r.value) : errors.push(`${tasks[i].name}: ${r.reason?.message || r.reason}`)));
  return { ok, errors };
}
