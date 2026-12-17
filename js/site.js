// Keene YMCA Judo Club — small site helpers (no dependencies)

// Mobile menu
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
}

// Notice banner: hides itself after the date in data-until (YYYY-MM-DD),
// so a closure notice never goes stale.
document.querySelectorAll('.notice[data-until]').forEach(el => {
  const until = new Date(el.dataset.until + 'T23:59:59');
  if (isNaN(until) || new Date() > until) el.hidden = true;
});

// Gallery lightbox
const box = document.querySelector('.lightbox');
if (box) {
  const items = [...document.querySelectorAll('.gallery button[data-full]')];
  const img = box.querySelector('img');
  const cap = box.querySelector('p');
  let i = 0;
  const show = n => {
    i = (n + items.length) % items.length;
    img.src = items[i].dataset.full;
    img.alt = items[i].querySelector('img').alt;
    cap.textContent = items[i].dataset.caption || '';
    box.classList.add('open');
  };
  items.forEach((b, n) => b.addEventListener('click', () => show(n)));
  box.querySelector('.close').addEventListener('click', () => box.classList.remove('open'));
  box.querySelector('.prev').addEventListener('click', () => show(i - 1));
  box.querySelector('.next').addEventListener('click', () => show(i + 1));
  box.addEventListener('click', e => { if (e.target === box) box.classList.remove('open'); });
  document.addEventListener('keydown', e => {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') box.classList.remove('open');
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
}

document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

// Upcoming events: hide events whose end date (data-end, YYYY-MM-DD) has passed.
document.querySelectorAll('.event-list').forEach(list => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  list.querySelectorAll('li[data-end]').forEach(li => {
    if (new Date(li.dataset.end + 'T23:59:59') < today) li.hidden = true;
  });
  const empty = list.parentElement.querySelector('.empty');
  if (empty && !list.querySelector('li:not([hidden])')) empty.hidden = false;
});

// Home page: show upcoming club-hosted events (marked data-hosted on news.html).
const clubBanner = document.getElementById('club-events');
if (clubBanner) {
  fetch('news.html', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const items = [...doc.querySelectorAll('.event-list li[data-hosted][data-end]')]
      .filter(li => new Date(li.dataset.end + 'T23:59:59') >= today)
      .slice(0, 3);
    if (!items.length) return;
    const list = clubBanner.querySelector('.hb-list');
    items.forEach(li => {
      const d = new Date(li.dataset.end + 'T12:00:00');
      const name = li.querySelector('a')?.textContent.trim() || '';
      const where = li.querySelector('.where')?.textContent.trim() || '';
      const item = document.createElement('li');
      item.innerHTML = '<div class="hb-date"><small></small><b></b></div><div><strong></strong><span class="where"></span></div>';
      item.querySelector('small').textContent = d.toLocaleString('en-US', { month: 'short' });
      item.querySelector('b').textContent = d.getDate();
      item.querySelector('strong').textContent = name;
      item.querySelector('.where').textContent = where;
      list.appendChild(item);
    });
    clubBanner.hidden = false;
  }).catch(() => {});
}
