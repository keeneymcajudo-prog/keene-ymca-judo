// Keene YMCA Judo Club: events and news loaded from the club's Google Sheet.
//
// The sheet is published to the web (File > Share > Publish to web) as CSV,
// one URL per tab. If a URL is blank or the sheet can't be reached, the pages
// keep the events and news already written into their HTML.
const SHEET = {
  events: '',  // published CSV URL of the "Events" tab
  news: '',    // published CSV URL of the "News" tab
};

(() => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---------- helpers ----------
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
    return rows
      .filter(r => r.some(v => v.trim() !== ''))
      .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  }
  // Accepts 2027-03-13, 3/13/2027 or 3/13/27.
  function parseDate(v) {
    if (!v) return null;
    let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return new Date(+m[1], m[2] - 1, +m[3]);
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], m[1] - 1, +m[2]);
    const d = new Date(v); return isNaN(d) ? null : d;
  }
  const md = d => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  function rangeLabel(s, e) {
    if (!e || +e === +s) return md(s);
    if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) return `${md(s)}–${e.getDate()}`;
    return `${md(s)} – ${md(e)}`;
  }
  const yes = v => /^(y|yes|true|x|1)$/i.test(v || '');
  function safeLink(v) {
    v = (v || '').trim();
    if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(v)) return 'mailto:' + v;
    return /^(https?:\/\/|mailto:)/i.test(v) ? v : '';
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(text, href) {
    href = safeLink(href);
    if (!href) return el('span', 'nolink', text);
    const a = el('a', null, text); a.href = href;
    if (!href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }
  async function load(url) {
    if (!url) throw new Error('not configured');
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return parseCSV(await r.text());
  }

  // ---------- events ----------
  function eventsFromRows(rows) {
    return rows.map(r => {
      const start = parseDate(r['start date']);
      const end = parseDate(r['end date']) || start;
      return {
        start, end,
        label: r['date shown'] || (start ? rangeLabel(start, end) : ''),
        name: r['event'], where: r['location'], link: r['link'],
        group: (r['group'] || '').toLowerCase(),
        hosted: yes(r['hosted by us']), source: r['source'],
      };
    }).filter(e => e.start && e.name && e.end >= today)
      .sort((a, b) => a.start - b.start);
  }
  // Fallback: read the events already written into news.html.
  async function eventsFromNewsPage() {
    const r = await fetch('news.html', { cache: 'no-cache' });
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    return [...doc.querySelectorAll('.event-list li[data-end]')].map(li => {
      const end = parseDate(li.dataset.end);
      return { start: end, end, label: li.querySelector('time')?.textContent.trim(),
        name: li.querySelector('a')?.textContent.trim(), where: li.querySelector('.where')?.textContent.trim(),
        hosted: li.hasAttribute('data-hosted') };
    }).filter(e => e.end && e.end >= today);
  }

  function renderEventLists(events) {
    document.querySelectorAll('.events[data-group]').forEach(card => {
      const key = card.dataset.group;
      const list = card.querySelector('.event-list');
      const mine = events.filter(e => e.group.startsWith(key));
      list.replaceChildren(...mine.map(e => {
        const li = el('li');
        li.append(el('time', null, e.label));
        const body = el('div');
        body.append(link(e.name, e.link));
        if (e.hosted) body.append(el('span', 'tag kids', 'Hosted by us'));
        if (e.where) body.append(el('div', 'where', e.where));
        if (e.source) body.append(el('div', 'src', e.source));
        li.append(body);
        return li;
      }));
      const empty = card.querySelector('.empty');
      if (empty) empty.hidden = mine.length > 0;
    });
  }

  function renderBanner(events) {
    const banner = document.getElementById('club-events');
    if (!banner) return;
    const items = events.filter(e => e.hosted).slice(0, 3);
    const list = banner.querySelector('.hb-list');
    list.replaceChildren(...items.map(e => {
      const li = el('li');
      const date = el('div', 'hb-date');
      date.append(el('small', null, MONTHS[e.start.getMonth()]), el('b', null, e.start.getDate()));
      const body = el('div');
      body.append(el('strong', null, e.name), el('span', 'where', e.where || ''));
      li.append(date, body);
      return li;
    }));
    banner.hidden = items.length === 0;
  }

  // ---------- news ----------
  function newsFromRows(rows) {
    return rows.map(r => {
      const d = parseDate(r['date']);
      return { date: d, label: r['date shown'] || (d ? `${md(d)}, ${d.getFullYear()}` : ''),
        headline: r['headline'], details: r['details'], link: r['link'] };
    }).filter(n => n.date && n.headline && n.date <= new Date())
      .sort((a, b) => b.date - a.date);
  }
  function newsItem(n) {
    const li = el('li');
    li.append(el('time', null, n.label));
    const b = el('b', null, n.headline + (n.details ? '.' : ''));
    li.append(b);
    if (n.details) li.append(' ' + n.details);
    if (safeLink(n.link)) { li.append(' '); li.append(link('More →', n.link)); }
    return li;
  }
  function renderNewsPage(news) {
    const recent = document.getElementById('news-recent');
    const older = document.getElementById('news-archive');
    if (!recent) return;
    recent.replaceChildren(...news.slice(0, 5).map(newsItem));
    if (older) {
      older.replaceChildren(...news.slice(5).map(newsItem));
      older.closest('details').hidden = news.length <= 5;
    }
  }
  function renderHomeNews(news) {
    const grid = document.getElementById('home-news');
    if (!grid) return;
    grid.replaceChildren(...news.slice(0, 3).map(n => {
      const card = el('div', 'card');
      card.append(el('time', 'eyebrow', n.label), el('h3', null, n.headline));
      if (n.details) card.append(el('p', 'muted', n.details));
      return card;
    }));
  }

  // ---------- run ----------
  const needsEvents = document.getElementById('club-events') || document.querySelector('.events[data-group]');
  const needsNews = document.getElementById('news-recent') || document.getElementById('home-news');

  if (needsEvents) {
    load(SHEET.events).then(rows => {
      const ev = eventsFromRows(rows);
      renderEventLists(ev); renderBanner(ev);
    }).catch(async () => {
      // Sheet not available: banner falls back to the events in news.html.
      if (document.getElementById('club-events')) {
        try { renderBanner(await eventsFromNewsPage()); } catch (e) { /* leave hidden */ }
      }
    });
  }
  if (needsNews) {
    load(SHEET.news).then(rows => {
      const news = newsFromRows(rows);
      if (!news.length) return;
      renderNewsPage(news); renderHomeNews(news);
    }).catch(() => { /* keep the news already in the page */ });
  }
})();
