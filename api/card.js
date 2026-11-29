import { ufcCard } from '../lib/orgs/ufc.js';
import { pflCard } from '../lib/orgs/pfl.js';
import { oneCard } from '../lib/orgs/one.js';
import { eventCard } from '../lib/espn.js';
import { send, fail } from '../lib/util.js';

const SLUG = /^[a-z0-9-]{2,120}$/i;
const LOADERS = { ufc: ufcCard, pfl: pflCard, one: oneCard };

export default async function handler(req, res) {
  try {
    const { org = '', slug = '', league = '', date = '', name = '' } = req.query;
    let card;
    if (org === 'espn') {
      if (!['ufc', 'pfl'].includes(league) || !/^\d{8}$/.test(date)) return send(res, { error: 'Ugyldig forespørsel' }, 60, 400);
      card = await eventCard(league, date, String(name).slice(0, 200));
    } else {
      if (!LOADERS[org] || !SLUG.test(slug)) return send(res, { error: 'Ugyldig forespørsel' }, 60, 400);
      card = await LOADERS[org](slug);
    }
    const live = card.fights.some((f) => f.result.completed) && card.fights.some((f) => !f.result.completed);
    send(res, { updated: new Date().toISOString(), ...card }, live ? 120 : 1800);
  } catch (e) { fail(res, e); }
}
