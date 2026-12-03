/* Datenzugriff: GitHub im Echtbetrieb (öffentlich lesen, mit Schlüssel schreiben), localStorage im Demo-Modus.
   Beide bieten dieselben Funktionen. Die Zähl-Regeln stehen nur einmal hier und gelten für beide. */
(function () {
  'use strict';
  const DAY = 86400000;
  const SESSION_DAYS = 30;                 // so lange bleibt die Tomato Queen mit ihrem Schlüssel angemeldet
  const MILESTONES = [1000, 2500, 5000, 10000, 15000, 25000, 50000];
  const DATA_PATH = 'grumpy-tomato-data.json';
  const DATA_BRANCH = 'data';              // eigener Zweig, damit Einträge keine neue Veröffentlichung der Seite auslösen
  const TOKEN_PREFIX = 'github_pat_';      // nur "fine-grained" Schlüssel, die für ein einziges Repository gelten

  class AppError extends Error {
    constructor(code) { super(code); this.code = code; }
  }

  /* ---------- Zähl-Regeln auf dem Datenbestand ---------- */
  const day = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  const open = (db) => db.rounds.find((r) => !r.end);
  const sum = (db, round) => db.tx.filter((t) => t.round === round).reduce((s, t) => s + (t.type === 'add' ? 100 : -100), 0);
  const latest = (db) => {
    const undone = new Set(db.tx.map((t) => t.ref));
    return [...db.tx].reverse().find((t) => t.round === open(db).id && t.type === 'add' && !undone.has(t.id)) || null;
  };
  const summary = (db) => ({
    version: db.version, round: open(db).id, total_cents: sum(db, open(db).id),
    adds: db.tx.filter((t) => t.round === open(db).id && t.type === 'add').length,
    peak_cents: open(db).peak, milestones: MILESTONES, word: (latest(db) || {}).word || '',
  });
  const cleanWord = (text) => Array.from(String(text || '')
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
    .replace(/[\s\u0000-\u001F\u007F-\u009F]+/g, ' ').trim()).slice(0, 48).join('').trim();
  const book = (db, type, date, ref, word) => {
    db.seq += 1;
    db.tx.push({ id: db.seq, round: open(db).id, type, at: Date.now(), date, ref: ref || null, word: cleanWord(word) });
    const r = open(db);
    r.peak = Math.max(r.peak, sum(db, r.id));
  };
  const statsOf = (db) => {
    const days = {};
    db.tx.forEach((t) => { days[t.date] = (days[t.date] || 0) + (t.type === 'add' ? 1 : -1); });
    return {
      today: day(Date.now()),
      days: Object.keys(days).filter((d) => days[d] > 0).sort().reverse().map((d) => ({ date: d, count: days[d], cents: days[d] * 100 })),
      archive: db.rounds.filter((r) => r.end).reverse().map((r) => ({ round: r.id, cents: sum(db, r.id), from: day(r.start), to: day(r.end) })),
    };
  };
  const logOf = (db) => {
    const l = latest(db);
    return {
      round: open(db).id,
      latest: l && { id: l.id, created_at: l.at },
      entries: db.tx.filter((t) => t.round === open(db).id).slice(-8).reverse().map((t) => ({ id: t.id, type: t.type, created_at: t.at, effective_date: t.date, word: t.word })),
    };
  };
  const doAdd = (db, word) => book(db, 'add', day(Date.now()), null, word);
  const doReverse = (db, id) => {
    const l = latest(db);
    if (!l || l.id !== id) throw new AppError('CHANGED');
    book(db, 'reversal', l.date, l.id);
    return l;
  };
  const doEmpty = (db, round) => {
    if (open(db).id !== round) throw new AppError('CHANGED');
    if (sum(db, round) <= 0) throw new AppError('EMPTY');
    open(db).end = Date.now();
    db.rounds.push({ id: round + 1, start: Date.now(), end: null, peak: 0 });
  };

  /* ---------- GitHub ---------- */
  /* Repository aus der Adresse ablesen: https://NAME.github.io/REPOSITORY/ gehört zu NAME/REPOSITORY. */
  function repoOf(cfg) {
    let full = String(cfg.repo || '').trim();
    if (!full && /\.github\.io$/i.test(location.hostname)) {
      const owner = location.hostname.split('.')[0];
      const first = location.pathname.split('/').filter(Boolean)[0];
      full = owner + '/' + (first && !/\.html?$/i.test(first) ? first : owner + '.github.io');
    }
    const m = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(full);
    return m ? [m[1], m[2]] : null;
  }

  const emptyDb = () => ({ version: 0, seq: 0, rounds: [{ id: 1, start: Date.now(), end: null, peak: 0 }], tx: [], reqs: [] });
  /* Die Datei ist öffentlich lesbar. Deshalb wird sie wie fremde Eingabe behandelt und geglättet. */
  function sane(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const num = (v) => (Number.isFinite(v) ? v : 0);
    const tx = (Array.isArray(src.tx) ? src.tx : []).filter((t) => t && (t.type === 'add' || t.type === 'reversal')).map((t) => ({
      id: num(t.id), round: num(t.round), type: t.type, at: num(t.at),
      date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : day(num(t.at)),
      ref: t.ref == null ? null : num(t.ref), word: cleanWord(t.word),
    }));
    const rounds = (Array.isArray(src.rounds) ? src.rounds : []).filter((r) => r && typeof r === 'object')
      .map((r) => ({ id: num(r.id), start: num(r.start), end: r.end == null ? null : num(r.end), peak: num(r.peak) }));
    if (!rounds.some((r) => !r.end)) rounds.push({ id: Math.max(0, ...rounds.map((r) => r.id)) + 1, start: Date.now(), end: null, peak: 0 });
    return {
      version: num(src.version), seq: Math.max(num(src.seq), ...tx.map((t) => t.id)), rounds, tx,
      reqs: (Array.isArray(src.reqs) ? src.reqs : []).filter((x) => typeof x === 'string').slice(-100),
    };
  }

  const utf8ToB64 = (text) => {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const b64ToUtf8 = (b64) => {
    const bin = atob(b64.replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  };

  function githubStore(cfg, [owner, name]) {
    const api = String(cfg.apiBase || 'https://api.github.com').replace(/\/+$/, '');
    const raw = String(cfg.rawBase || 'https://raw.githubusercontent.com').replace(/\/+$/, '');
    const repoUrl = `${api}/repos/${owner}/${name}`;
    const K_TOKEN = 'gt-token';
    const K_UNTIL = 'gt-until';
    let mem = { token: null, until: 0 };
    const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* dann nur im Speicher */ } };
    const session = () => {
      const token = lsGet(K_TOKEN) || mem.token;
      const until = Number(lsGet(K_UNTIL) || mem.until);
      return token && until > Date.now() ? { token, until } : null;
    };
    const saveSession = (token, until) => { mem = { token, until }; lsSet(K_TOKEN, token); lsSet(K_UNTIL, String(until)); };
    const clearSession = () => { mem = { token: null, until: 0 }; lsSet(K_TOKEN, null); lsSet(K_UNTIL, null); };

    async function call(url, { method = 'GET', token, body } = {}) {
      try {
        return await fetch(url, {
          method, cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch (e) { throw new AppError('OFFLINE'); }
    }
    /* Antwort von GitHub in einen verständlichen Fehler übersetzen. */
    async function fail(res) {
      let text = '';
      try { text = String((await res.json()).message || ''); } catch (e) { /* ohne Text */ }
      if (res.status === 401) { clearSession(); return new AppError('SESSION_EXPIRED'); }
      if (res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || /rate limit|abuse|secondary/i.test(text)))) return new AppError('GH_LIMIT');
      if (res.status === 403) return new AppError(/not accessible|permission/i.test(text) ? 'TOKEN_READONLY' : 'NOT_ALLOWED');
      if (res.status === 404) return new AppError('TOKEN_SCOPE');
      if (res.status === 409 || res.status === 422) return new AppError('CONFLICT');
      return new AppError('OFFLINE');
    }

    /* Lesen ohne Anmeldung: die Datei liegt öffentlich im Repository. Die Zahl am Ende umgeht den Browser-Zwischenspeicher. */
    async function readPublic() {
      const res = await call(`${raw}/${owner}/${name}/${DATA_BRANCH}/${DATA_PATH}?t=${Date.now()}`);
      if (res.status === 404) return { db: emptyDb(), sha: null };
      if (!res.ok) throw new AppError('OFFLINE');
      try { return { db: sane(await res.json()), sha: null }; } catch (e) { throw new AppError('OFFLINE'); }
    }
    /* Lesen mit Schlüssel: liefert zusätzlich die Kennung der Dateiversion, die zum Schreiben nötig ist. */
    async function readAuth(token) {
      const res = await call(`${repoUrl}/contents/${DATA_PATH}?ref=${DATA_BRANCH}`, { token });
      if (res.status === 404) {
        const repo = await call(repoUrl, { token });
        if (!repo.ok) throw await fail(repo);
        return { db: emptyDb(), sha: null };               // Datei oder Zweig gibt es noch nicht: der erste Eintrag legt sie an
      }
      if (!res.ok) throw await fail(res);
      try {
        const body = await res.json();
        if (body.encoding !== 'base64' || typeof body.content !== 'string') throw new Error('Format');
        return { db: sane(JSON.parse(b64ToUtf8(body.content))), sha: body.sha };
      } catch (e) { throw new AppError('OFFLINE'); }
    }
    /* Den Zweig "data" gibt es erst, wenn die Queen sich zum ersten Mal anmeldet. */
    async function ensureBranch(token) {
      const have = await call(`${repoUrl}/git/ref/heads/${DATA_BRANCH}`, { token });
      if (have.ok) return;
      if (have.status !== 404) throw await fail(have);
      const info = await call(repoUrl, { token });
      if (!info.ok) throw await fail(info);
      const base = await call(`${repoUrl}/git/ref/heads/${(await info.json()).default_branch || 'main'}`, { token });
      if (!base.ok) throw await fail(base);
      const made = await call(`${repoUrl}/git/refs`, { method: 'POST', token, body: { ref: `refs/heads/${DATA_BRANCH}`, sha: (await base.json()).object.sha } });
      if (!made.ok && made.status !== 422) throw await fail(made);   // 422: den Zweig gibt es schon
    }
    async function write(token, db, sha, message) {
      if (!sha) await ensureBranch(token);
      const body = { message, content: utf8ToB64(JSON.stringify(db)), branch: DATA_BRANCH };
      if (sha) body.sha = sha;
      const res = await call(`${repoUrl}/contents/${DATA_PATH}`, { method: 'PUT', token, body });
      if (!res.ok) throw await fail(res);
    }

    /* Mehrere Abfragen kurz hintereinander (Anzeige, Statistik, Protokoll) teilen sich einen Abruf. */
    const memo = { pub: null, auth: null };
    const cached = (key, load) => {
      const m = memo[key];
      if (m && Date.now() - m.at < 3000) return m.promise;
      const promise = load();
      memo[key] = { at: Date.now(), promise };
      promise.catch(() => { if (memo[key] && memo[key].promise === promise) memo[key] = null; });
      return promise;
    };
    const current = async () => {
      const s = session();
      return (await (s ? cached('auth', () => readAuth(s.token)) : cached('pub', readPublic))).db;
    };

    /* Ein Schreibvorgang: neuesten Stand holen, Regel anwenden, speichern. Bei gleichzeitiger Änderung noch einmal von vorn. */
    async function mutate(rule) {
      const s = session();
      if (!s) throw new AppError('SESSION_EXPIRED');
      for (let attempt = 0; ; attempt += 1) {
        const { db, sha } = await readAuth(s.token);
        const message = rule(db);
        if (message === null) return summary(db);          // wurde schon gebucht (Wiederholung nach verlorener Antwort)
        db.version += 1;
        try {
          await write(s.token, db, sha, message);
        } catch (e) {
          if (e.code === 'CONFLICT' && attempt < 2) continue;
          throw e;
        }
        memo.pub = null;
        memo.auth = { at: Date.now(), promise: Promise.resolve({ db, sha: null }) };
        return summary(db);
      }
    }

    return {
      demo: false,
      pollMs: Number(cfg.pollMs) || 30000,
      summary: async () => summary(await current()),
      stats: async () => statsOf(await current()),
      async log() {
        const s = session();
        if (!s) throw new AppError('SESSION_EXPIRED');
        return logOf((await cached('auth', () => readAuth(s.token))).db);
      },
      add: (id, word) => mutate((db) => {
        if (db.reqs.includes(id)) return null;
        doAdd(db, word);
        db.reqs = [...db.reqs, id].slice(-100);
        return `+1,00 € (Nr. ${db.seq})`;
      }),
      reverse: (id) => mutate((db) => `Storno (Nr. ${doReverse(db, id).id})`),
      empty: (round) => mutate((db) => { doEmpty(db, round); return `Sparschwein geleert (Runde ${round})`; }),
      async sessionUntil() { const s = session(); return s ? s.until : null; },
      async login(token) {
        token = String(token || '').trim();
        if (!token.startsWith(TOKEN_PREFIX)) throw new AppError('TOKEN_FORMAT');
        const res = await call(repoUrl, { token });
        if (res.status === 401) throw new AppError('LOGIN_FAILED');
        if (!res.ok) throw await fail(res);
        const info = await res.json();
        if (info.permissions && info.permissions.push === false) throw new AppError('TOKEN_READONLY');
        await ensureBranch(token);                         // schlägt hier schon fehl, wenn der Schlüssel nicht schreiben darf
        saveSession(token, Date.now() + SESSION_DAYS * DAY);
        memo.auth = null;
      },
      async logout() { clearSession(); memo.auth = null; },
      subscribe() { /* GitHub meldet nichts von allein, die Anzeige fragt regelmäßig nach. */ },
    };
  }

  /* ---------- Demo ---------- */
  function demoStore() {
    const KEY = 'gt-demo';
    const fresh = () => ({ version: 0, seq: 0, rounds: [{ id: 1, start: Date.now(), end: null, peak: 0 }], tx: [], until: null });
    let memory = fresh();
    const read = () => {
      try { return JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { return memory; }
    };
    const write = (db) => {
      db.version += 1;
      memory = db;
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* dann nur im Speicher */ }
    };
    const guard = (db) => { if (!db.until || Date.now() > db.until) throw new AppError('SESSION_EXPIRED'); };
    const change = (fn) => async (...args) => {
      const db = read(); guard(db); fn(db, ...args); write(db); return summary(db);
    };

    return {
      demo: true,
      summary: async () => summary(read()),
      stats: async () => statsOf(read()),
      async log() { const db = read(); guard(db); return logOf(db); },
      add: change((db, id, word) => doAdd(db, word)),
      reverse: change((db, id) => { doReverse(db, id); }),
      empty: change((db, round) => doEmpty(db, round)),
      /* Nur Demo: bis kurz vor die nächste Stufe springen. */
      jump: change((db) => {
        const total = sum(db, open(db).id);
        const next = MILESTONES.find((m) => m - 100 > total);
        for (let c = total; next && c < next - 100; c += 100) book(db, 'add', day(Date.now()));
      }),
      sessionUntil: async () => { const u = read().until; return u && u > Date.now() ? u : null; },
      async login() { const db = read(); db.until = Date.now() + DAY; write(db); },
      async logout() { const db = read(); db.until = null; write(db); },
      subscribe(onChange) { window.addEventListener('storage', (e) => { if (e.key === KEY) onChange(); }); },
    };
  }

  window.GTData = {
    AppError,
    create(cfg = {}) {
      const repo = cfg.demo ? null : repoOf(cfg);   // cfg.demo erzwingt den Demo-Modus (für die einzelne Demo-Datei)
      return repo ? githubStore(cfg, repo) : demoStore();
    },
  };
})();
