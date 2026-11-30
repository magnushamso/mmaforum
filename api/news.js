import { FEEDS } from '../lib/config.js';
import { readFeed } from '../lib/rss.js';
import { send, fail } from '../lib/util.js';

export default async function handler(req, res) {
  try {
    const sport = String(req.query.sport || '');
    const feeds = FEEDS.filter((f) => !sport || f.sport === sport);
    const settled = await Promise.allSettled(feeds.map(readFeed));
    const seen = new Set();
    const items = settled
      .flatMap((r, i) => (r.status === 'fulfilled' ? r.value.slice(0, feeds[i].limit || 25) : []))
      .filter((i) => (seen.has(i.url) ? false : seen.add(i.url)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 200);
    const failed = settled.map((r, i) => (r.status === 'rejected' ? feeds[i].name : null)).filter(Boolean);
    send(res, { updated: new Date().toISOString(), items, failed }, 600);
  } catch (e) { fail(res, e); }
}
