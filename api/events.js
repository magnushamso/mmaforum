import { ufcEvents } from '../lib/orgs/ufc.js';
import { pflEvents } from '../lib/orgs/pfl.js';
import { oneEvents } from '../lib/orgs/one.js';
import { adccEvents, ibjjfEvents } from '../lib/orgs/grappling.js';
import { leagueCalendar } from '../lib/espn.js';
import { send, fail, gather } from '../lib/util.js';

// Offisiell kilde først; ESPN brukes bare hvis UFC.com/pflmma.com ikke svarer.
const withFallback = (name, official, league) => ({
  name,
  run: async () => {
    try { return await official(); } catch (e) {
      const ev = await leagueCalendar(league);
      return ev.map((x) => ({ ...x, note: `Reserve: ESPN (${e.message})` }));
    }
  },
});

export default async function handler(req, res) {
  try {
    const { ok, errors } = await gather([
      withFallback('UFC', ufcEvents, { slug: 'ufc', name: 'UFC' }),
      withFallback('PFL', pflEvents, { slug: 'pfl', name: 'PFL' }),
      { name: 'ONE', run: oneEvents },
      { name: 'ADCC', run: adccEvents },
      { name: 'IBJJF', run: ibjjfEvents },
    ]);
    const all = ok.flat();
    if (!all.length) throw new Error(errors.join('; ') || 'Ingen stevner');
    const now = Date.now();
    const isPast = (e) => (typeof e.past === 'boolean' ? e.past : e.start ? Date.parse(e.start) < now - 8 * 3600e3 : false);
    const upcoming = all.filter((e) => !isPast(e)).sort((a, b) => (a.start ? Date.parse(a.start) : Infinity) - (b.start ? Date.parse(b.start) : Infinity));
    const past = all.filter(isPast).sort((a, b) => Date.parse(b.start || 0) - Date.parse(a.start || 0));
    send(res, { updated: new Date().toISOString(), upcoming, past, errors }, 1800);
  } catch (e) { fail(res, e); }
}
