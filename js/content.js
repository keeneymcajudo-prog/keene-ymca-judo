// Keene YMCA Judo Club: events and news loaded from the club's Google Sheet.
//
// The sheet is published to the web (File > Share > Publish to web) as CSV,
// one URL per tab. If a URL is blank or the sheet can't be reached, the pages
// keep the events and news already written into their HTML.
const SHEET = {
  events: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSIDv0u38jUTwY7664zveUP8HpeXvPJMwVa6zQzC0BhAL3Cp_DZiS3eReueoBJ3F3O_reza6EwJ97fI/pub?gid=228165672&single=true&output=csv',  // published CSV URL of the "Events" tab
  news: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSIDv0u38jUTwY7664zveUP8HpeXvPJMwVa6zQzC0BhAL3Cp_DZiS3eReueoBJ3F3O_reza6EwJ97fI/pub?gid=1311888714&single=true&output=csv',    // published CSV URL of the "News" tab
  videos: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSIDv0u38jUTwY7664zveUP8HpeXvPJMwVa6zQzC0BhAL3Cp_DZiS3eReueoBJ3F3O_reza6EwJ97fI/pub?gid=1283431501&single=true&output=csv',  // published CSV URL of the "Videos" tab
  notices: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSIDv0u38jUTwY7664zveUP8HpeXvPJMwVa6zQzC0BhAL3Cp_DZiS3eReueoBJ3F3O_reza6EwJ97fI/pub?gid=59956823&single=true&output=csv',  // published CSV URL of the "Notices" tab (the bar at the top of every page)
};

