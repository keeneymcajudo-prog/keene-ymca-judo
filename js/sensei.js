// Sensei's Corner: posts written as Google Docs in a shared Drive folder.
//
// Each Google Doc in the folder (DRIVE.senseiFolderId in js/content.js) is one post:
//   - the doc's name is the post title;
//   - the date is the day the doc was created, unless the name starts with a
//     date ("2026-11-14 Fall tournament" or "11/14/2026 Fall tournament");
//   - names starting with "Draft" or "_" stay hidden until renamed.
// The doc is read through the Drive API (same read-only key as the Gallery),
// cleaned down to plain paragraphs, headings, lists, links and pictures, and
// shown on sensei.html. A single post has its own address: sensei.html?post=<id>.
(() => {
  const list = document.getElementById('sensei-posts');
  const single = document.getElementById('sensei-post');
  const latest = document.getElementById('sensei-latest');
  if (!list && !single && !latest) return;

  const KJ = window.KeeneJudo || {};
  const DRIVE = KJ.DRIVE || {};
  const API = 'https://www.googleapis.com/drive/v3/files';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const longDate = d => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

  // "2026-11-14 Fall tournament" / "11/14/2026 - Fall tournament" -> date + title
  function splitName(name) {
    let m = name.match(/^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*[-–:]?\s*(.*)$/);
    if (m) return { date: new Date(+m[1], m[2] - 1, +m[3]), title: m[4] || name };
    m = name.match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*[-–:]?\s*(.*)$/);
    if (m) return { date: new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], m[1] - 1, +m[2]), title: m[4] || name };
    return { date: null, title: name.trim() };
  }
  const hidden = name => /^\s*(draft\b|_)/i.test(name);

  async function listPosts() {
    if (!DRIVE.apiKey || !DRIVE.senseiFolderId) throw new Error('not configured');
    const u = new URL(API);
    u.search = new URLSearchParams({
      q: `'${DRIVE.senseiFolderId}' in parents and mimeType = 'application/vnd.google-apps.document' and trashed = false`,
      key: DRIVE.apiKey, pageSize: '200', fields: 'files(id,name,createdTime)',
    });
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error('Drive ' + r.status);
    const files = (await r.json()).files || [];
    return files.filter(f => !hidden(f.name)).map(f => {
      const s = splitName(f.name);
      return { id: f.id, title: s.title, date: s.date || new Date(f.createdTime) };
    }).sort((a, b) => b.date - a.date);
  }

  async function fetchDoc(id) {
    const u = new URL(`${API}/${encodeURIComponent(id)}/export`);
    u.search = new URLSearchParams({ mimeType: 'text/html', key: DRIVE.apiKey });
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error('Drive ' + r.status);
    return clean(await r.text());
  }

  // Google wraps links as https://www.google.com/url?q=<real>&sa=...
  function realHref(href) {
    try {
      const u = new URL(href);
      if (/(^|\.)google\.com$/.test(u.hostname) && u.pathname === '/url' && u.searchParams.get('q')) return u.searchParams.get('q');
    } catch (e) { return ''; }
    return href;
  }
  const safeHref = h => (/^(https?:\/\/|mailto:)/i.test(h || '') ? h : '');

  // Rebuild the exported doc from an allow-list of elements. Nothing else
  // (scripts, styles, classes, event handlers) is carried over.
  let classStyle = {};
  const BLOCK = { P: 'p', H1: 'h2', H2: 'h3', H3: 'h4', H4: 'h4', H5: 'h4', H6: 'h4', UL: 'ul', OL: 'ol', LI: 'li',
    TABLE: 'table', TBODY: 'tbody', THEAD: 'thead', TR: 'tr', TD: 'td', TH: 'th', BLOCKQUOTE: 'blockquote', HR: 'hr', BR: 'br' };
  function copy(node, out) {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out.append(document.createTextNode(n.textContent)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (/^(SCRIPT|STYLE|HEAD|TITLE|META|LINK|NOSCRIPT|TEMPLATE|IFRAME|OBJECT|EMBED|SVG|MATH)$/.test(tag)) continue;
      if (tag === 'A') {
        const href = safeHref(realHref(n.getAttribute('href') || ''));
        if (!href) { copy(n, out); continue; }
        const a = el('a'); a.href = href;
        if (!href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
        copy(n, a); out.append(a); continue;
      }
      if (tag === 'IMG') {
        // Docs export embeds pictures as data: URLs; linked ones are https.
        const src = n.getAttribute('src') || '';
        if (!/^(https:\/\/|data:image\/(png|jpeg|gif|webp);base64,)/i.test(src)) continue;
        const img = el('img'); img.src = src; img.alt = n.getAttribute('alt') || ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        out.append(img); continue;
      }
      if (tag === 'SPAN' || tag === 'B' || tag === 'STRONG' || tag === 'I' || tag === 'EM') {
        // Google Docs puts bold/italic in classes defined in the export's <style>.
        const st = ((n.getAttribute('style') || '') + [...n.classList].map(c => classStyle[c] || '').join(';')).replace(/\s/g, '');
        const bold = tag === 'B' || tag === 'STRONG' || /font-weight:(700|bold)/.test(st);
        const ital = tag === 'I' || tag === 'EM' || /font-style:italic/.test(st);
        let target = out;
        if (bold) { const b = el('strong'); target.append(b); target = b; }
        if (ital) { const i = el('em'); target.append(i); target = i; }
        copy(n, target); continue;
      }
      if (BLOCK[tag]) {
        const e = el(BLOCK[tag]);
        if (tag === 'TD' || tag === 'TH') ['colspan', 'rowspan'].forEach(k => n.hasAttribute(k) && e.setAttribute(k, n.getAttribute(k)));
        copy(n, e); out.append(e); continue;
      }
      copy(n, out); // div, sup, etc.: keep the contents only
    }
  }
  function clean(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    classStyle = {};
    doc.querySelectorAll('style').forEach(st => {
      for (const m of st.textContent.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) classStyle[m[1]] = (classStyle[m[1]] || '') + ';' + m[2];
    });
    doc.querySelectorAll('p.title, p.subtitle').forEach(p => p.remove()); // the doc's own title block
    const body = el('div', 'post-body');
    copy(doc.body, body);
    // Drop empty paragraphs (blank lines in the doc) unless they hold a picture.
    body.querySelectorAll('p, h2, h3, h4, li').forEach(p => {
      if (!p.textContent.trim() && !p.querySelector('img')) p.remove();
    });
    return body;
  }
  const excerpt = body => {
    const p = [...body.querySelectorAll('p')].find(x => x.textContent.trim().length > 40) || body.querySelector('p');
    const t = p ? p.textContent.trim() : '';
    return t.length > 240 ? t.slice(0, 237).replace(/\s+\S*$/, '') + '…' : t;
  };
  const postURL = id => `sensei.html?post=${encodeURIComponent(id)}`;

  function message(box, text) { box.replaceChildren(el('p', 'callout', text)); }

  async function showList() {
    let posts;
    try { posts = await listPosts(); } catch (e) { return message(list, 'Posts from Sensei Ken Durand, our instructors and guests will appear here. Check back soon.'); }
    if (!posts.length) return message(list, 'Posts from Sensei Ken Durand, our instructors and guests will appear here. Check back soon.');
    // Full previews for the 10 newest; older posts as a list of titles.
    const recent = posts.slice(0, 10), older = posts.slice(10);
    const bodies = await Promise.all(recent.map(p => fetchDoc(p.id).catch(() => null)));
    const cards = recent.map((p, i) => {
      const card = el('article', 'card post-card');
      card.append(el('time', 'eyebrow', longDate(p.date)));
      const h = el('h2'); const a = el('a', null, p.title); a.href = postURL(p.id); h.append(a); card.append(h);
      const body = bodies[i];
      if (body) {
        const pic = body.querySelector('img');
        if (pic) { const im = pic.cloneNode(); im.className = 'post-thumb'; card.prepend(im); }
        const t = excerpt(body); if (t) card.append(el('p', 'muted', t));
      }
      const more = el('a', 'more', 'Read the post →'); more.href = postURL(p.id); card.append(more);
      return card;
    });
    list.replaceChildren(...cards);
    if (older.length) {
      const det = el('details', 'post-archive'); det.append(el('summary', null, `Older posts (${older.length})`));
      const ul = el('ul');
      older.forEach(p => { const li = el('li'); li.append(el('time', null, longDate(p.date) + ' · ')); const a = el('a', null, p.title); a.href = postURL(p.id); li.append(a); ul.append(li); });
      det.append(ul); list.append(det);
    }
  }

  async function showPost(id) {
    if (list) list.closest('section').hidden = true;
    single.hidden = false;
    const box = single.querySelector('.post') || single;
    let posts = [], meta;
    try { posts = await listPosts(); meta = posts.find(p => p.id === id); } catch (e) { /* fall through */ }
    if (!meta) return message(box, 'That post could not be found. It may have been moved or renamed.');
    let body;
    try { body = await fetchDoc(id); } catch (e) { return message(box, 'That post could not be loaded right now. Please try again later.'); }
    document.title = `${meta.title} · Sensei's Corner · Keene YMCA Judo Club`;
    const head = el('header', 'post-head');
    head.append(el('time', 'eyebrow', longDate(meta.date)), el('h1', null, meta.title));
    const share = el('button', 'btn dark share', 'Copy link to this post');
    share.type = 'button';
    share.addEventListener('click', async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title: meta.title, url });
        else { await navigator.clipboard.writeText(url); share.textContent = 'Link copied'; }
      } catch (e) { /* cancelled */ }
    });
    box.replaceChildren(head, body, share);
  }

  async function showLatest() {
    try {
      const [p] = await listPosts();
      if (!p) return;
      const body = await fetchDoc(p.id);
      latest.replaceChildren();
      latest.append(el('time', 'eyebrow', 'Sensei\'s Corner · ' + longDate(p.date)));
      const h = el('h3'); const a = el('a', null, p.title); a.href = postURL(p.id); h.append(a); latest.append(h);
      const t = excerpt(body); if (t) latest.append(el('p', 'muted', t));
      latest.hidden = false;
    } catch (e) { /* keep hidden */ }
  }

  const id = new URLSearchParams(location.search).get('post');
  if (single && id) showPost(id);
  else if (list) showList();
  if (latest) showLatest();
})();
