import { ufcRankings } from '../lib/orgs/ufc.js';
import { pflRankings } from '../lib/orgs/pfl.js';
import { oneRankings } from '../lib/orgs/one.js';
import { boxing } from '../lib/orgs/boxing.js';
import { send, fail, gather } from '../lib/util.js';

export default async function handler(req, res) {
  try {
    const { ok, errors } = await gather([
      { name: 'UFC', run: ufcRankings },
      { name: 'PFL', run: pflRankings },
      { name: 'ONE', run: oneRankings },
      { name: 'IBF menn', run: async () => (await boxing('ibf')).rankings },
      { name: 'IBF kvinner', run: async () => (await boxing('ibf-female')).rankings },
    ]);
    if (!ok.length) throw new Error(errors.join('; '));
    send(res, { updated: new Date().toISOString(), lists: ok, errors }, 3600 * 3);
  } catch (e) { fail(res, e); }
}
