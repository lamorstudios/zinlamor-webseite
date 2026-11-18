// Besucher-Meldung fuer zinlamor.de -> Push aufs Handy via ntfy.
// NTFY_TOPIC (und optional NTFY_SERVER / NTFY_TOKEN) als Umgebungsvariable in Netlify setzen.
// Es wird keine IP-Adresse gespeichert oder weitergegeben.
const BOTS = /bot|crawl|spider|slurp|preview|lighthouse|headless|pingdom|monitor|facebookexternalhit|whatsapp/i;
const PAGES = { '/': 'Startseite', '/index.html': 'Startseite', '/faq.html': 'FAQ', '/blog.html': 'Magazin', '/impressum.html': 'Impressum', '/datenschutz.html': 'Datenschutz', '/agb.html': 'AGB' };

export default async (req, context) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const topic = Netlify.env.get('NTFY_TOPIC');
  const ua = req.headers.get('user-agent') || '';
  if (!topic || BOTS.test(ua)) return new Response(null, { status: 204 });
  let d = {};
  try { d = JSON.parse((await req.text()).slice(0, 2000)); } catch { return new Response(null, { status: 400 }); }
  const clean = v => String(v || '').replace(/[\r\n<>]/g, '').slice(0, 90);
  const geo = context.geo || {};
  const place = [geo.city, geo.country && geo.country.code !== 'DE' ? geo.country.name : ''].filter(Boolean).join(', ') || 'unbekannt';
  const p = clean(d.p);
  const page = PAGES[p] || p.replace(/^\//, '').replace(/\.html$/, '').replace(/-/g, ' ');
  const lines = [`Seite: ${page}`, `Gerät: ${clean(d.d)}`, `Ort: ca. ${place}`];
  if (d.r) lines.push(`Kommt von: ${clean(d.r)}`);
  if (d.u) lines.push(`Kampagne: ${clean(d.u)}`);
  if (d.z) lines.push(`Zweck: ${clean(d.z)}`);
  if (d.ls) lines.push(`Auswahl: ${clean(d.ls)}`);
  if (d.b) lines.push(`Preis: ${clean(d.b)}`);
  let title = 'Besucher auf zinlamor.de', prio = 3, tag = 'eyes';
  if (d.t === 'funnel') { title = 'ZINLAMOR: Jemand startet den Buchungs-Funnel'; prio = 4; tag = 'fire'; }
  else if (d.t === 'pack') { title = `ZINLAMOR: Interesse an Monatspaket ${clean(d.x)}`; prio = 4; tag = 'star'; }
  else if (d.t === 'contact') { title = `ZINLAMOR: Jemand klickt auf ${clean(d.k)}`; prio = 4; tag = 'telephone_receiver'; }
  else if (d.t === 'abandon') { title = `ZINLAMOR: Funnel abgebrochen (Schritt ${clean(d.s) || '?'} von 5)`; prio = 3; tag = 'warning'; }
  else if (d.t === 'lead') { title = 'ZINLAMOR: Neue Studio-Anfrage gesendet'; prio = 5; tag = 'tada'; }
  else if (d.t !== 'visit') return new Response(null, { status: 204 });
  const server = Netlify.env.get('NTFY_SERVER') || 'https://ntfy.sh';
  const headers = { 'Content-Type': 'application/json' };
  const token = Netlify.env.get('NTFY_TOKEN'); if (token) headers['Authorization'] = `Bearer ${token}`;
  try { await fetch(server, { method: 'POST', headers, body: JSON.stringify({ topic, title, message: lines.join('\n'), priority: prio, tags: [tag], click: 'https://zinlamor.de' }) }); } catch {}
  return new Response(null, { status: 204 });
};

export const config = { path: '/api/visit' };
