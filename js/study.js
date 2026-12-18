// Keene YMCA Judo: rank exam study page (flashcards, practice test, study list).
// Questions and answers live in data/study.json. No dependencies, nothing leaves
// the browser; the chosen rank and settings are remembered in localStorage.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const KEY = 'keene-judo-study';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const state = { system: saved.system || 'junior', rank: saved.rank ?? 0, onlyNew: !!saved.onlyNew,
    jpFirst: !!saved.jpFirst, vocabOnly: !!saved.vocabOnly, tab: 'cards' };
  const save = () => localStorage.setItem(KEY, JSON.stringify({ system: state.system, rank: state.rank,
    onlyNew: state.onlyNew, jpFirst: state.jpFirst, vocabOnly: state.vocabOnly }));
  let DATA;

  // ---------- pronunciation: respelling on screen, optional read-aloud ----------
  // The 🔊 buttons only show when the device has a Japanese voice (most phones and
  // tablets do). They read the kana spelling, which a Japanese voice says correctly.
  const synth = window.speechSynthesis;
  let jaVoice = null;
  function pickVoice() {
    jaVoice = synth ? synth.getVoices().find(v => /^ja([-_]|$)/i.test(v.lang)) || null : null;
    document.body.classList.toggle('can-speak', !!jaVoice);
  }
  if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }
  function speak(kana) {
    if (!jaVoice || !kana) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(kana); u.voice = jaVoice; u.lang = jaVoice.lang; u.rate = 0.8;
    synth.speak(u);
  }
  function speakBtn(kana, label = '') {
    const b = el('button', 'speak', '🔊' + (label ? ' ' + label : '')); b.type = 'button';
    b.title = 'Hear it in Japanese'; b.setAttribute('aria-label', 'Hear it in Japanese');
    b.addEventListener('click', e => { e.stopPropagation(); speak(kana); });
    return b;
  }
  function sayEl(item, withButton) {
    if (!item.say) return null;
    const s = el('span', 'say'); s.append(el('span', 'say-label', 'Sounds like: '), item.say);
    if (withButton && item.kana) s.append(' ', speakBtn(item.kana));
    return s;
  }

  // ---------- items for the chosen rank ----------
  const levelOf = (n, cutoffs) => cutoffs.findIndex(c => n <= c);
  function allItems(system) {
    const r = DATA.ranks[system];
    const k = DATA.knowledge.map(q => {
      const mc = Array.isArray(q.options);
      const answer = mc ? q.correct.map(i => q.options[i]).join(' and ') : (q.a || '');
      return { id: 'k' + q.n, kind: 'knowledge', n: q.n, level: levelOf(q.n, r.knowledgeCutoffs),
        front: q.q, back: answer, options: mc ? q.options : null, correct: mc ? q.correct : null,
        pending: !answer, review: !!q.review,
        say: q.say ? q.say.map(([t, s]) => q.say.length > 1 ? `${t}: ${s}` : s).join(' · ') : null,
        kana: q.say ? q.say.map(x => x[2]).join('、') : null };
    });
    const v = DATA.vocab.map(w => ({ id: 'v' + w.n, kind: 'vocab', n: w.n, level: levelOf(w.n, r.vocabCutoffs),
      front: w.en, back: w.jp, also: w.also, note: w.note, pending: false, review: !!w.review,
      say: w.say, kana: w.kana }));
    return [...k, ...v];
  }
  function itemsForRank({ includePending = false } = {}) {
    return allItems(state.system).filter(i =>
      (state.onlyNew ? i.level === state.rank : i.level <= state.rank) && (includePending || !i.pending));
  }

  // ---------- rank picker ----------
  function renderPicker() {
    const r = DATA.ranks[state.system];
    if (state.rank >= r.names.length) state.rank = r.names.length - 1;
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.system === state.system));
    $('rank').replaceChildren(...r.names.map((name, i) => { const o = el('option', null, name); o.value = i; return o; }));
    $('rank').value = state.rank;
    $('only-new').checked = state.onlyNew;
    $('cards-japanese-first').checked = state.jpFirst;
    $('cards-vocab-only').checked = state.vocabOnly;
    const all = allItems(state.system).filter(i => i.level <= state.rank);
    const k = all.filter(i => i.kind === 'knowledge').length, v = all.filter(i => i.kind === 'vocab').length;
    const s = $('rank-summary'); s.replaceChildren();
    s.append('For ', el('b', null, r.names[state.rank]), ` you need to know ${k} general knowledge questions and ${v} vocabulary terms. To pass the written test you need `,
      el('b', null, `${r.passScore[state.rank]} correct`), ' (70%).');
    if (state.onlyNew) {
      const fresh = all.filter(i => i.level === state.rank).length;
      s.append(` Showing only the ${fresh} that are new for this rank.`);
    }
  }
  function refresh() { save(); renderPicker(); startCards(); resetTest(); renderList(); }

  // ---------- flashcards ----------
  let deck = [], card = null, flipped = false, doneCount = 0;
  function startCards() {
    let items = itemsForRank();
    if (state.vocabOnly) items = items.filter(i => i.kind === 'vocab');
    deck = shuffle(items); doneCount = 0; $('cards-done').hidden = true; $('flashcard').hidden = false;
    nextCard();
  }
  function nextCard() {
    card = deck.shift(); flipped = false;
    if (!card) { $('fc-speak').hidden = true; $('flashcard').hidden = true; $('fc-actions').hidden = true; $('cards-done').hidden = false; $('cards-progress').textContent = ''; return; }
    const vocab = card.kind === 'vocab', reverse = vocab && state.jpFirst;
    $('fc-kind').textContent = vocab ? (reverse ? 'What does this mean?' : 'Say it in Japanese') : 'General knowledge';
    const front = $('fc-front'); front.replaceChildren(reverse ? card.back : card.front);
    if (reverse && card.say) front.append(el('small', 'say', card.say));
    const back = $('fc-back'); back.replaceChildren(reverse ? card.front : card.back);
    back.classList.toggle('long', !vocab && card.back.length > 60);
    if (vocab && !reverse && card.also) back.append(el('small', null, 'Also: ' + card.also));
    if (!reverse && card.say) back.append(el('small', 'say', (vocab ? '' : 'Sounds like: ') + card.say));
    back.hidden = true; $('fc-hint').hidden = false; $('fc-actions').hidden = true;
    $('fc-speak').hidden = !(card.kana && reverse);
    $('cards-progress').textContent = `${deck.length + 1} card${deck.length ? 's' : ''} left · ${doneCount} learned`;
  }
  function flip() { if (!card || flipped) return; flipped = true; $('fc-back').hidden = false; $('fc-hint').hidden = true; $('fc-actions').hidden = false; $('fc-speak').hidden = !card.kana; }
  function grade(gotIt) {
    if (!card || !flipped) return;
    if (gotIt) doneCount++;
    else deck.splice(Math.min(deck.length, 3 + Math.floor(Math.random() * 3)), 0, card); // see it again soon
    nextCard();
  }

  // ---------- practice test ----------
  let test = null;
  function resetTest() {
    test = null;
    const n = itemsForRank().length;
    $('test-intro').textContent = `${n} questions are available for ${DATA.ranks[state.system].names[state.rank]}${state.onlyNew ? ' (new for this rank only)' : ''}. You need 70% to pass.`;
    $('test-start').hidden = false; $('test-q').hidden = true; $('test-result').hidden = true;
  }
  function vocabQuestion(item) {
    const pool = [...new Set(allItems(state.system).filter(i => i.kind === 'vocab' && i.back !== item.back).map(i => i.back))];
    const opts = shuffle([item.back, ...shuffle(pool).slice(0, 3)]);
    return { item, kind: 'Vocabulary', text: `What is the Japanese for “${item.front}”?`, options: opts, correct: [opts.indexOf(item.back)] };
  }
  function buildQuestion(item) {
    if (item.kind === 'vocab') return vocabQuestion(item);
    if (item.options) {
      const order = shuffle(item.options.map((_, i) => i));
      return { item, kind: 'General knowledge', text: item.front, options: order.map(i => item.options[i]),
        correct: item.correct.map(c => order.indexOf(c)), multi: item.correct.length > 1 };
    }
    return { item, kind: 'General knowledge', text: item.front, self: true };
  }
  function startTest(length, items) {
    let pool = shuffle(items || itemsForRank());
    if (length !== 'all') pool = pool.slice(0, length);
    if (!pool.length) return;
    test = { qs: pool.map(buildQuestion), i: 0, right: 0, missed: [] };
    $('test-start').hidden = true; $('test-result').hidden = true; $('test-q').hidden = false;
    showQuestion();
  }
  function showQuestion() {
    const q = test.qs[test.i]; test.answered = false; test.picked = new Set();
    $('test-progress').textContent = `Question ${test.i + 1} of ${test.qs.length}`;
    $('test-score').textContent = `${test.right} right so far`;
    $('tq-kind').textContent = q.kind + (q.multi ? ' · choose all that apply' : '');
    $('tq-text').textContent = q.text;
    $('tq-feedback').hidden = true; $('tq-next-row').hidden = true;
    const box = $('tq-options'); box.replaceChildren();
    $('tq-self').hidden = !q.self;
    if (q.options) {
      q.options.forEach((o, i) => {
        const b = el('button'); b.type = 'button';
        b.append(el('span', 'key', String(i + 1)), el('span', null, o));
        b.addEventListener('click', () => pick(i));
        box.append(b);
      });
      if (q.multi) {
        const check = el('button', 'btn', 'Check answer'); check.type = 'button'; check.id = 'tq-check';
        check.addEventListener('click', checkMulti);
        box.append(check);
      }
    }
  }
  function pick(i) {
    const q = test.qs[test.i]; if (test.answered) return;
    if (q.multi) {
      test.picked.has(i) ? test.picked.delete(i) : test.picked.add(i);
      $('tq-options').querySelectorAll('button:not(.btn)').forEach((b, j) => b.setAttribute('aria-pressed', test.picked.has(j)));
      return;
    }
    test.picked = new Set([i]); finishChoice();
  }
  function checkMulti() { if (!test.picked.size) return; finishChoice(); }
  function finishChoice() {
    const q = test.qs[test.i]; test.answered = true;
    const ok = q.correct.length === test.picked.size && q.correct.every(c => test.picked.has(c));
    $('tq-options').querySelectorAll('button').forEach((b, j) => {
      if (b.classList.contains('btn')) { b.remove(); return; }
      b.disabled = true;
      if (q.correct.includes(j)) b.classList.add('right');
      else if (test.picked.has(j)) b.classList.add('wrong');
    });
    record(ok);
  }
  function showSelfAnswer() {
    const q = test.qs[test.i];
    $('tq-self').hidden = true;
    const f = $('tq-feedback'); f.className = 'tq-feedback'; f.replaceChildren(el('b', null, 'Answer'), q.item.back);
    const say = sayEl(q.item, true); if (say) f.append(say);
    const row = el('div', 'btn-row');
    const yes = el('button', 'btn', 'I got it right'), no = el('button', 'btn dark', 'I got it wrong');
    yes.type = no.type = 'button';
    yes.addEventListener('click', () => { row.remove(); test.answered = true; record(true, true); });
    no.addEventListener('click', () => { row.remove(); test.answered = true; record(false, true); });
    row.append(yes, no); f.append(row); f.hidden = false;
  }
  function record(ok, self) {
    const q = test.qs[test.i];
    if (ok) test.right++; else test.missed.push(q.item);
    $('test-score').textContent = `${test.right} right so far`;
    const f = $('tq-feedback');
    if (!self) {
      f.className = 'tq-feedback ' + (ok ? 'right' : 'wrong');
      f.replaceChildren(el('b', null, ok ? 'Correct!' : 'Not quite.'), q.item.kind === 'vocab'
        ? `${q.item.front} = ${q.item.back}${q.item.also ? ' (also ' + q.item.also + ')' : ''}` : 'Answer: ' + q.item.back);
      const say = sayEl(q.item, true); if (say) f.append(say);
    } else f.className = 'tq-feedback ' + (ok ? 'right' : 'wrong');
    f.hidden = false;
    $('tq-next').textContent = test.i + 1 < test.qs.length ? 'Next' : 'See my score';
    $('tq-next-row').hidden = false; $('tq-next').focus();
  }
  function nextQuestion() {
    if (!test || !test.answered) return;
    test.i++;
    if (test.i < test.qs.length) showQuestion(); else showResult();
  }
  function showResult() {
    const pct = Math.round(100 * test.right / test.qs.length), pass = test.right / test.qs.length >= 0.7;
    $('test-q').hidden = true;
    const box = $('test-result'); box.hidden = false; box.className = 'test-result card ' + (pass ? 'pass' : 'fail');
    $('tr-title').textContent = pass ? 'Passed! 🎉' : 'Keep practising';
    $('tr-score').textContent = `You got ${test.right} of ${test.qs.length} right (${pct}%). The pass mark is 70%.`;
    const m = $('tr-missed'); m.replaceChildren();
    if (test.missed.length) {
      m.append(el('p', null, 'Ones to review:'));
      const ul = el('ul', 'missed-list');
      test.missed.forEach(it => { const li = el('li'); li.append(it.front + ' — ', el('b', null, it.back));
        const say = sayEl(it, true); if (say) li.append(say);
        ul.append(li); });
      m.append(ul);
    }
    $('tr-retry-missed').hidden = !test.missed.length;
  }

  // ---------- study list ----------
  function renderList() {
    const r = DATA.ranks[state.system], items = itemsForRank({ includePending: true });
    const out = $('study-list'); out.replaceChildren();
    const levels = [...new Set(items.map(i => i.level))].sort((a, b) => a - b);
    levels.forEach(lv => {
      [['knowledge', 'General knowledge'], ['vocab', 'Vocabulary (English → Japanese)']].forEach(([kind, title]) => {
        const rows = items.filter(i => i.level === lv && i.kind === kind);
        if (!rows.length) return;
        const g = el('div', 'list-group');
        g.append(el('h3', null, `${r.names[lv]}: ${title}`));
        const t = el('table', 'list-table');
        rows.forEach(i => {
          const tr = el('tr');
          tr.append(el('td', null, `${i.n}. ${i.front}`));
          const a = el('td', 'ans');
          if (i.pending) a.append(el('span', 'pending', 'Answer to be confirmed: ask your instructor'));
          else {
            a.append(i.back + (i.also ? ` (also ${i.also})` : ''));
            const say = sayEl(i, true); if (say) a.append(say);
          }
          tr.append(a); t.append(tr);
        });
        g.append(t); out.append(g);
      });
    });
  }

  // ---------- tabs, events, keyboard ----------
  function showTab(name) {
    state.tab = name;
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name));
    ['cards', 'test', 'list'].forEach(t => $('panel-' + t).hidden = t !== name);
  }
  function wire() {
    document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
      if (state.system === b.dataset.system) return;
      state.system = b.dataset.system; state.rank = 0; refresh();
    }));
    $('rank').addEventListener('change', e => { state.rank = +e.target.value; refresh(); });
    $('only-new').addEventListener('change', e => { state.onlyNew = e.target.checked; refresh(); });
    $('cards-japanese-first').addEventListener('change', e => { state.jpFirst = e.target.checked; save(); startCards(); });
    $('cards-vocab-only').addEventListener('change', e => { state.vocabOnly = e.target.checked; save(); startCards(); });
    $('cards-restart').addEventListener('click', startCards);
    $('cards-done-restart').addEventListener('click', startCards);
    $('flashcard').addEventListener('click', flip);
    $('fc-speak-btn').addEventListener('click', () => card && speak(card.kana));
    $('fc-again').addEventListener('click', () => grade(false));
    $('fc-got').addEventListener('click', () => grade(true));
    document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
    document.querySelectorAll('#test-start [data-length]').forEach(b => b.addEventListener('click', () =>
      startTest(b.dataset.length === 'all' ? 'all' : +b.dataset.length)));
    $('tq-show').addEventListener('click', showSelfAnswer);
    $('tq-next').addEventListener('click', nextQuestion);
    $('tr-retry-missed').addEventListener('click', () => startTest('all', test.missed));
    $('tr-new').addEventListener('click', resetTest);
    document.addEventListener('keydown', e => {
      if (e.target.matches('select, input') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (state.tab === 'cards') {
        if (e.key === ' ' || e.key === 'Enter') { if (!flipped) { e.preventDefault(); flip(); } }
        else if (e.key === '1') grade(false);
        else if (e.key === '2') grade(true);
        else if (e.key === 's' && card && !$('fc-speak').hidden) speak(card.kana);
      } else if (state.tab === 'test' && test && !$('test-q').hidden) {
        const q = test.qs[test.i], n = parseInt(e.key, 10);
        if (q.options && n >= 1 && n <= q.options.length && !test.answered) pick(n - 1);
        else if (e.key === 'Enter' && test.answered && document.activeElement !== $('tq-next')) { e.preventDefault(); nextQuestion(); }
      }
    });
  }

  fetch('data/study.json', { cache: 'no-cache' }).then(r => r.json()).then(d => {
    DATA = d; wire(); refresh(); showTab('cards');
  }).catch(() => {
    document.querySelector('.study .wrap').prepend(el('p', 'callout', 'Sorry, the study questions could not be loaded. Please reload the page.'));
  });
})();