// Gallery albums come from a shared Google Drive folder: each folder inside it
// is an album. The folder must be shared "Anyone with the link: Viewer".
// The API key must be restricted to the Google Drive API and to this site's
// web addresses (HTTP referrers), so it is safe to have in the page.
const DRIVE = {
  apiKey: 'AIzaSyAKkYqnDO59n0y3TV7hVhBIz50A8ZAlaOM',    // Google Cloud API key (Drive API, referrer-restricted)
  folderId: '1R2B1dhfvrxj8GFAFSwosbdmxgtY1XjcU',  // ID from the folder's link: drive.google.com/drive/folders/<ID>
  // Sensei's Corner: the Drive folder whose Google Docs are the posts (see js/sensei.js).
  senseiFolderId: '17JUi6H68zjsA3nDH8GmEatLIWAapicDp',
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
        hosted: yes(r['hosted by us']), source: r['source'], flyer: r['flyer'] || '',
      };
    }).filter(e => e.start && e.name && e.end >= today)
      .sort((a, b) => a.start - b.start);
  }
  // NH Judo's schedule, saved weekly by scripts/nh_events.py (GitHub Actions)
  // into data/nh-events.json. Only used for the New England list.
  async function loadNHEvents() {
    try {
      const r = await fetch('data/nh-events.json', { cache: 'no-cache' });
      if (!r.ok) return [];
      const data = await r.json();
      return (data.events || []).map(e => {
        const start = parseDate(e.start), end = parseDate(e.end) || start;
        return { start, end, label: e.label || (start ? rangeLabel(start, end) : ''), name: e.name, where: e.where,
          link: e.link, group: 'new england', hosted: false, source: 'NH Judo', flyer: '', auto: true };
      }).filter(e => e.start && e.name && e.end >= today);
    } catch (e) { return []; }
  }
  // Sheet rows win: an NH Judo event is dropped when the sheet has an event on
  // overlapping dates whose name shares a distinctive word ("Pedro's Challenge" vs
  // "Jimmy Pedro's Judo Challenge").
  const COMMON = new Set(['judo', 'the', 'and', 'tournament', 'open', 'championship', 'championships', 'invitational', 'clinic', 'cup', 'shiai']);
  const words = n => new Set((n || '').toLowerCase().split(/[^a-z0-9']+/).filter(w => w.length > 2 && !COMMON.has(w)));
  function mergeEvents(sheet, nh) {
    const extra = nh.filter(e => !sheet.some(s => {
      if (s.start > e.end || e.start > s.end) return false;   // dates don't overlap
      const a = words(s.name), b = words(e.name);
      return [...b].some(w => a.has(w)) || (!a.size && !b.size);
    }));
    return [...sheet, ...extra].sort((a, b) => a.start - b.start);
  }
  // Fallback: read the events already written into news.html.
  async function eventsFromNewsPage() {
    const r = await fetch('news.html', { cache: 'no-cache' });
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    return [...doc.querySelectorAll('.event-list li[data-end]')].map(li => {
      const end = parseDate(li.dataset.end);
      return { start: end, end, label: li.querySelector('time')?.textContent.trim(),
        name: li.querySelector('a')?.textContent.trim(), where: li.querySelector('.where')?.textContent.trim(),
        link: li.querySelector('a')?.getAttribute('href') || '', source: li.querySelector('.src')?.textContent.trim() || '',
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

  // ---------- hosted events page (tournaments.html) ----------
  // A Google Drive link in the "Flyer" column (or a Drive file link in "Link") shows that PDF.
  function driveFileId(v) {
    const m = (v || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{20,})/);
    return m ? m[1] : '';
  }
  function renderHosted(events) {
    const box = document.getElementById('hosted-events');
    if (!box) return;
    const items = events.filter(e => e.hosted);
    if (!items.length) {
      box.replaceChildren(el('p', 'callout', 'Our next event hasn’t been announced yet. Check back here or on News & Events.'));
      return;
    }
    box.replaceChildren(...items.map(e => {
      const card = el('article', 'card hosted-event');
      const date = el('div', 'he-date');
      date.append(el('small', null, MONTHS[e.start.getMonth()]), el('b', null, e.start.getDate()), el('span', null, e.start.getFullYear()));
      const body = el('div', 'he-body');
      body.append(el('h3', null, e.name));
      const when = el('p', 'he-when', e.label + (e.where ? ' · ' + e.where : ''));
      body.append(when);
      const links = el('div', 'he-links');
      const fid = driveFileId(e.flyer) || driveFileId(e.link);
      if (fid) {
        const a = el('a', 'btn', 'Open the flyer (PDF)');
        a.href = `https://drive.google.com/file/d/${fid}/view`; a.target = '_blank'; a.rel = 'noopener';
        links.append(a);
      }
      const more = safeLink(e.link);
      if (more && !(fid && driveFileId(e.link) === fid)) {
        const a = link(more.startsWith('mailto:') ? 'Email us about it' : 'More information', e.link);
        a.classList.add('btn', 'dark'); links.append(a);
      }
      const w = el('a', 'btn ghost-dark', 'Waiver'); w.href = '#waiver'; links.append(w);
      body.append(links);
      card.append(date, body);
      if (fid) {
        const f = el('iframe', 'he-flyer');
        f.src = `https://drive.google.com/file/d/${fid}/preview`;
        f.title = 'Flyer for ' + e.name; f.loading = 'lazy'; f.allow = 'autoplay';
        card.append(f);
      }
      return card;
    }));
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

  // ---------- videos (Resources page) ----------
  function renderVideos(rows) {
    const wrap = document.getElementById('video-groups');
    if (!wrap) return;
    const groups = new Map();
    rows.forEach(r => {
      if (!r['title'] || !safeLink(r['link'])) return;
      const cat = r['category'] || 'Videos';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(r);
    });
    if (!groups.size) return;
    wrap.replaceChildren(...[...groups].map(([cat, vids]) => {
      const card = el('div', 'card video-group');
      card.append(el('h3', null, cat));
      const ul = el('ul', 'video-list');
      vids.forEach(v => {
        const li = el('li');
        li.append(link(v['title'], v['link']));
        if (v['description']) li.append(el('div', 'muted', v['description']));
        const meta = [v['posted'], v['length']].filter(Boolean).join(' · ');
        if (meta) li.append(el('div', 'meta', meta));
        ul.append(li);
      });
      card.append(ul);
      return card;
    }));
  }

  // ---------- photos (Gallery page, from Google Drive) ----------
  const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
  async function driveList(query) {
    const out = []; let pageToken = '';
    do {
      const u = new URL(DRIVE_API);
      u.search = new URLSearchParams({
        q: query, key: DRIVE.apiKey, pageSize: '1000',
        fields: 'nextPageToken,files(id,name,mimeType,createdTime,description,imageMediaMetadata(time))',
        ...(pageToken ? { pageToken } : {}),
      });
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) throw new Error('Drive ' + r.status);
      const j = await r.json();
      out.push(...(j.files || [])); pageToken = j.nextPageToken || '';
    } while (pageToken);
    return out;
  }
  // "Ken teaching Nage no Kata.jpg" -> "Ken teaching Nage no Kata"; camera names -> no caption.
  function captionFor(f) {
    if (f.description) return f.description.trim();
    const base = f.name.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
    // Camera/phone names (IMG_1234, PXL_20270206_153012, DSC01234, 20270206_153012, IMG_1234 (1)).
    if (/^(img|dsc|dscn|pxl|photo|image|screenshot|whatsapp image|signal)?[\s_-]*[\d][\d_\s.-]*(\(\d+\))?$/i.test(base)) return '';
    return base.replace(/_+/g, ' ').trim();
  }
  const photoTime = f => new Date((f.imageMediaMetadata && f.imageMediaMetadata.time
    ? f.imageMediaMetadata.time.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3') : '') || f.createdTime);
  function albumTime(f) {
    const m = f.name.match(/(?:^|[^\d])((?:19|20)\d\d)(?:[-./](0?[1-9]|1[0-2])(?!\d))?(?!\d)/);
    if (m && +m[1] <= new Date().getFullYear() + 1) return Date.UTC(+m[1], (m[2] || 1) - 1, 1);
    return new Date(f.createdTime).getTime();
  }
  async function loadDriveAlbums() {
    const isImg = "mimeType contains 'image/' and trashed = false";
    const [folders, loose] = await Promise.all([
      driveList(`'${DRIVE.folderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`),
      driveList(`'${DRIVE.folderId}' in parents and ${isImg}`),
    ]);
    // Newest album at the top, oldest at the bottom. A year in the folder name
    // ("2026 Pedro's Challenge", "Clinic in 2000", "NH State 2003-ish", "2003-06 Camp")
    // sets its place; folders without one count as the date they were made in Drive.
    // A folder whose name starts with * ("*On the mat") is pinned above the rest.
    const pinned = f => /^\s*\*/.test(f.name);
    folders.sort((a, b) => pinned(b) - pinned(a) || albumTime(b) - albumTime(a) || new Date(b.createdTime) - new Date(a.createdTime));
    const albums = await Promise.all(folders.map(async f => ({
      title: f.name.replace(/^\s*\*\s*/, ''),
      photos: (await driveList(`'${f.id}' in parents and ${isImg}`)).sort((a, b) => photoTime(a) - photoTime(b)),
    })));
    if (loose.length) albums.push({ title: 'More photos', photos: loose.sort((a, b) => photoTime(b) - photoTime(a)) });
    return albums.filter(a => a.photos.length).map(a => ({
      title: a.title,
      photos: a.photos.map(p => ({
        thumb: `https://lh3.googleusercontent.com/d/${p.id}=w640`,
        full: `https://lh3.googleusercontent.com/d/${p.id}=w1600`,
        caption: captionFor(p),
      })),
    }));
  }
  function renderAlbums(albums) {
    const wrap = document.getElementById('drive-albums');
    if (!wrap || !albums.length) return;
    wrap.replaceChildren(...albums.flatMap(a => [
      el('h2', null, a.title),
      ...a.photos.map(p => {
        const fig = el('figure');
        const btn = el('button');
        btn.dataset.full = p.full; btn.dataset.caption = p.caption;
        btn.setAttribute('aria-label', 'Enlarge photo');
        const im = el('img');
        im.src = p.thumb; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer';
        im.alt = p.caption || `${a.title}: Keene YMCA Judo Club`;
        btn.append(im); fig.append(btn);
        if (p.caption) fig.append(el('figcaption', null, p.caption));
        return fig;
      }),
    ]));
    wrap.hidden = false;
    document.getElementById('gallery-status')?.remove();
  }
  // ---------- notices (bar at the top of every page) ----------
  // Notices tab columns: Message, Show until, Show from (optional), Link (optional),
  // Heading (optional, default "Schedule note"). A row shows from its "Show from"
  // date (or right away) through the end of its "Show until" date (or until deleted).
  function renderNotices(rows) {
    const live = rows.filter(r => {
      if (!r.message) return false;
      const from = parseDate(r['show from']), until = parseDate(r['show until']);
      return (!from || from <= today) && (!until || until >= today);
    });
    if (!live.length) return;
    const header = document.querySelector('.site-header');
    if (!header) return;
    for (const r of live) {
      const bar = el('div', 'notice'); bar.setAttribute('role', 'status');
      const wrap = el('div', 'wrap');
      const text = el('span', null, r.message);
      const href = safeLink(r.link);
      if (href) { text.append(' '); text.append(link('More info', href)); }
      wrap.append(el('strong', null, r.heading || 'Schedule note'), text);
      bar.append(wrap);
      header.before(bar);
    }
  }
  window.KeeneJudo = { renderNotices, renderAlbums, loadDriveAlbums, albumTime, renderVideos, parseCSV, captionFor, DRIVE };

  // ---------- run ----------
  if (SHEET.notices) load(SHEET.notices).then(renderNotices).catch(() => { /* no notice */ });
  const needsEvents = document.getElementById('club-events') || document.querySelector('.events[data-group]') || document.getElementById('hosted-events');
  const needsNews = document.getElementById('news-recent') || document.getElementById('home-news');

  if (needsEvents) {
    const hasLists = !!document.querySelector('.events[data-group]');
    const nh = hasLists ? loadNHEvents() : Promise.resolve([]);
    load(SHEET.events).then(async rows => {
      const ev = eventsFromRows(rows);
      renderBanner(ev); renderHosted(ev);
      if (hasLists) renderEventLists(mergeEvents(ev, await nh));
    }).catch(async () => {
      // Sheet not available: everything falls back to the events in news.html
      // (plus the NH Judo list on the News page).
      let ev = [];
      try { ev = await eventsFromNewsPage(); } catch (e) { /* none */ }
      renderBanner(ev); renderHosted(ev);
      if (hasLists) {
        const extra = await nh;
        if (extra.length) renderEventLists(mergeEvents(ev.map(e => ({ ...e, group: 'new england' })), extra));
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
  if (document.getElementById('video-groups')) {
    load(SHEET.videos).then(renderVideos).catch(() => { /* keep built-in video list */ });
  }
  if (document.getElementById('drive-albums') && DRIVE.apiKey && DRIVE.folderId) {
    const status = document.getElementById('gallery-status');
    loadDriveAlbums().then(renderAlbums).catch(() => {
      if (status) status.textContent = "The photo albums couldn't be loaded right now. Please try again later.";
    });
  }
})();
