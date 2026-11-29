import * as cheerio from 'cheerio';
import { fetchText } from './util.js';

const decode = (s) => cheerio.load(`<x>${s || ''}</x>`, null, false)('x').text().replace(/\s+/g, ' ').trim();

export function parseFeed(xml, feed) {
  const $ = cheerio.load(xml, { xml: true });
  const items = [];
  $('item').each((_, el) => {
    const $e = $(el);
    items.push({
      title: decode($e.children('title').text()),
      url: $e.children('link').text().trim() || $e.children('guid').text().trim(),
      date: $e.children('pubDate').text().trim() || $e.children('dc\\:date').text().trim(),
    });
  });
  $('entry').each((_, el) => {
    const $e = $(el);
    const link = $e.children('link[rel="alternate"]').attr('href') || $e.children('link').attr('href') || '';
    items.push({
      title: decode($e.children('title').text()),
      url: link,
      date: $e.children('published').text().trim() || $e.children('updated').text().trim(),
    });
  });
  return items
    .filter((i) => i.title && /^https?:\/\//.test(i.url))
    .map((i) => {
      const t = Date.parse(i.date);
      return { ...i, date: Number.isNaN(t) ? null : new Date(t).toISOString(), source: feed.name, sport: feed.sport };
    });
}

export async function readFeed(feed) {
  const xml = await fetchText(feed.url, { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' });
  return parseFeed(xml, feed);
}
