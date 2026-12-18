// Keene YMCA Judo: Nage waza page (Gokyo and Shinmeisho throws, with picks for the rank exam).
// Throws live in data/nage-waza.json. The chosen rank and ticked throws are kept in
// localStorage on this device only.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KEY = 'keene-judo-gokyo';
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const saved = load(KEY);
  const state = { rank: saved.rank || null, picks: new Set(saved.picks || []), mine: !!saved.mine };
  const save = () => localStorage.setItem(KEY, JSON.stringify({ rank: state.rank, picks: [...state.picks], mine: state.mine }));
  let DATA;

  // Read-aloud: only when the device has a Japanese voice (see study.js).
  const synth = window.speechSynthesis;
  let jaVoice = null;
  function pickVoice() {
    jaVoice = synth ? synth.getVoices().find(v => /^ja([-_]|$)/i.test(v.lang)) || null : null;
    document.body.classList.toggle('can-speak', !!jaVoice);
  }
  if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }
  function speakBtn(kana) {
    const b = el('button', 'speak', '🔊'); b.type = 'button';
    b.title = 'Hear it in Japanese'; b.setAttribute('aria-label', 'Hear it in Japanese');
    b.addEventListener('click', () => {
      if (!jaVoice) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(kana); u.voice = jaVoice; u.lang = jaVoice.lang; u.rate = 0.8;
      synth.speak(u);
    });
    return b;
  }

  // Rank value is "junior:3" or "senior:1". Default to the rank chosen on the study page.
  function defaultRank() {
    const s = load('keene-judo-study');
    if (s.system === 'senior' || s.system === 'junior') return `${s.system}:${s.rank || 0}`;
    return 'junior:0';
  }
  function required() {
    const [sys, i] = state.rank.split(':');
    const r = DATA.required[sys];
    return { name: r.names[+i], count: r.count[+i] };
  }

  function renderPicker() {
    const sel = $('g-rank'); sel.replaceChildren();
    [['junior', 'Junior ranks'], ['senior', 'Senior ranks']].forEach(([sys, label]) => {
      const og = el('optgroup'); og.label = label;
      DATA.required[sys].names.forEach((n, i) => { const o = el('option', null, n); o.value = `${sys}:${i}`; og.append(o); });
      sel.append(og);
    });
    if (![...sel.options].some(o => o.value === state.rank)) state.rank = defaultRank();
    sel.value = state.rank;
    $('g-mine').checked = state.mine;
  }
  function renderSummary() {
    const { name, count } = required(), n = state.picks.size;
    const s = $('g-summary'); s.replaceChildren();
    s.append('For ', el('b', null, name), ' you demonstrate ', el('b', null, `${count} of the 40 Gokyo throws`), ', chosen with your coach. ');
    const status = el('span', 'g-count ' + (n >= count ? 'ok' : ''),
      n === 0 ? 'Tick the throws you’ll show.' : n >= count ? `You’ve picked ${n}: that’s enough ✓` : `You’ve picked ${n} of ${count}.`);
    s.append(status);
  }

  function renderLegend() {
    const box = $('g-legend'); box.replaceChildren();
    Object.entries(DATA.types).forEach(([k, v]) => box.append(el('span', 'g-type t-' + k, v)));
  }

  function renderGroups() {
    const out = $('g-groups'); out.replaceChildren();
    let lastSet = null;
    DATA.groups.forEach(g => {
      const throws = state.mine ? g.throws.filter(t => state.picks.has(t.n)) : g.throws;
      if (!throws.length) return;
      if (g.set === 'gokyo' && lastSet !== 'gokyo') {
        const head = el('div', 'g-set');
        const h = el('h2'); h.append('Gokyo no waza ', el('span', 'g-en', '· The 40 throws in five groups'));
        const say = el('p', 'say'); say.append(el('span', 'say-label', 'Sounds like: '), 'goh-kyoh noh wah-zah', ' ', speakBtn('ごきょうのわざ'));
        head.append(h, say); out.append(head);
      }
      lastSet = g.set;
      const sub = g.set === 'gokyo';
      const sec = el('section', 'g-group' + (sub ? '' : ' g-set'));
      const h = el(sub ? 'h3' : 'h2'); h.append(`${g.name} `, el('span', 'g-en', '· ' + g.en));
      const say = el('p', 'say'); say.append(el('span', 'say-label', 'Sounds like: '), g.say, ' ', speakBtn(g.kana));
      const list = el('ol', 'g-list'); list.start = g.throws[0].n;
      throws.forEach(t => {
        const li = el('li', 'g-throw' + (state.picks.has(t.n) ? ' picked' : '')); li.value = t.n;
        const pick = el('label', 'g-pick');
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = state.picks.has(t.n);
        cb.setAttribute('aria-label', `I'll demonstrate ${t.jp}`);
        cb.addEventListener('change', () => {
          cb.checked ? state.picks.add(t.n) : state.picks.delete(t.n);
          li.classList.toggle('picked', cb.checked); save(); renderSummary();
          if (state.mine && !cb.checked) renderGroups();
        });
        pick.append(cb);
        const body = el('div', 'g-body');
        const name = el('div', 'g-name'); name.append(el('span', 'g-num', t.n + '.'), el('b', null, t.jp));
        const s = el('div', 'say'); s.append(t.say, ' ', speakBtn(t.kana));
        const meta = el('div', 'g-meta'); meta.append(el('span', 'g-en-name', t.en), el('span', 'g-type t-' + t.type, DATA.types[t.type].split(' (')[0]));
        if (t.note) meta.append(el('span', 'g-note', t.note));
        const watch = el('a', 'g-watch', 'Watch ▶'); watch.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent('Kodokan judo ' + t.jp);
        watch.target = '_blank'; watch.rel = 'noopener'; watch.title = `Search YouTube for ${t.jp} videos`;
        body.append(name, s, meta);
        li.append(pick, body, watch);
        list.append(li);
      });
      sec.append(h, say);
      if (g.intro) sec.append(el('p', 'g-set-intro', g.intro));
      sec.append(list); out.append(sec);
    });
    if (!out.children.length) out.append(el('p', 'callout', 'You haven’t picked any throws yet. Untick “Show only the throws I’ve picked” to see them all.'));
  }

  function render() { renderPicker(); renderSummary(); renderGroups(); }

  fetch('data/nage-waza.json', { cache: 'no-cache' }).then(r => r.json()).then(d => {
    DATA = d;
    if (!state.rank) state.rank = defaultRank();
    renderLegend(); render();
    $('g-rank').addEventListener('change', e => { state.rank = e.target.value; save(); renderSummary(); });
    $('g-mine').addEventListener('change', e => { state.mine = e.target.checked; save(); renderGroups(); });
    $('g-clear').addEventListener('click', () => {
      if (state.picks.size && !confirm('Clear all the throws you’ve picked?')) return;
      state.picks.clear(); save(); render();
    });
  }).catch(() => {
    document.querySelector('.gokyo .wrap').prepend(el('p', 'callout', 'Sorry, the throws could not be loaded. Please reload the page.'));
  });
})();
