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
      // Hopp over videoopptak/strømmer (f.eks. «Replay: Mat 5 - …») og like titler fra flere kilder
      .filter((i) => !/^(replay|live|watch)\b|\bmat \d+\b/i.test(i.title))
      .filter((i) => { const k = i.title.toLowerCase(); return seen.has(i.url) || seen.has(k) ? false : (seen.add(i.url), seen.add(k)); })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 200);
    const failed = settled.map((r, i) => (r.status === 'rejected' ? feeds[i].name : null)).filter(Boolean);
    send(res, { updated: new Date().toISOString(), items, failed }, 600);
  } catch (e) { fail(res, e); }
}
