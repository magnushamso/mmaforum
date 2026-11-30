// Nyhetskilder (RSS). Vi viser kun tittel, dato og lenke tilbake til kilden.
export const FEEDS = [
  { name: 'Sherdog', sport: 'mma', url: 'https://www.sherdog.com/rss/news.xml' },
  { name: 'ESPN MMA', sport: 'mma', url: 'https://www.espn.com/espn/rss/mma/news' },
  { name: 'BJJEE', sport: 'grappling', url: 'https://www.bjjee.com/feed/' },
  { name: 'BJJ World', sport: 'grappling', url: 'https://bjj-world.com/feed/' },
  { name: 'BJJ Heroes', sport: 'grappling', url: 'https://www.bjjheroes.com/feed' },
  // Google Nyheter-søk: samler grapplingsaker fra mange kilder (kildenavnet hentes fra hver sak)
  { name: 'Google Nyheter', sport: 'grappling', url: 'https://news.google.com/rss/search?q=%22jiu-jitsu%22%20OR%20BJJ%20OR%20ADCC%20OR%20IBJJF%20OR%20%22submission%20grappling%22%20OR%20%22no-gi%22%20OR%20%22Craig%20Jones%20Invitational%22%20OR%20%22UFC%20BJJ%22%20OR%20FloGrappling%20when%3A14d&hl=en-US&gl=US&ceid=US%3Aen', limit: 30 },
  { name: 'BoxingScene', sport: 'boxing', url: 'https://www.boxingscene.com/feed' },
  { name: 'ESPN Boxing', sport: 'boxing', url: 'https://www.espn.com/espn/rss/boxing/news' },
];
