import * as cheerio from 'cheerio';
import { fetchText } from './util.js';

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const decode = (s) => cheerio.load(`<x>${s || ''}</x>`, null, false)('x').text().replace(/\s+/g, ' ').trim();

export function parseFeed(xml, feed) {
  const $ = cheerio.load(xml, { xml: true });
  const items = [];
  $('item').each((_, el) => {
    const $e = $(el);
    // Google Nyheter oppgir opprinnelig kilde i <source> og i slutten av tittelen («Tittel - Kilde»)
    const src = clean($e.children('source').text());
    let title = decode($e.children('title').text());
    if (src && title.endsWith(` - ${src}`)) title = title.slice(0, -(src.length + 3));
    items.push({
      title,
      url: $e.children('link').text().trim() || $e.children('guid').text().trim(),
      date: $e.children('pubDate').text().trim() || $e.children('dc\\:date').text().trim(),
      origin: src,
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
      return { title: i.title, url: i.url, date: Number.isNaN(t) ? null : new Date(t).toISOString(), source: i.origin || feed.name, sport: feed.sport };
    });
}

export async function readFeed(feed) {
  const xml = await fetchText(feed.url, { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' });
  return parseFeed(xml, feed);
}
