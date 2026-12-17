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
  // Looked up on each click, so photos added later (Drive albums) are included.
  let items = [];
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
  document.addEventListener('click', e => {
    const b = e.target.closest('.gallery button[data-full]');
    if (!b) return;
    items = [...document.querySelectorAll('.gallery button[data-full]')];
    show(items.indexOf(b));
  });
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
