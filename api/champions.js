import { ufcRankings } from '../lib/orgs/ufc.js';
import { pflRankings } from '../lib/orgs/pfl.js';
import { oneChampions } from '../lib/orgs/one.js';
import { boxing } from '../lib/orgs/boxing.js';
import { send, fail, gather } from '../lib/util.js';

// Champions per vektklasse, hentet fra organisasjonenes egne rankingsider.
const fromRankings = (r) => ({
  id: r.id, org: r.org, sport: r.sport, title: r.title, source: r.source,
  headers: ['Vektklasse', 'Champion'],
  rows: r.divisions.filter((d) => d.champion).map((d) => [d.name, d.champion.note && !/^champion$/i.test(d.champion.note) ? `${d.champion.name} (${d.champion.note})` : d.champion.name]),
});

export default async function handler(req, res) {
  try {
    const { ok, errors } = await gather([
      { name: 'UFC', run: async () => [fromRankings(await ufcRankings())] },
      { name: 'PFL', run: async () => [fromRankings(await pflRankings())] },
      { name: 'ONE', run: oneChampions },
      { name: 'Boksing menn', run: async () => [(await boxing('ibf')).champions] },
      { name: 'Boksing kvinner', run: async () => [(await boxing('ibf-female')).champions] },
    ]);
    const lists = ok.flat();
    if (!lists.length) throw new Error(errors.join('; '));
    send(res, { updated: new Date().toISOString(), lists, errors }, 3600 * 3);
  } catch (e) { fail(res, e); }
}
