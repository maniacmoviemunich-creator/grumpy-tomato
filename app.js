/* Oberfläche: Anzeige, Statistik, Admin, Animationen. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const TZ = 'Europe/Berlin';
  const SCALES = [0.74, 0.76, 0.88, 0.9, 0.95, 0.97, 1, 1];
  const SAY = [
    'Das Sparschwein trägt jetzt eine Blume.', 'Das Sparschwein ist gewachsen.', 'Das Sparschwein trägt jetzt eine Fliege.',
    'Das Sparschwein trägt jetzt eine Krone.', 'Das Sparschwein trägt jetzt eine Sonnenbrille.',
    'Das Sparschwein ist jetzt golden.', 'Ein zweites Sparschwein ist da.',
  ];
  const MESSAGES = {
    OFFLINE: 'Keine Verbindung. Bitte noch einmal versuchen.',
    NOT_ALLOWED: 'Dieser Schlüssel darf hier nichts ändern.',
    SESSION_EXPIRED: 'Anmeldung abgelaufen. Bitte neu anmelden.',
    TOO_FAST: 'Nicht erfasst: zu schnell hintereinander.',
    RATE_LIMIT: 'Nicht erfasst: höchstens 30 pro Minute.',
    CHANGED: 'Der Stand hat sich geändert. Bitte erneut prüfen.',
    EMPTY: 'Das Sparschwein ist schon leer.',
    LOGIN_FAILED: 'GitHub nimmt diesen Schlüssel nicht an. Bitte noch einmal kopieren oder einen neuen anlegen.',
    TOKEN_FORMAT: 'Das ist nicht der richtige Schlüssel. Er beginnt mit github_pat_.',
    TOKEN_SCOPE: 'Dieser Schlüssel gilt nicht für dein Repository. Beim Anlegen muss genau dieses Repository ausgewählt sein.',
    TOKEN_READONLY: 'Der Schlüssel darf nur lesen. Beim Anlegen muss „Contents“ auf „Read and write“ stehen.',
    GH_LIMIT: 'GitHub bremst gerade. Bitte in einer Minute noch einmal versuchen.',
    CONFLICT: 'Nicht gespeichert, weil sich die Daten gleichzeitig geändert haben. Bitte noch einmal tippen.',
    CONFIG: 'Die Verbindung zu GitHub ist nicht möglich. Bitte die Anleitung prüfen.',
  };

  const euro = (cents) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  const stamp = (value) => new Intl.DateTimeFormat('de-DE', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  const noon = (key) => new Date(key + 'T12:00:00Z');
  const shortDate = (key) => key.slice(8, 10) + '.' + key.slice(5, 7) + '.';
  const longDate = (key) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' }).format(noon(key));
  const shiftDay = (key, n) => new Date(noon(key).getTime() + n * 86400000).toISOString().slice(0, 10);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* nur Komfort */ } },
  };

  const state = {
    summary: null, stats: null, log: null, until: null, busy: false, pendingId: null,
    shown: 0, pending: null, celebrating: null, range: 7, drops: 0, pendingWord: '',
    sound: storage.get('gt-sound') !== 'off',
  };
  const timers = {};
  const later = (name, ms, fn) => { clearTimeout(timers[name]); timers[name] = setTimeout(fn, ms); };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  let frame = 0;
  let audio = null;
  let store = null;

  const view = () => ({ '#statistik': 'stats', '#admin': 'admin' }[location.hash] || 'public');
  const loggedIn = () => !!state.until && Date.now() < state.until;
  const levelFor = (cents, list) => list.filter((m) => cents >= m).length;
  const announce = (text) => { $('live').textContent = text; };

  function notice(code) {
    const box = $('notice');
    const demoText = store && store.demo ? 'Demo-Modus: Einträge bleiben nur in diesem Browser.' : '';
    const text = code ? MESSAGES[code] || MESSAGES.OFFLINE : demoText;
    box.textContent = text;
    box.hidden = !text;
  }

  function toast(text) {
    $('toast').textContent = text;
    $('toast').hidden = false;
    later('toast', 3000, () => { $('toast').hidden = true; });
  }

  /* ---------- Ton ---------- */
  function unlockAudio() {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function play(notes) {
    if (!state.sound || !audio || audio.state !== 'running') return;
    notes.forEach(([freq, delay]) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + delay;
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.3);
    });
  }

  /* ---------- Animationen ---------- */
  function restart(node, cls) {
    node.classList.remove(cls);
    void node.getBoundingClientRect();
    node.classList.add(cls);
  }

  function dropCoin() {
    if (calm.matches) return;
    restart($('coin'), 'drop');
    restart($('pig-wobble'), 'wobble');
    restart($('crowd'), 'hop');
    play([[1319, 0.6], [1976, 0.68]]);
  }

  function countTo(cents, delay) {
    cancelAnimationFrame(frame);
    const done = () => { cancelAnimationFrame(frame); state.shown = cents; renderAmount(); };
    if (calm.matches || document.hidden) { clearTimeout(timers.count); clearTimeout(timers.settle); done(); return; }
    later('count', delay, () => {
      const from = state.shown;
      let start = null;
      const step = (t) => {
        if (start === null) start = t;
        const p = Math.min(1, (t - start) / 550);
        state.shown = Math.round(from + (cents - from) * (1 - Math.pow(1 - p, 3)));
        renderAmount();
        if (p < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    later('settle', delay + 900, done);
  }

  function rain(level) {
    const colors = ['#F2BE3A', '#3E8E4B', '#F6A5B5', '#5AA9E6'];
    const pieces = [];
    for (let i = 0; i < (level >= 3 ? 70 : 24); i++) {
      const piece = el('i', undefined, i % 2 === 0 ? 'tom' : '');
      piece.style.left = ((i * 37) % 100) + '%';
      piece.style.animationDelay = ((i * 53) % 90) / 100 + 's';
      if (i % 2) piece.style.background = colors[i % colors.length];
      pieces.push(piece);
    }
    $('rain').replaceChildren(...pieces);
  }

  function stopSurprise() {
    clearTimeout(timers.surprise);
    clearTimeout(timers.surpriseOff);
    state.pending = null;
    state.celebrating = null;
    $('rain').replaceChildren();
    $('mascot').classList.remove('jump');
  }

  /* Die Verwandlung erscheint erst, wenn die Münze gelandet ist. Bewusst ohne Text. */
  function surprise(level) {
    stopSurprise();
    state.pending = level;
    later('surprise', 950, () => {
      state.pending = null;
      state.celebrating = level;
      rain(level);
      restart($('mascot'), 'jump');
      play([[784, 0], [988, 0.12], [1175, 0.24], [1568, 0.36]]);
      announce('Neue Überraschung. ' + SAY[level - 1]);
      renderStage();
      later('surpriseOff', 4000, () => { stopSurprise(); renderStage(); });
    });
  }

  /* ---------- Darstellung ---------- */
  function renderAmount() {
    if (!state.summary) return;
    $('amount').textContent = euro(state.shown);
    const wanted = Math.min(3 + Math.floor(state.shown / 500), 24);
    const crowd = $('crowd');
    while (crowd.children.length > wanted) crowd.lastElementChild.remove();
    while (crowd.children.length < wanted) {
      const item = el('div');
      const inner = el('span');
      inner.innerHTML = window.GTArt.tomato(crowd.children.length);
      item.append(inner);
      crowd.append(item);
    }
  }

  function renderStage() {
    const s = state.summary;
    if (!s) return;
    const level = levelFor(s.total_cents, s.milestones);
    const look = state.pending ? Math.min(state.pending - 1, level) : level;
    const mood = s.total_cents >= s.milestones[3] ? 'strained' : s.total_cents >= s.milestones[1] ? 'grumpy' : 'happy';
    const classes = ['pig', mood];
    for (let i = 1; i <= look; i++) classes.push('l' + i);
    if (state.celebrating) classes.push('new' + state.celebrating);
    const svg = $('pig-wobble').firstElementChild;
    const next = classes.join(' ');
    if (svg.getAttribute('class') !== next) svg.setAttribute('class', next);
    const word = { happy: 'zufrieden', grumpy: 'leicht grummelig', strained: 'angestrengt' }[mood];
    svg.setAttribute('aria-label', `Sparschwein, ${word}, mit ${euro(s.total_cents)}`);
    $('pig-scale').style.transform = `scale(${SCALES[look]})`;
    /* Höhe des Kopfes (mit Krone etwas höher): daran hängt die Sprechblase. */
    $('bubble').style.setProperty('--head', ((look >= 4 ? 0.97 : 0.86) * SCALES[look]).toFixed(3));
    document.querySelector('.scene').classList.toggle('speaking', !!s.word);
    $('second').hidden = look < 7;

    const upcoming = s.milestones[level];
    const previous = level ? s.milestones[level - 1] : 0;
    const percent = upcoming ? Math.round(((s.total_cents - previous) / (upcoming - previous)) * 100) : 100;
    $('bar').firstElementChild.style.width = percent + '%';
    $('bar').setAttribute('aria-valuenow', percent);
    $('bar-text').textContent = upcoming ? `Noch ${euro(upcoming - s.total_cents)} bis zur nächsten Überraschung` : 'Alle Überraschungen entdeckt';
    $('bar-target').textContent = upcoming ? euro(upcoming) : '';
  }

  function renderViews() {
    const v = view();
    const queen = loggedIn();
    document.querySelectorAll('nav a').forEach((a) => {
      if (a.dataset.view === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('stage').hidden = !(v === 'public' || (v === 'admin' && queen));
    $('stage').classList.toggle('compact', v === 'admin');
    $('progress').hidden = v !== 'public';
    $('stats').hidden = v !== 'stats';
    $('login').hidden = !(v === 'admin' && !queen);
    $('admin').hidden = !(v === 'admin' && queen);
    $('session').textContent = state.until ? `Angemeldet bis ${stamp(state.until)} Uhr` : '';
    renderAdmin();
  }

  function renderAdmin() {
    const s = state.summary;
    const log = state.log;
    $('trigger').disabled = state.busy || !s;
    $('reverse').disabled = state.busy || !log || !log.latest;
    $('empty').disabled = state.busy || !s || s.total_cents <= 0;
    $('jump').hidden = !store || !store.demo;
    $('jump').disabled = state.busy || !s || !s.milestones.some((m) => m - 100 > s.total_cents);
    const rows = (log ? log.entries : []).map((t) => {
      const li = el('li');
      li.append(el('span', stamp(t.created_at)), el('span', t.type === 'add' ? (t.word ? `+1,00 € · „${t.word}“` : '+1,00 €') : `Storno −1,00 € (Eintrag vom ${shortDate(t.effective_date)})`));
      return li;
    });
    $('log').replaceChildren(...(rows.length ? rows : [el('li', 'In dieser Runde gibt es noch keine Einträge.')]));
  }

  function renderStats() {
    const st = state.stats;
    const s = state.summary;
    if (!st || !s) return;
    let high = null;
    let low = null;
    st.days.forEach((d) => {
      if (!high || d.cents > high.cents) high = d;
      if (!low || d.cents < low.cents) low = d;
    });
    const count = st.days.reduce((n, d) => n + d.count, 0);
    $('tiles').replaceChildren(...[
      ['Aktuell im Sparschwein', euro(s.total_cents), 'laufende Runde'],
      ['Gültige Einträge', String(count), 'alle Runden'],
      ['High Score', high ? euro(high.cents) : '–', high ? longDate(high.date) : 'noch keine Daten'],
      ['Low Score', low ? euro(low.cents) : '–', low ? longDate(low.date) : 'noch keine Daten'],
    ].map(([label, value, sub]) => {
      const card = el('div', undefined, 'card');
      card.append(el('span', label), el('strong', value), el('span', sub));
      return card;
    }));

    const byDay = Object.fromEntries(st.days.map((d) => [d.date, d.cents]));
    const span = [];
    for (let i = state.range - 1; i >= 0; i--) span.push(shiftDay(st.today, -i));
    const values = span.map((k) => byDay[k] || 0);
    const max = Math.max(100, ...values);
    $('chart').replaceChildren(...span.map((key, i) => {
      const column = el('div');
      column.title = `${longDate(key)}: ${euro(values[i])}`;
      const labelled = values[i] && (state.range === 7 || values[i] === max);
      const bar = el('i');
      bar.style.height = (values[i] / max) * 82 + '%';
      column.append(el('span', labelled ? `${values[i] / 100} €` : ''), bar);
      return column;
    }));
    $('axis').replaceChildren(...span.map((key, i) => el('div', state.range === 7 || (span.length - 1 - i) % 7 === 0 ? shortDate(key) : '')));
    $('chart').classList.toggle('dense', state.range > 7);
    $('axis').classList.toggle('dense', state.range > 7);
    $('chart').setAttribute('aria-label', `Balkendiagramm: Euro pro Tag der letzten ${state.range} Tage. Höchster Wert ${euro(Math.max(...values))}. Alle Werte stehen in der Tabelle darunter.`);
    document.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.range) === state.range)));

    $('days').replaceChildren(...st.days.map((d) => {
      const tr = el('tr');
      tr.append(el('td', longDate(d.date)), el('td', String(d.count)), el('td', euro(d.cents)));
      return tr;
    }));
    const archive = st.archive.map((a, i) => {
      const li = el('li');
      li.append(el('span', `Runde ${st.archive.length - i} · ${shortDate(a.from)} – ${shortDate(a.to)}`), el('span', euro(a.cents)));
      return li;
    });
    $('archive').replaceChildren(...(archive.length ? archive : [el('li', 'Noch keine abgeschlossene Runde.')]));
  }

  /* ---------- Sprechblase ---------- */
  /* Das Wort wird nur als Text eingesetzt (textContent), nie als HTML. */
  const cleanWord = (text) => Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, 48).join('');
  function speak(word, animate) {
    $('word').textContent = word || '';
    $('bubble').hidden = !word;
    $('bubble').dataset.size = (word || '').length > 28 ? 'xs' : (word || '').length > 14 ? 's' : '';
    $('bubble').classList.remove('pop');
    if (animate && word) restart($('bubble'), 'pop');
  }

  /* ---------- Daten ---------- */
  function apply(next) {
    const prev = state.summary;
    if (prev && next.version < prev.version) return; // veraltete Antwort
    state.summary = next;
    if (!prev) {
      state.shown = next.total_cents;
      renderAmount();
      clearTimeout(timers.word);
      speak(next.word, false);
    } else if (next.version !== prev.version) {
      const sameRound = next.round === prev.round;
      const coin = sameRound && next.adds > prev.adds;
      if (!sameRound || next.total_cents < prev.total_cents) stopSurprise();
      /* Das neue Wort erscheint, sobald die Münze gelandet ist. */
      clearTimeout(timers.word);
      if (coin && !calm.matches) {
        speak('', false);
        later('word', 900, () => speak(next.word, true));
      } else speak(next.word, false);
      if (coin) {
        dropCoin();
        /* Jede Stufe nur einmal pro Runde: maßgeblich ist der höchste erreichte Stand. */
        const reached = levelFor(next.peak_cents, next.milestones);
        if (reached > levelFor(prev.peak_cents, prev.milestones) && levelFor(next.total_cents, next.milestones) >= reached) surprise(reached);
      }
      countTo(next.total_cents, coin ? 620 : 0);
      if (next.total_cents !== prev.total_cents) announce(`Jetzt ${euro(next.total_cents)} im Sparschwein.` + (next.word ? ` Das Sparschwein sagt: ${next.word}` : ''));
    }
    renderStage();
    renderAdmin();
    renderStats();
  }

  async function refreshDetails() {
    if (view() === 'stats') { state.stats = await store.stats(); renderStats(); }
    if (view() === 'admin' && loggedIn()) {
      try { state.log = await store.log(); renderAdmin(); } catch (e) { await handle(e); }
    }
  }

  let loading = null;
  let again = false;
  async function refresh() {
    if (loading) { again = true; return loading; }
    loading = (async () => {
      do {
        again = false;
        try {
          apply(await store.summary());
          await refreshDetails();
          notice();
        } catch (e) {
          notice(e.code || 'OFFLINE');
          if (e.code === 'SESSION_EXPIRED') await handle(e);
        }
      } while (again);
    })();
    try { await loading; } finally { loading = null; }
  }

  async function signOut() {
    try { await store.logout(); } catch (e) { /* lokal trotzdem abmelden */ }
    state.until = null;
    state.log = null;
    if ($('dialog').open) $('dialog').close('cancel');
    renderViews();
  }

  async function handle(error) {
    const code = error.code || 'OFFLINE';
    if (code === 'SESSION_EXPIRED' || code === 'NOT_ALLOWED') {
      await signOut();
      $('login-error').textContent = MESSAGES[code];
      $('login-error').hidden = false;
    } else {
      toast(MESSAGES[code] || MESSAGES.OFFLINE);
    }
  }

  /* Gemeinsamer Ablauf für alle Schreibaktionen: Button sperren, speichern, anzeigen. */
  async function act(action, success) {
    if (state.busy) return;
    state.busy = true;
    renderAdmin();
    const started = Date.now();
    try {
      apply(await action());
      toast(success);
      state.log = await store.log();
    } catch (e) {
      await handle(e);
      if (e.code === 'CHANGED') await refresh();
    }
    setTimeout(() => { state.busy = false; renderAdmin(); }, Math.max(0, 900 - (Date.now() - started)));
  }

  function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  }

  function ask(title, text, label, onOk) {
    const dialog = $('dialog');
    $('dialog-title').textContent = title;
    $('dialog-text').textContent = text;
    $('dialog-ok').textContent = label;
    dialog.returnValue = 'cancel';
    dialog.onclose = () => { if (dialog.returnValue === 'ok') onOk(); };
    dialog.showModal();
  }

  /* ---------- Bedienung ---------- */
  function setTheme(mode) {
    $('theme').dataset.mode = mode;
    $('theme').setAttribute('aria-label', mode === 'dark' ? 'Helles Design einschalten' : 'Dunkles Design einschalten');
    document.querySelector('meta[name="theme-color"]').content = mode === 'dark' ? '#0F0F12' : '#F6F4F1';
  }
  function setSound() {
    $('sound').dataset.on = String(state.sound);
    $('sound').setAttribute('aria-label', state.sound ? 'Ton ausschalten' : 'Ton einschalten');
  }

  function bind() {
    $('theme').addEventListener('click', () => {
      const mode = $('theme').dataset.mode === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = mode;
      storage.set('gt-theme', mode);
      setTheme(mode);
    });
    dark.addEventListener('change', () => { if (!document.documentElement.dataset.theme) setTheme(dark.matches ? 'dark' : 'light'); });
    $('sound').addEventListener('click', () => {
      state.sound = !state.sound;
      storage.set('gt-sound', state.sound ? 'on' : 'off');
      setSound();
      unlockAudio();
    });
    // Browser erlauben Ton erst nach einer Berührung.
    document.addEventListener('pointerdown', unlockAudio);

    $('login-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const button = form.querySelector('button');
      button.disabled = true;
      $('login-error').hidden = true;
      try {
        await store.login(form.token.value);
        state.log = await store.log(); // prüft auf dem Server, ob das Konto die Queen ist
        state.until = await store.sessionUntil();
        form.reset();
        renderViews();
        $('trigger').focus();
      } catch (e) {
        await handle(e);
        $('login-error').textContent = MESSAGES[e.code] || MESSAGES.OFFLINE;
        $('login-error').hidden = false;
      }
      button.disabled = false;
    });
    $('logout').addEventListener('click', signOut);

    $('trigger').addEventListener('click', () => {
      unlockAudio();
      // Nach einem Verbindungsfehler gilt der nächste Tipp als Wiederholung (gleiche ID, keine Doppelbuchung).
      if (!state.pendingId) { state.pendingId = newId(); state.pendingWord = cleanWord($('wordinput').value); }
      act(async () => {
        try {
          const result = await store.add(state.pendingId, state.pendingWord);
          state.pendingId = null;
          $('wordinput').value = '';
          return result;
        } catch (e) {
          if (e.code && e.code !== 'OFFLINE') state.pendingId = null;
          throw e;
        }
      }, '+1,00 € erfasst');
    });
    $('wordinput').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); $('trigger').click(); }
    });
    $('reverse').addEventListener('click', () => {
      const latest = state.log && state.log.latest;
      if (!latest) return;
      ask('Letzten Eintrag über 1,00 € wirklich stornieren?', `Erfasst am ${stamp(latest.created_at)} Uhr. Der Eintrag bleibt im Protokoll sichtbar.`, 'Stornieren',
        () => act(() => store.reverse(latest.id), 'Storniert: −1,00 €'));
    });
    $('empty').addEventListener('click', () => {
      const s = state.summary;
      ask(`Sparschwein mit ${euro(s.total_cents)} wirklich leeren?`, 'Der Stand wandert ins Archiv, eine neue Runde beginnt bei 0,00 €. Alle Überraschungen starten von vorn.', 'Leeren',
        () => act(() => store.empty(s.round), 'Sparschwein geleert'));
    });
    $('jump').addEventListener('click', () => { stopSurprise(); act(() => store.jump(), 'Demo-Sprung'); });
    document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { state.range = Number(b.dataset.range); renderStats(); }));
    window.addEventListener('hashchange', () => { renderViews(); refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkSession(); refresh(); } });
    window.addEventListener('online', refresh);
  }

  function checkSession() {
    if (state.until && Date.now() >= state.until) handle({ code: 'SESSION_EXPIRED' });
  }

  async function start() {
    $('mascot').innerHTML = window.GTArt.tomato(0);
    $('pig-wobble').innerHTML = window.GTArt.pig('Sparschwein');
    $('second').innerHTML = window.GTArt.pig('Zweites kleines Sparschwein');
    $('coin').innerHTML = window.GTArt.coin();
    const saved = storage.get('gt-theme');
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
    setTheme(document.documentElement.dataset.theme || (dark.matches ? 'dark' : 'light'));
    setSound();
    try {
      store = window.GTData.create(window.GT_CONFIG);
    } catch (e) {
      notice(e.code || 'CONFIG');
      return;
    }
    bind();
    if (store.demo) {
      // Im Demo-Modus soll niemand einen echten Schlüssel eintippen.
      $('login-form').querySelectorAll('label').forEach((label) => { label.hidden = true; label.firstElementChild.required = false; });
      $('token-hint').hidden = true;
      $('login-form').querySelector('button').textContent = 'Demo-Anmeldung';
    }
    renderViews();
    try { state.until = await store.sessionUntil(); } catch (e) { state.until = null; }
    renderViews();
    await refresh();
    store.subscribe(refresh);
    // Regelmäßig nachfragen (GitHub meldet Änderungen nicht von allein).
    setInterval(() => { if (!document.hidden) { checkSession(); refresh(); } }, store.pollMs || 15000);
  }

  start();
})();
