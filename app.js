{
/* ============ Python Learning Hub — app logic ============ */
const DATA = (window.HUB_DATA || []).slice().sort((a, b) => a.n - b.n);
const EXTRA = window.HUB_EXTRA || { problems: [], flags: [] };
const AUTO = window.HUB_AUTO || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const autoOut = (code, stdin) => AUTO[hash(code + '\u0000' + (stdin || ''))];

/* ---------- mini markdown (content is authored, but still escaped) ---------- */
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, (m, c) => '<code>' + c + '</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/==([^=]+)==/g, '<mark style="background:var(--pink);color:inherit;border-radius:4px;padding:0 3px">$1</mark>');
}
function md(s) {
  if (!s) return '';
  const lines = String(s).split('\n'); let html = '', list = null, para = [];
  const flushP = () => { if (para.length) { html += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
  const flushL = () => { if (list) { html += '<' + list.t + '>' + list.items.map(i => '<li>' + inline(i) + '</li>').join('') + '</' + list.t + '>'; list = null; } };
  let fence = null;
  for (const raw of lines) {
    if (fence) { if (raw.trim().startsWith('```')) { html += '<div class="cb"><pre>' + hl(fence.join('\n')) + '</pre></div>'; fence = null; } else fence.push(raw); continue; }
    if (raw.trim().startsWith('```')) { flushP(); flushL(); fence = []; continue; }
    const l = raw.trim();
    let m;
    if (!l) { flushP(); flushL(); continue; }
    if ((m = l.match(/^[-*] (.*)/))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^\d+[.)] (.*)/))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^### (.*)/))) { flushP(); flushL(); html += '<h3>' + inline(m[1]) + '</h3>'; continue; }
    flushL(); para.push(l);
  }
  if (fence) html += '<div class="cb"><pre>' + hl(fence.join('\n')) + '</pre></div>';
  flushP(); flushL(); return html;
}

/* ---------- Python syntax highlighter for static blocks ---------- */
const KW = 'False|None|True|and|as|assert|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield';
const BI = 'print|input|len|range|int|float|str|bool|list|tuple|dict|set|type|sum|min|max|sorted|enumerate|zip|open|abs|round|map|id|isinstance|super|divmod|frozenset|object|iter|next|any|all|repr|chr|ord|pow|self|cls';
const TOK = new RegExp('(#[^\\n]*)|((?:[rRbBfF]{1,2})?(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'))|\\b(\\d+\\.?\\d*(?:e[+-]?\\d+)?j?)\\b|\\b(' + KW + ')\\b|\\b(' + BI + ')\\b', 'g');
function hl(code) {
  let out = '', last = 0; code = String(code);
  code.replace(TOK, (m, c, s, n, k, b, i) => {
    out += esc(code.slice(last, i));
    const cls = c ? 'c' : s ? 's' : n ? 'n' : k ? 'k' : 'b';
    out += '<span class="' + cls + '">' + esc(m) + '</span>'; last = i + m.length; return m;
  });
  return out + esc(code.slice(last));
}

/* ---------- indexes ---------- */
const MODS = DATA, TOPICS = [], QS = [], CARDS = [], PROBS = [];
const TMAP = {}, MMAP = {}, PMAP = {}, QMAP = {}, CMAP = {};
for (const m of MODS) {
  MMAP[m.id] = m;
  m.topics.forEach((t, i) => { t.mod = m; t.idx = i; t.key = m.id + '-' + t.id; TOPICS.push(t); TMAP[t.key] = t; });
  (m.questions || []).forEach(q => { q.mod = m; q.tkey = m.id + '-' + q.t; q.id = m.id + '-q' + hash(q.type + (q.q || '') + (q.code || '')); QS.push(q); QMAP[q.id] = q; });
  (m.cards || []).forEach(c => { c.mod = m; c.tkey = m.id + '-' + c.t; c.id = m.id + '-c' + hash(c.f + (c.c || '')); CARDS.push(c); CMAP[c.id] = c; });
  (m.problems || []).forEach(p => { p.mod = m; p.tkey = m.id + '-' + p.t; p.origin = p.origin || 'practice'; PROBS.push(p); PMAP[p.id] = p; });
}
for (const p of EXTRA.problems || []) { const m = MMAP[p.m]; if (!m) continue; p.mod = m; p.tkey = m.id + '-' + p.t; p.origin = 'new'; PROBS.push(p); PMAP[p.id] = p; }
for (const p of PROBS) for (const t of p.tests || []) if (t.out === undefined) { const a = AUTO['p:' + p.id + ':' + (t.n || '')]; if (a !== undefined) t.out = a; }

/* ---------- state + persistence ---------- */
const KEY = 'pyhub.state.v1';
const blank = () => ({ v: 1, upd: 0, topics: {}, visits: {}, q: {}, cards: {}, probs: {}, exams: [], days: [], last: null, theme: null });
let S = blank();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { }
let dbDoc = null, saveTimer = null, writing = false, dirtyAgain = false;
function touchDay() { const d = today(); if (!S.days.includes(d)) { S.days.push(d); if (S.days.length > 400) S.days = S.days.slice(-400); } }
function save() {
  S.upd = Date.now(); touchDay();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  clearTimeout(saveTimer); saveTimer = setTimeout(pushRemote, 1500);
}
async function pushRemote() {
  if (!dbDoc) return;
  if (writing) { dirtyAgain = true; return; }
  writing = true;
  try {
    const body = JSON.parse(JSON.stringify(S));
    for (const k in body.probs) if (body.probs[k].code && body.probs[k].code.length > 3000) body.probs[k].code = body.probs[k].code.slice(0, 3000);
    if (body.exams.length > 25) body.exams = body.exams.slice(-25);
    await dbDoc.set(body); setSync('Progress synced to your account');
  } catch (e) { setSync('Saved in this browser (account sync paused)'); }
  writing = false; if (dirtyAgain) { dirtyAgain = false; pushRemote(); }
}
function setSync(t) { const el = $('#syncst'); if (el) el.textContent = t; }
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const ref = db.doc('data/users/' + id + '/hubstate');
    const snap = await ref.get();
    dbDoc = ref;
    if (snap.exists) {
      const remote = snap.data();
      if (remote && (remote.upd || 0) > (S.upd || 0)) { S = Object.assign(blank(), JSON.parse(JSON.stringify(remote))); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } applyTheme(); render(); }
      else if ((S.upd || 0) > (remote?.upd || 0)) pushRemote();
    } else if (S.upd) pushRemote();
    setSync('Progress synced to your account');
  } catch (e) { setSync('Saved in this browser'); }
})();

/* ---------- theme ---------- */
function applyTheme() {
  const r = document.documentElement;
  if (S.theme) r.dataset.theme = S.theme; else delete r.dataset.theme;
  const dark = S.theme ? S.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const b = $('#themeBtn'); if (b) b.textContent = dark ? 'Light mode' : 'Dark mode';
}
applyTheme();

/* ---------- progress maths ---------- */
function topicQStats(tkey) { let a = 0, c = 0; for (const q of QS) if (q.tkey === tkey) { const r = S.q[q.id]; if (r) { a += r.a; c += r.c; } } return { a, c }; }
function topicScore(tkey) {
  // weakness score: 0 good … higher worse
  let wrong = 0, tot = 0;
  for (const q of QS) if (q.tkey === tkey && S.q[q.id]) { tot += S.q[q.id].a; wrong += S.q[q.id].a - S.q[q.id].c; }
  for (const e of S.exams) for (const it of e.items || []) if (it.tkey === tkey) { tot++; if (!it.ok) wrong++; }
  for (const p of PROBS) if (p.tkey === tkey && S.probs[p.id]) { const r = S.probs[p.id]; if (!r.solved && r.att > 1) { wrong++; tot++; } if (r.sol && !r.solved) { wrong++; tot++; } }
  for (const c of CARDS) if (c.tkey === tkey && S.cards[c.id]) { tot++; if (S.cards[c.id].lapses > 1) wrong++; }
  return { wrong, tot, rate: tot ? wrong / tot : 0 };
}
function lastPractice(tkey) {
  let t = S.visits[tkey] || 0;
  for (const q of QS) if (q.tkey === tkey && S.q[q.id]) t = Math.max(t, S.q[q.id].ts || 0);
  for (const p of PROBS) if (p.tkey === tkey && S.probs[p.id]) t = Math.max(t, S.probs[p.id].ts || 0);
  return t;
}
function overall() {
  const done = TOPICS.filter(t => S.topics[t.key]).length;
  let a = 0, c = 0; for (const k in S.q) { a += S.q[k].a; c += S.q[k].c; }
  for (const e of S.exams) for (const it of e.items || []) if (it.auto) { a++; if (it.ok) c++; }
  const solved = Object.values(S.probs).filter(p => p.solved).length;
  const days = new Set(S.days); let streak = 0; let d = dayNum(today());
  const ds = n => { const dt = new Date(n * 864e5); return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0'); };
  if (!days.has(ds(d))) d--;
  while (days.has(ds(d))) { streak++; d--; }
  return { done, total: TOPICS.length, acc: pct(c, a), answered: a, solved, streak };
}
function dueCards(modId) { const now = dayNum(today()); return CARDS.filter(c => (!modId || c.mod.id === modId) && S.cards[c.id] && S.cards[c.id].due <= now); }
function weakTopics() {
  return TOPICS.map(t => ({ t, ...topicScore(t.key) })).filter(x => x.tot >= 2 && x.rate >= 0.34).sort((a, b) => b.rate - a.rate || b.wrong - a.wrong);
}
function staleTopics() {
  const now = Date.now();
  return TOPICS.filter(t => S.topics[t.key] && now - lastPractice(t.key) > 7 * 864e5).slice(0, 8);
}
function modProgress(m) { const n = m.topics.filter(t => S.topics[t.key]).length; return { n, of: m.topics.length, p: pct(n, m.topics.length) }; }

/* ---------- Python runner (Pyodide in a Web Worker, sandboxed, killable) ---------- */
const PYV = 'v0.27.2';
const HARNESS = String.raw`
import sys, io, traceback, os, tempfile
def __hub_run(code, stdin_lines, pre, post, echo, fresh):
    out = io.StringIO(); post_out = io.StringIO()
    lines = list(stdin_lines)
    cur = [out]
    def _input(prompt=''):
        cur[0].write(str(prompt))
        if not lines:
            raise EOFError('EOF when reading a line (the program asked for more input than you provided)')
        v = lines.pop(0)
        if echo: cur[0].write(v + '\n')
        return v
    if fresh:
        os.chdir(tempfile.mkdtemp())
    else:
        os.makedirs('/home/pyodide/work', exist_ok=True); os.chdir('/home/pyodide/work')
    g = {'__name__': '__main__', 'input': _input}
    old = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    err = None; etype = None; where = 'code'
    try:
        if pre:
            where = 'setup'; exec(compile(pre, '<test setup>', 'exec'), g)
        where = 'code'; exec(compile(code, '<your code>', 'exec'), g)
        if post:
            where = 'test'; cur[0] = post_out; sys.stdout = sys.stderr = post_out
            exec(compile(post, '<test>', 'exec'), g)
    except SystemExit:
        pass
    except BaseException as e:
        etype = type(e).__name__
        tb = traceback.extract_tb(e.__traceback__)
        frames = [f for f in tb if f.filename in ('<your code>', '<test>', '<test setup>')]
        lines_ = []
        for f in frames:
            lines_.append('  File "%s", line %d%s' % (f.filename, f.lineno, (', in ' + f.name) if f.name != '<module>' else ''))
        msg = ''.join(traceback.format_exception_only(type(e), e)).strip()
        err = ('Traceback (most recent call last):\n' + '\n'.join(lines_) + '\n' + msg) if lines_ else msg
    finally:
        sys.stdout, sys.stderr = old
    return {'out': out.getvalue(), 'post': post_out.getvalue(), 'err': err, 'etype': etype, 'where': where}
`;
const WORKER_SRC = `
let py = null;
const HARNESS = ${JSON.stringify(HARNESS)};
async function boot(){
  importScripts('https://cdn.jsdelivr.net/pyodide/${PYV}/full/pyodide.js');
  py = await loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/${PYV}/full/' });
  py.runPython(HARNESS);
}
const ready = boot().then(()=>postMessage({ready:true}), e=>postMessage({fail:String(e && e.message || e)}));
onmessage = async (ev) => {
  await ready;
  const { id, jobs } = ev.data; const res = [];
  for (const j of jobs) {
    try {
      const f = py.globals.get('__hub_run');
      const r = f(j.code, py.toPy(j.stdin || []), j.pre || '', j.post || '', !!j.echo, !!j.fresh);
      res.push(r.toJs({ dict_converter: Object.fromEntries })); r.destroy(); f.destroy();
    } catch (e) { res.push({ out: '', post: '', err: String(e && e.message || e), etype: 'InternalError' }); }
  }
  postMessage({ id, res });
};`;
const PY = { w: null, ready: false, failed: false, waiters: [], pending: null, seq: 0 };
function pyStatus(state, text) { const el = $('#pyst'); if (!el) return; el.className = 'pyst ' + (state || ''); el.lastElementChild.textContent = text; }
function startWorker() {
  PY.ready = false; PY.failed = false; pyStatus('', 'Loading Python…');
  try { PY.w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }))); }
  catch (e) { PY.failed = true; pyStatus('bad', 'Python could not start here'); return; }
  PY.w.onmessage = ev => {
    const d = ev.data;
    if (d.ready) { PY.ready = true; pyStatus('ok', 'Python 3 ready (runs in your browser)'); PY.waiters.splice(0).forEach(f => f(true)); return; }
    if (d.fail) { PY.failed = true; pyStatus('bad', 'Python failed to load'); PY.waiters.splice(0).forEach(f => f(false)); return; }
    if (PY.pending && d.id === PY.pending.id) { clearTimeout(PY.pending.timer); const p = PY.pending; PY.pending = null; p.resolve(d.res); }
  };
  PY.w.onerror = () => { if (!PY.ready) { PY.failed = true; pyStatus('bad', 'Python failed to load'); PY.waiters.splice(0).forEach(f => f(false)); } };
}
function pyReady() { if (!PY.w) startWorker(); if (PY.ready) return Promise.resolve(true); if (PY.failed) return Promise.resolve(false); return new Promise(r => PY.waiters.push(r)); }
let runQueue = Promise.resolve();
function runPy(jobs, timeoutMs = 6000) {
  const job = async () => {
    const ok = await pyReady();
    if (!ok) return jobs.map(() => ({ out: '', post: '', err: 'Python could not be loaded. Check your internet connection and reload the page.', etype: 'LoadError' }));
    return new Promise(resolve => {
      const id = ++PY.seq;
      const timer = setTimeout(() => {
        PY.pending = null; try { PY.w.terminate(); } catch (e) { }
        PY.w = null; startWorker();
        resolve(jobs.map(() => ({ out: '', post: '', err: 'Stopped after ' + (timeoutMs / 1000) + ' seconds. Your program is probably stuck in an infinite loop (see Module 6: check that the loop condition can become False, or that a break is reached).', etype: 'Timeout' })));
      }, timeoutMs * Math.max(1, jobs.length / 2));
      PY.pending = { id, resolve, timer };
      PY.w.postMessage({ id, jobs });
    });
  };
  const p = runQueue.then(job, job); runQueue = p.catch(() => { }); return p;
}
const norm = s => String(s ?? '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
function judge(t, r) {
  if (r.etype === 'Timeout' || r.etype === 'LoadError') return { pass: false, why: r.err };
  if (t.raises) { const ok = r.etype === t.raises; return { pass: ok, why: ok ? '' : (r.etype ? 'Raised ' + r.etype + ' but the test expected ' + t.raises : 'Expected the code to raise ' + t.raises + ', but no error happened.') }; }
  if (r.err) return { pass: false, why: r.where === 'test' && r.etype === 'AssertionError' ? 'A check in this test failed: ' + r.err.split('\n').pop() : (r.where === 'test' && r.etype === 'NameError' ? 'The test could not find something it needs (did you use the required name?): ' + r.err.split('\n').pop() : 'Your program raised an error: ' + r.err.split('\n').pop()) };
  if (t.out === undefined) return { pass: true, why: '' };
  const got = norm(t.post ? r.post : r.out), exp = norm(t.out);
  const mode = t.mode || (t.in && t.in.length ? 'lines' : 'exact');
  if (mode === 'exact') { if (got === exp) return { pass: true }; return { pass: false, why: diffWhy(exp, got) }; }
  if (mode === 'lines') {
    let pos = 0; for (const line of exp.split('\n')) { const s = line.trim(); if (!s) continue; const i = got.indexOf(s, pos); if (i < 0) return { pass: false, why: 'Expected to find the line "' + s + '" (in this order) in your output, but it is missing or out of order.' }; pos = i + s.length; }
    return { pass: true };
  }
  if (mode === 'any') return { pass: true };
  return { pass: got.includes(exp), why: 'Expected output to contain: ' + exp };
}
function diffWhy(exp, got) {
  const e = exp.split('\n'), g = got.split('\n');
  for (let i = 0; i < Math.max(e.length, g.length); i++) {
    if (e[i] !== g[i]) {
      if (g[i] === undefined) return 'Your output stops early: line ' + (i + 1) + ' should be "' + e[i] + '".';
      if (e[i] === undefined) return 'Your output has extra line ' + (i + 1) + ': "' + g[i] + '".';
      if (e[i].replace(/\s/g, '') === g[i].replace(/\s/g, '')) return 'Line ' + (i + 1) + ' differs only in spacing. Expected "' + e[i] + '", got "' + g[i] + '". Remember print() puts one space between arguments.';
      return 'Line ' + (i + 1) + ' differs. Expected "' + e[i] + '", got "' + g[i] + '".';
    }
  }
  return 'Output differs.';
}

/* ---------- registries for code blocks / tracers ---------- */
let CB = [], TR = [];
function codeBlock(code, o = {}) {
  const i = CB.push({ code, stdin: o.stdin || '' }) - 1;
  let out = o.out !== undefined ? o.out : autoOut(code, o.stdin);
  const outHtml = (o.showOut !== false && out !== undefined) ? '<div class="cb-out"><span class="h">' + (o.outLabel || 'Output') + '</span>' + esc(out) + '</div>' : '';
  const stdinHtml = o.stdin !== undefined && o.stdin !== '' ? '<div class="cb-in"><span>Keyboard input<br><span style="opacity:.7">(one line per input())</span></span><textarea data-cbin="' + i + '" aria-label="Keyboard input">' + esc(o.stdin) + '</textarea></div>' : '';
  return '<div class="cb"><div class="cb-bar"><span class="t">' + esc(o.title || 'Python') + '</span>' +
    (o.run === false ? '' : '<button data-act="cbrun" data-cb="' + i + '">Run</button>') +
    '<button data-act="cbedit" data-cb="' + i + '">Try in editor</button><button data-act="cbcopy" data-cb="' + i + '">Copy</button></div><pre>' + hl(code) + '</pre>' + stdinHtml + outHtml + '<div class="cb-res" id="cbr' + i + '"></div></div>';
}

/* ---------- block renderer for topic pages ---------- */
const LABELS = { lec: 'From the lecture', ext: 'Extra explanation (not on the slides)', flag: 'Unclear or inaccurate in the slides', warn: 'Common mistake', def: 'Definition to remember', tip: 'Tip' };
function blocks(list) {
  return (list || []).map(b => {
    if (typeof b === 'string') return '<div class="blk prose">' + md(b) + '</div>';
    switch (b.t) {
      case 'h': return '<h3 class="blk" style="margin-top:28px">' + inline(b.x) + '</h3>';
      case 'p': return '<div class="blk prose">' + md(b.x) + '</div>';
      case 'lec': case 'ext': case 'flag': case 'warn': case 'def': case 'tip':
        return '<div class="blk box ' + (b.t === 'tip' ? 'ext' : b.t) + '"><div class="lab">' + (b.src ? esc(LABELS[b.t] + ' · ' + b.src) : LABELS[b.t]) + '</div>' + md(b.x) + (b.code ? codeBlock(b.code, { stdin: b.stdin, out: b.out, run: b.run }) : '') + '</div>';
      case 'code': return '<div class="blk">' + (b.cap ? '<div class="small muted" style="font-weight:700">' + inline(b.cap) + '</div>' : '') + codeBlock(b.c, { stdin: b.stdin, out: b.out, run: b.run, title: b.src ? 'Python · ' + b.src : 'Python' }) + (b.note ? '<div class="prose small">' + md(b.note) + '</div>' : '') + '</div>';
      case 'table': return '<div class="blk">' + (b.cap ? '<div class="small" style="font-weight:800;margin-bottom:4px">' + inline(b.cap) + '</div>' : '') + '<div class="scroll card flat" style="padding:4px 8px"><table class="stack"><thead><tr>' + b.head.map(h => '<th>' + inline(h) + '</th>').join('') + '</tr></thead><tbody>' + b.rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>';
      case 'cmp': return '<div class="blk">' + (b.cap ? '<h3>' + inline(b.cap) + '</h3>' : '') + '<div class="cmp">' + b.cols.map(c => '<div class="card flat"><h3>' + inline(c.h) + '</h3><div class="prose">' + md(c.x) + '</div>' + (c.code ? codeBlock(c.code, {}) : '') + '</div>').join('') + '</div></div>';
      case 'flow': return '<div class="blk card flat">' + (b.cap ? '<div class="small" style="font-weight:800">' + inline(b.cap) + '</div>' : '') + '<div class="flow">' + b.n.map((n, i) => {
        const [k, x, yes, no] = n; let h = '';
        if (i) h += '<div class="fa"></div>';
        if (k === 'd') { h += '<div class="fn d">' + inline(x) + '</div>'; if (yes || no) h += '<div class="fbr">' + (yes ? '<div><b>Yes / True:</b> ' + inline(yes) + '</div>' : '') + (no ? '<div><b>No / False:</b> ' + inline(no) + '</div>' : '') + '</div>'; }
        else if (k === 'io') h += '<div class="fn io"><span>' + inline(x) + '</span></div>';
        else h += '<div class="fn ' + (k === 't' ? 't' : '') + '">' + inline(x) + '</div>';
        return h;
      }).join('') + '</div></div>';
      case 'trace': {
        const i = TR.push({ b, step: 0 }) - 1;
        return '<div class="blk card flat"><div class="row" style="justify-content:space-between"><h3 style="margin:0">' + inline(b.cap || 'Step-by-step trace') + '</h3><div class="row"><button class="btn sm" data-act="trprev" data-tr="' + i + '">Back</button><button class="btn sm pri" data-act="trnext" data-tr="' + i + '">Next step</button></div></div><div id="tr' + i + '" style="margin-top:10px">' + traceView(i) + '</div></div>';
      }
      case 'svg': return '<div class="blk card flat" style="text-align:center">' + b.svg + (b.cap ? '<div class="small muted">' + inline(b.cap) + '</div>' : '') + '</div>';
      default: return '';
    }
  }).join('');
}
function traceView(i) {
  const { b, step } = TR[i]; const s = b.steps[step] || {};
  const lines = b.code.split('\n');
  const code = lines.map((l, n) => '<span class="tl' + (s.l === n + 1 ? ' on' : '') + '">' + (hl(l) || ' ') + '</span>').join('');
  const outSoFar = b.steps.slice(0, step + 1).map(x => x.o).filter(x => x !== undefined && x !== '').join('\n');
  return '<div class="trace"><div class="cb" style="margin:0"><pre>' + code + '</pre></div><div class="panel"><div class="small muted">Step ' + (step + 1) + ' of ' + b.steps.length + (s.l ? ' · line ' + s.l : '') + '</div><div class="prose">' + md(s.x || '') + '</div>' +
    (s.v ? '<div class="small" style="font-weight:800;margin-top:6px">Variables</div><pre class="mono">' + esc(s.v) + '</pre>' : '') +
    '<div class="small" style="font-weight:800;margin-top:6px">Output so far</div><pre class="mono">' + esc(outSoFar || '(nothing yet)') + '</pre></div></div>';
}

/* ---------- navigation ---------- */
const NAV = [['dashboard', 'Dashboard', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'], ['modules', 'Course modules', 'M4 5h7v14H4zM13 5h7v14h-7z'], ['review', 'Quick review', 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5'], ['practice', 'Theory practice', 'M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V15M12 18h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'], ['code', 'Coding practice', 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16'], ['flashcards', 'Flashcards', 'M4 7h12v12H4zM8 3h12v12'], ['exam', 'Mock exams', 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'], ['weak', 'Weak topics', 'M12 3l9 16H3zM12 10v4M12 17h.01'], ['about', 'Course map & sources', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8h.01M11 12h1v5h1']];
function navHtml(cur) {
  const due = dueCards().length, weak = weakTopics().length;
  return NAV.map(([id, label, d]) => '<a href="#' + id + '" class="' + (cur === id ? 'on' : '') + '"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>' + label + (id === 'flashcards' && due ? '<span class="badge">' + due + '</span>' : '') + (id === 'weak' && weak ? '<span class="badge">' + weak + '</span>' : '') + '</a>').join('');
}

/* ---------- views ---------- */
const MODCOL = ['#7650d8', '#d0508f', '#4f7be0', '#2f9c8f', '#b66bdc', '#e07a5f', '#5a63d8', '#c45ab3', '#3f9a6b', '#9a62e0', '#d06a8a'];
function ringSvg(p) {
  const r = 80, c = 2 * Math.PI * r;
  return '<svg class="ring" viewBox="0 0 200 200" role="img" aria-label="Course completion ' + p + ' percent"><circle cx="100" cy="100" r="' + r + '" fill="none" stroke="var(--acc2)" stroke-width="20"/><circle cx="100" cy="100" r="' + r + '" fill="none" stroke="var(--acc)" stroke-width="20" stroke-linecap="round" stroke-dasharray="' + (c * p / 100) + ' ' + c + '" transform="rotate(-90 100 100)"/><circle cx="100" cy="100" r="54" fill="var(--pink)" opacity=".55"/><text x="100" y="98" text-anchor="middle" font-size="38" font-weight="800" fill="var(--ink)" font-family="Fredoka, Nunito">' + p + '%</text><text x="100" y="124" text-anchor="middle" font-size="13" fill="var(--ink2)" font-family="Nunito">course complete</text></svg>';
}
function nextTopic() {
  if (S.last && TMAP[S.last] && !S.topics[S.last]) return TMAP[S.last];
  return TOPICS.find(t => !S.topics[t.key]) || null;
}
function vDashboard() {
  const o = overall(), p = pct(o.done, o.total), nt = nextTopic(), weak = weakTopics().slice(0, 5), due = dueCards(), stale = staleTopics();
  const qTotal = QS.length, solvedOrig = PROBS.filter(x => x.origin === 'practice' && S.probs[x.id]?.solved).length;
  return '<div class="hero"><div><div class="tag pink" style="margin-bottom:10px">BE101a Programming · Python</div><h1>' + (o.done ? 'Welcome back. Keep the streak going.' : 'Your personal Python course, from zero to exam-ready.') + '</h1><p class="muted" style="max-width:52ch">Study each topic, test yourself straight away, then write real Python in the browser. Everything you do is tracked here so the hub can point you at what needs work.</p><div class="row" style="margin-top:14px">' +
    (nt ? '<a class="btn pri" href="#t-' + nt.key + '">' + (S.topics[nt.key] || S.visits[nt.key] ? 'Continue: ' : 'Start: ') + esc(nt.title) + '</a>' : '<a class="btn pri" href="#exam">All topics done. Take a mock exam</a>') +
    '<a class="btn" href="#flashcards">Review flashcards' + (due.length ? ' (' + due.length + ' due)' : '') + '</a></div><div class="binder">' + MODS.map(m => { const mp = modProgress(m); return '<a href="#' + m.id + '" style="--mc:' + MODCOL[(m.n - 1) % MODCOL.length] + '" title="Module ' + m.n + ': ' + esc(m.title) + ' (' + mp.p + '% done)" aria-label="Module ' + m.n + ': ' + esc(m.title) + ', ' + mp.p + ' percent done"><i style="height:' + Math.max(4, mp.p) + '%"></i><span>' + m.n + '</span></a>'; }).join('') + '</div><div class="binder-l">Your 11 modules. Each tab fills up as you complete its topics.</div></div><div>' + ringSvg(p) + '</div></div>' +
    '<div class="grid g4" style="margin-top:18px">' +
    stat(o.done + ' / ' + o.total, 'topics completed · ' + (o.total - o.done) + ' remaining') +
    stat(o.solved, 'coding exercises solved (' + solvedOrig + ' from your practice sheets)') +
    stat(o.answered ? o.acc + '%' : '–', 'quiz accuracy over ' + o.answered + ' answers') +
    stat(o.streak + (o.streak === 1 ? ' day' : ' days'), 'current learning streak') + '</div>' +
    '<div class="grid g2" style="margin-top:18px"><div class="card"><h2>Continue learning</h2>' + (nt ? '<a class="li" href="#t-' + nt.key + '"><span class="dot ' + (S.visits[nt.key] ? 'part' : '') + '"></span><span><b>' + esc(nt.title) + '</b><br><span class="small muted">Module ' + nt.mod.n + ' · ' + esc(nt.mod.title) + '</span></span></a>' : '<p class="muted">You have completed every topic.</p>') +
    '<div class="row" style="margin-top:12px"><a class="btn sm" href="#practice">Theory practice (' + qTotal + ' questions)</a><a class="btn sm" href="#code">Coding practice (' + PROBS.length + ' problems)</a></div></div>' +
    '<div class="card"><h2>Topics that need revision</h2>' + (weak.length || stale.length ? '<ul class="list">' + weak.map(w => '<li><a class="li" href="#t-' + w.t.key + '"><span class="tag bad">' + Math.round(w.rate * 100) + '% missed</span><span>' + esc(w.t.title) + '</span></a></li>').join('') + stale.slice(0, Math.max(0, 5 - weak.length)).map(t => '<li><a class="li" href="#t-' + t.key + '"><span class="tag warn">not practised in 7+ days</span><span>' + esc(t.title) + '</span></a></li>').join('') + '</ul><a class="btn sm" style="margin-top:10px" href="#weak">Open my revision plan</a>' : '<p class="muted">Nothing flagged yet. Answer some questions and the hub will spot your weak areas automatically.</p>') + '</div></div>' +
    '<h2 style="margin-top:28px">Course modules</h2><div class="grid g3">' + MODS.map(modCard).join('') + '</div>';
}
const stat = (b, s) => '<div class="card stat"><b>' + esc(b) + '</b><span>' + esc(s) + '</span></div>';
function modCard(m, i) {
  const mp = modProgress(m);
  return '<a class="card modcard" style="--mc:' + MODCOL[(m.n - 1) % MODCOL.length] + '" href="#' + m.id + '"><span class="modnum">Module ' + m.n + '</span><h3 style="margin:0">' + esc(m.title) + '</h3><span class="small muted">' + esc(m.short || '') + '</span><div class="bar"><i style="width:' + mp.p + '%"></i></div><span class="small muted">' + mp.n + ' of ' + mp.of + ' topics · ' + m.questions.length + ' questions · ' + PROBS.filter(p => p.mod === m).length + ' coding problems</span></a>';
}
function vModules() {
  return '<h1>Course modules</h1><p class="muted">The course follows your lecture order. Each module lists its source files, so you always know what is from your professor and what is added.</p>' +
    MODS.map(m => { const mp = modProgress(m); return '<div class="card" style="margin:14px 0;border-top:6px solid ' + MODCOL[(m.n - 1) % MODCOL.length] + '"><div class="row" style="justify-content:space-between"><div><span class="modnum" style="color:' + MODCOL[(m.n - 1) % MODCOL.length] + ';font-weight:800;font-size:13px">Module ' + m.n + '</span><h2 style="margin:0"><a href="#' + m.id + '" style="color:inherit;text-decoration:none">' + esc(m.title) + '</a></h2><div class="small muted">Sources: ' + esc(m.src) + '</div></div><span class="tag">' + mp.n + '/' + mp.of + ' done</span></div><ul class="list" style="margin-top:12px">' + m.topics.map(t => '<li><a class="li" href="#t-' + t.key + '"><span class="dot ' + (S.topics[t.key] ? 'done' : S.visits[t.key] ? 'part' : '') + '"></span><span>' + esc(t.title) + '</span></a></li>').join('') + '</ul></div>'; }).join('');
}
function vModule(m) {
  const mp = modProgress(m);
  return '<div class="crumbs"><a href="#modules">Modules</a> / Module ' + m.n + '</div><h1>' + esc(m.title) + '</h1><p class="muted">Sources: ' + esc(m.src) + '</p><div class="bar" style="max-width:420px"><i style="width:' + mp.p + '%"></i></div>' +
    '<div class="grid g2" style="margin-top:18px"><div class="card"><h2>What you will learn</h2><div class="prose">' + md(m.goals) + '</div></div><div class="card"><h2>How it connects</h2><div class="prose">' + md(m.links) + '</div></div></div>' +
    (m.flags && m.flags.length ? '<div class="box flag blk"><div class="lab">Flagged in this module’s materials</div><ul>' + m.flags.map(f => '<li>' + inline(f) + '</li>').join('') + '</ul></div>' : '') +
    '<h2 style="margin-top:24px">Topics</h2><ul class="list">' + m.topics.map((t, i) => '<li><a class="li" href="#t-' + t.key + '"><span class="dot ' + (S.topics[t.key] ? 'done' : S.visits[t.key] ? 'part' : '') + '"></span><span><b>' + (i + 1) + '. ' + esc(t.title) + '</b><br><span class="small muted">' + esc(t.sum || '') + '</span></span></a></li>').join('') + '</ul>' +
    '<div class="row" style="margin-top:18px"><a class="btn" href="#practice" data-act="setpractice" data-m="' + m.id + '">Practise this module</a><a class="btn" href="#code" data-act="setcode" data-m="' + m.id + '">Coding problems</a><a class="btn" href="#flashcards" data-act="setdeck" data-m="' + m.id + '">Flashcards</a></div>';
}
let topicTab = 'learn';
function vTopic(t) {
  if (S.last !== t.key || !S.visits[t.key]) { S.last = t.key; S.visits[t.key] = Date.now(); save(); }
  const m = t.mod, i = TOPICS.indexOf(t), prev = TOPICS[i - 1], next = TOPICS[i + 1];
  const tq = QS.filter(q => q.tkey === t.key), tp = PROBS.filter(p => p.tkey === t.key), st = topicQStats(t.key);
  const tabs = [['learn', 'Learn the concept'], ['visual', 'Visual explanations'], ['examples', 'Examples'], ['takeaways', 'Key takeaways'], ['quiz', 'Practice (' + tq.length + ')'], ['coding', 'Code (' + tp.length + ')']];
  let body = '';
  if (topicTab === 'learn') body = blocks(t.learn);
  else if (topicTab === 'visual') body = t.visual && t.visual.length ? blocks(t.visual) : '<p class="muted">This topic has no separate diagram; the code tracers are on the Learn tab.</p>';
  else if (topicTab === 'examples') body = (t.examples || []).map(e => '<div class="ex"><div class="row" style="justify-content:space-between"><h3 style="margin:0">' + inline(e.h) + '</h3><span class="lvl lvl' + e.lv + '">' + ['', 'Simple', 'Intermediate', 'Challenging'][e.lv] + '</span></div>' + codeBlock(e.c, { stdin: e.stdin, out: e.out }) + '<div class="prose">' + md(e.why) + '</div></div>').join('');
  else if (topicTab === 'takeaways') body = takeaways(t.key_);
  else if (topicTab === 'quiz') body = tq.length ? '<p class="muted">Answers stay hidden until you submit. Wrong answers are saved so you can retry them later.</p>' + quizList(tq, 'topic') : '<p class="muted">No questions for this topic yet.</p>';
  else if (topicTab === 'coding') body = tp.length ? probList(tp) : '<p class="muted">No coding problems are attached to this topic. Try the module’s other topics.</p>';
  return '<div class="crumbs"><a href="#modules">Modules</a> / <a href="#' + m.id + '">Module ' + m.n + ': ' + esc(m.title) + '</a></div><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h1>' + esc(t.title) + '</h1><div class="row small"><span class="tag">' + esc(t.src || m.src) + '</span>' + (st.a ? '<span class="tag ' + (st.c / st.a >= .7 ? 'ok' : 'warn') + '">Quiz accuracy ' + pct(st.c, st.a) + '%</span>' : '') + '</div></div>' +
    '<button class="btn ' + (S.topics[t.key] ? '' : 'pri') + '" data-act="toggledone" data-t="' + t.key + '">' + (S.topics[t.key] ? 'Completed. Mark as not done' : 'Mark topic complete') + '</button></div>' +
    '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" class="' + (topicTab === k ? 'on' : '') + '" data-act="ttab" data-k="' + k + '">' + l + '</button>').join('') + '</div><div id="tbody">' + body + '</div>' +
    '<hr><div class="row" style="justify-content:space-between">' + (prev ? '<a class="btn" href="#t-' + prev.key + '">Previous: ' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="btn pri" href="#t-' + next.key + '">Next: ' + esc(next.title) + '</a>' : '') + '</div>';
}
function takeaways(k) {
  if (!k) return '<p class="muted">No summary yet.</p>';
  const sec = (h, inner) => inner ? '<div class="card flat blk"><h3>' + h + '</h3>' + inner + '</div>' : '';
  return sec('Important definitions', k.defs && '<dl class="kv">' + k.defs.map(([a, b]) => '<dt>' + inline(a) + '</dt><dd>' + inline(b) + '</dd>').join('') + '</dl>') +
    sec('Syntax to remember', k.syntax && k.syntax.map(s => codeBlock(s, { run: false, showOut: false })).join('')) +
    sec('Rules', k.rules && '<ul>' + k.rules.map(r => '<li>' + inline(r) + '</li>').join('') + '</ul>') +
    sec('Common mistakes', k.mistakes && '<ul>' + k.mistakes.map(r => '<li>' + inline(r) + '</li>').join('') + '</ul>') +
    sec('Likely to be tested in an exam', k.exam && '<ul>' + k.exam.map(r => '<li>' + inline(r) + '</li>').join('') + '</ul>');
}

/* ---------- questions ---------- */
const QT = { mcq: 'Multiple choice', tf: 'True or false', fill: 'Fill in the blank', out: 'Predict the output', err: 'Find the error', concept: 'Short answer' };
const QSTATE = {}; // per render
function qHtml(q, i, mode) {
  const st = QSTATE[q.id] || {};
  const rec = S.q[q.id];
  let h = '<div class="q" id="q-' + q.id + '"><div class="qh"><span class="tag">' + QT[q.type] + '</span><span class="tag grey">' + ['', 'Easy', 'Medium', 'Hard'][q.d || 1] + '</span><span class="tag grey">' + esc(TMAP[q.tkey]?.title || '') + '</span>' + (q.src ? '<span class="tag pink">' + esc(q.src) + '</span>' : '') + (mode !== 'exam' && rec ? '<span class="tag ' + (rec.lastOk ? 'ok' : 'bad') + '">last time ' + (rec.lastOk ? 'correct' : 'wrong') + '</span>' : '') + '</div>';
  h += '<div class="prose"><b>' + (i + 1) + '.</b> ' + md(q.q || (q.type === 'out' ? 'What does this code print?' : '')) + '</div>';
  if (q.code) h += codeBlock(q.code, { run: false, showOut: false, stdin: q.stdin });
  const done = st.done;
  if (q.type === 'mcq' || q.type === 'err') {
    h += q.opts.map((o, k) => { let c = ''; if (done && mode !== 'exam') c = k === q.a ? 'right' : (st.v === k ? 'wrong' : ''); else if (st.v === k) c = 'sel'; return '<button class="opt ' + c + '" data-act="qpick" data-q="' + q.id + '" data-v="' + k + '"' + (done ? ' disabled' : '') + '><span class="l">' + 'ABCD'[k] + '</span><span>' + inline(o) + '</span></button>'; }).join('');
  } else if (q.type === 'tf') {
    h += '<div class="row">' + [true, false].map(v => { let c = ''; if (done && mode !== 'exam') c = v === q.a ? 'right' : (st.v === v ? 'wrong' : ''); else if (st.v === v) c = 'sel'; return '<button class="opt ' + c + '" style="width:auto;min-width:120px" data-act="qpick" data-q="' + q.id + '" data-v="' + v + '"' + (done ? ' disabled' : '') + '><b>' + (v ? 'True' : 'False') + '</b></button>'; }).join('') + '</div>';
  } else if (q.type === 'fill' || q.type === 'out') {
    h += (q.type === 'out' ? '<textarea class="ta mono" rows="3" data-qin="' + q.id + '" placeholder="Type the exact output. If it raises an error, type the error name, e.g. TypeError"' + (done ? ' disabled' : '') + '>' + esc(st.v || '') + '</textarea>' : '<input type="text" class="mono" data-qin="' + q.id + '" placeholder="Your answer" value="' + esc(st.v || '') + '"' + (done ? ' disabled' : '') + '>');
  } else if (q.type === 'concept') {
    h += '<textarea class="ta" data-qin="' + q.id + '" placeholder="Explain in your own words"' + (done ? ' disabled' : '') + '>' + esc(st.v || '') + '</textarea>';
  }
  if (mode !== 'exam') {
    if (!done) h += '<div class="row" style="margin-top:10px"><button class="btn pri sm" data-act="qsubmit" data-q="' + q.id + '">Submit answer</button></div>';
    else h += feedback(q, st) + '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="qretry" data-q="' + q.id + '">Try again</button></div>';
  }
  return h + '</div>';
}
function correctText(q) {
  if (q.type === 'mcq' || q.type === 'err') return 'ABCD'[q.a] + '. ' + q.opts[q.a];
  if (q.type === 'tf') return q.a ? 'True' : 'False';
  if (q.type === 'fill') return q.a[0];
  if (q.type === 'out') return outAnswer(q);
  return q.model;
}
function outAnswer(q) { return q.a !== undefined ? q.a : (autoOut(q.code, q.stdin) ?? '(output not available)'); }
function feedback(q, st) {
  const ok = st.ok;
  let h = '<div class="fb ' + (ok === true ? 'ok' : ok === false ? 'bad' : 'info') + '"><h4>' + (ok === true ? 'Correct' : ok === false ? 'Not quite' : st.ai ? 'Tutor feedback' : 'Compare with the model answer') + '</h4>';
  if (st.ai) h += '<div class="prose">' + md(st.ai) + '</div>';
  if (q.type === 'mcq' || q.type === 'err') {
    if (!ok) h += '<p>Correct answer: <b>' + inline(correctText(q)) + '</b></p>';
    if (q.why) h += '<ul>' + q.why.map((w, k) => '<li><b>' + 'ABCD'[k] + (k === q.a ? ' (correct)' : '') + ':</b> ' + inline(w) + '</li>').join('') + '</ul>';
  } else if (q.type === 'out') {
    if (!ok) h += '<p>Correct output:</p>';
    h += '<pre class="console">' + esc(outAnswer(q)) + '</pre>';
  } else if (q.type === 'concept') {
    h += '<p><b>Model answer:</b></p><div class="prose">' + md(q.model) + '</div>';
    if (ok === undefined || ok === null) h += '<div class="row"><button class="btn sm" data-act="qself" data-q="' + q.id + '" data-v="1">I got the key idea</button><button class="btn sm" data-act="qself" data-q="' + q.id + '" data-v="0">I missed it</button>' + (SAMPLE ? '<button class="btn sm pink" data-act="qai" data-q="' + q.id + '">Ask the AI tutor to grade it</button>' : '') + '</div>';
  } else if (!ok) h += '<p>Accepted answer: <code>' + esc(correctText(q)) + '</code></p>';
  if (q.ex) h += '<div class="prose" style="margin-top:6px">' + md(q.ex) + '</div>';
  if (q.fix) h += '<div class="small" style="font-weight:800;margin-top:6px">Fixed code</div>' + codeBlock(q.fix, {});
  return h + '</div>';
}
function gradeQ(q, v) {
  const n = s => String(s ?? '').trim().replace(/\s+/g, ' ').replace(/^['"]|['"]$/g, '').toLowerCase();
  if (q.type === 'mcq' || q.type === 'err') return v === q.a;
  if (q.type === 'tf') return v === q.a;
  if (q.type === 'fill') return q.a.some(a => n(a) === n(v) || n(a).replace(/\s/g, '') === n(v).replace(/\s/g, ''));
  if (q.type === 'out') {
    const exp = norm(outAnswer(q)), got = norm(v);
    if (exp === got) return true;
    if (exp.replace(/[ \t]+/g, ' ') === got.replace(/[ \t]+/g, ' ')) return true;
    const em = exp.match(/^(\w+Error|\w+Exception)\b/m); if (em && got.trim().split(/[:\s]/)[0] === em[1] && exp.split('\n').length === 1) return true;
    const lastLine = exp.split('\n').pop(); const m2 = lastLine.match(/^(\w+Error)/); if (m2 && got.includes(m2[1]) && got.split('\n').slice(0, -1).join('\n') === exp.split('\n').slice(0, -1).join('\n')) return true;
    return false;
  }
  if (q.type === 'concept') { const keys = q.keys || []; if (!keys.length) return null; const t = n(v); const hit = keys.filter(k => k.split('|').some(alt => t.includes(alt.toLowerCase()))).length; return hit / keys.length >= 0.6 ? true : null; }
  return false;
}
function recordQ(q, ok) {
  if (ok === null || ok === undefined) return;
  const r = S.q[q.id] || { a: 0, c: 0 };
  r.a++; if (ok) r.c++; r.lastOk = !!ok; r.ts = Date.now(); S.q[q.id] = r; save();
}
function quizList(list, mode) { return list.map((q, i) => qHtml(q, i, mode)).join(''); }

/* ---------- theory practice center ---------- */
const PF = { m: '', t: '', type: '', d: '', only: '' };
let PSET = null;
function vPractice() {
  const mods = '<option value="">All modules</option>' + MODS.map(m => '<option value="' + m.id + '"' + (PF.m === m.id ? ' selected' : '') + '>Module ' + m.n + ': ' + esc(m.title) + '</option>').join('');
  const tops = '<option value="">All topics</option>' + TOPICS.filter(t => !PF.m || t.mod.id === PF.m).map(t => '<option value="' + t.key + '"' + (PF.t === t.key ? ' selected' : '') + '>' + esc(t.title) + '</option>').join('');
  const types = '<option value="">All types</option>' + Object.entries(QT).map(([k, v]) => '<option value="' + k + '"' + (PF.type === k ? ' selected' : '') + '>' + v + '</option>').join('');
  const pool = practicePool();
  const wrongN = QS.filter(q => S.q[q.id] && !S.q[q.id].lastOk).length;
  return '<h1>Theory practice</h1><p class="muted">Every question is built from your lecture slides and practice sheets. Pick a focus, answer, and get the explanation right after you submit.</p>' +
    '<div class="card"><div class="row" style="align-items:flex-end"><label class="fl">Module<select data-pf="m">' + mods + '</select></label><label class="fl">Topic<select data-pf="t">' + tops + '</select></label><label class="fl">Question type<select data-pf="type">' + types + '</select></label><label class="fl">Difficulty<select data-pf="d"><option value="">Any</option><option value="1"' + (PF.d === '1' ? ' selected' : '') + '>Easy</option><option value="2"' + (PF.d === '2' ? ' selected' : '') + '>Medium</option><option value="3"' + (PF.d === '3' ? ' selected' : '') + '>Hard</option></select></label><label class="fl">Show<select data-pf="only"><option value="">All questions</option><option value="new"' + (PF.only === 'new' ? ' selected' : '') + '>Not answered yet</option><option value="wrong"' + (PF.only === 'wrong' ? ' selected' : '') + '>Ones I got wrong</option></select></label></div>' +
    '<div class="row" style="margin-top:12px"><button class="btn pri" data-act="pstart">Start a set of ' + Math.min(10, pool.length) + ' (' + pool.length + ' match)</button><button class="btn" data-act="pall">Show all ' + pool.length + '</button>' + (wrongN ? '<button class="btn pink" data-act="pwrong">Retry my ' + wrongN + ' wrong answers</button>' : '') + '</div></div>' +
    (PSET ? '<div id="pset">' + quizList(PSET, 'practice') + '<div class="row"><button class="btn pri" data-act="pstart">New set</button></div></div>' : '<div class="empty">Choose filters and start a set.</div>');
}
function practicePool() {
  return QS.filter(q => (!PF.m || q.mod.id === PF.m) && (!PF.t || q.tkey === PF.t) && (!PF.type || q.type === PF.type) && (!PF.d || String(q.d || 1) === PF.d) && (!PF.only || (PF.only === 'new' ? !S.q[q.id] : S.q[q.id] && !S.q[q.id].lastOk)));
}

/* ---------- coding practice ---------- */
const CF = { m: '', t: '', lv: '', origin: '', status: '' };
const PKIND = ['Write a program', 'Complete the code', 'Write a function', 'Debug', 'Classes'];
function probList(list) {
  return '<ul class="list">' + list.map(p => { const r = S.probs[p.id]; return '<li><a class="li" href="#p-' + p.id + '"><span class="dot ' + (r?.solved ? 'done' : r ? 'part' : '') + '"></span><span style="flex:1"><b>' + esc(p.title) + '</b><br><span class="small muted">Module ' + p.mod.n + ' · ' + esc(TMAP[p.tkey]?.title || '') + ' · ' + esc(p.kind || 'Write a program') + '</span></span><span class="tag ' + (p.origin === 'new' ? 'pink' : '') + '">' + (p.origin === 'new' ? 'New · Level ' + p.lv : esc(p.src || 'Practice sheet')) + '</span><span class="tag grey">' + ['', 'Easy', 'Medium', 'Hard'][p.d || p.lv || 1] + '</span></a></li>'; }).join('') + '</ul>';
}
function vCode() {
  const mods = '<option value="">All modules</option>' + MODS.map(m => '<option value="' + m.id + '"' + (CF.m === m.id ? ' selected' : '') + '>Module ' + m.n + ': ' + esc(m.title) + '</option>').join('');
  const tops = '<option value="">All topics</option>' + TOPICS.filter(t => !CF.m || t.mod.id === CF.m).map(t => '<option value="' + t.key + '"' + (CF.t === t.key ? ' selected' : '') + '>' + esc(t.title) + '</option>').join('');
  const list = PROBS.filter(p => (!CF.m || p.mod.id === CF.m) && (!CF.t || p.tkey === CF.t) && (!CF.origin || p.origin === CF.origin) && (!CF.lv || String(p.d || p.lv || 1) === CF.lv) && (!CF.kind || p.kind === CF.kind) && (!CF.status || (CF.status === 'solved' ? S.probs[p.id]?.solved : !S.probs[p.id]?.solved)));
  const solved = PROBS.filter(p => S.probs[p.id]?.solved).length;
  return '<h1>Python coding practice</h1><p class="muted">' + PROBS.filter(p => p.origin === 'practice').length + ' problems from your practice sheets, lab and lecture examples (wording kept), plus ' + PROBS.filter(p => p.origin === 'new').length + ' new problems in three levels. Code runs in a sandboxed Python 3 inside your browser. ' + solved + ' solved so far.</p>' +
    '<div class="card"><div class="row" style="align-items:flex-end"><label class="fl">Module<select data-cf="m">' + mods + '</select></label><label class="fl">Topic<select data-cf="t">' + tops + '</select></label><label class="fl">Source<select data-cf="origin"><option value="">All</option><option value="practice"' + (CF.origin === 'practice' ? ' selected' : '') + '>Original practice sheets</option><option value="new"' + (CF.origin === 'new' ? ' selected' : '') + '>New practice problems</option></select></label><label class="fl">Difficulty<select data-cf="lv"><option value="">Any</option><option value="1"' + (CF.lv === '1' ? ' selected' : '') + '>Level 1 Beginner</option><option value="2"' + (CF.lv === '2' ? ' selected' : '') + '>Level 2 Intermediate</option><option value="3"' + (CF.lv === '3' ? ' selected' : '') + '>Level 3 Challenging</option></select></label><label class="fl">Problem type<select data-cf="kind"><option value="">Any</option>' + PKIND.map(k => '<option' + (CF.kind === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label><label class="fl">Status<select data-cf="status"><option value="">Any</option><option value="todo"' + (CF.status === 'todo' ? ' selected' : '') + '>Not solved</option><option value="solved"' + (CF.status === 'solved' ? ' selected' : '') + '>Solved</option></select></label></div></div>' +
    '<p class="small muted">' + list.length + ' problems</p>' + (list.length ? probList(list) : '<div class="empty">No problems match these filters.</div>');
}
let CM = null, PSTATE = {};
function vProblem(p) {
  const r = S.probs[p.id] || {}; const ps = PSTATE[p.id] || (PSTATE[p.id] = { hints: r.hints || 0, showSol: false });
  const code = r.code ?? p.start ?? '';
  const sample = p.sample ? '<div class="grid g2"><div><div class="small" style="font-weight:800">Sample input</div><pre class="console">' + esc(p.sample.in || '(no input)') + '</pre></div><div><div class="small" style="font-weight:800">Sample output</div><pre class="console">' + esc(p.sample.out ?? sampleOut(p) ?? '') + '</pre></div></div>' : '';
  return '<div class="crumbs"><a href="#code">Coding practice</a> / Module ' + p.mod.n + ' / ' + esc(TMAP[p.tkey]?.title || '') + '</div>' +
    '<div class="row" style="justify-content:space-between"><h1 style="margin:0">' + esc(p.title) + '</h1><div class="row"><span class="tag ' + (p.origin === 'new' ? 'pink' : '') + '">' + (p.origin === 'new' ? 'New problem (not from your sheets) · Level ' + p.lv : 'Original · ' + esc(p.src)) + '</span>' + (r.solved ? '<span class="tag ok">Solved</span>' : '') + '</div></div>' +
    '<div class="grid g2" style="margin-top:16px;align-items:start"><div class="card"><h3>Problem</h3><div class="prose">' + md(p.desc) + '</div>' + (p.io ? '<h3>Input and output</h3><div class="prose">' + md(p.io) + '</div>' : '') + (p.cons ? '<h3>Constraints</h3><div class="prose">' + md(p.cons) + '</div>' : '') + sample +
    (p.files ? '<div class="box def blk"><div class="lab">Files prepared for you</div><p class="small">Before every Run and every test, the hub creates these files in the working folder (tests may use different contents):</p>' + p.files.map(f => '<p class="small"><b class="mono">' + esc(f[0]) + '</b></p><div class="cb"><pre>' + esc(f[1]) + '</pre></div>').join('') + '</div>' : '') +
    (p.note ? '<div class="box flag blk"><div class="lab">Note on the original problem</div>' + md(p.note) + '</div>' : '') +
    '<h3 style="margin-top:16px">Hints</h3>' + (p.hints || []).slice(0, ps.hints).map((h, i) => '<div class="hint"><b>Hint ' + (i + 1) + ' · ' + ['Understand the problem', 'Relevant concept', 'Approach', 'Specific clue'][i] + ':</b> ' + inline(h) + '</div>').join('') +
    '<div class="row">' + (ps.hints < (p.hints || []).length ? '<button class="btn sm" data-act="hint" data-p="' + p.id + '">Show hint ' + (ps.hints + 1) + '</button>' : '') + (!ps.showSol ? '<button class="btn sm" data-act="showsol" data-p="' + p.id + '">Reveal full solution</button>' : '') + '</div>' +
    (ps.showSol ? solutionBlock(p, 'Solution') : '') + '</div>' +
    '<div><div class="editor" id="edwrap"><textarea id="ed" spellcheck="false" aria-label="Python code editor">' + esc(code) + '</textarea></div>' +
    '<label class="fl" style="margin-top:10px">Keyboard input for Run (one line per input() call)<textarea class="ta mono" id="stdin" rows="2">' + esc(r.stdin ?? (p.sample?.in || '')) + '</textarea></label>' +
    '<div class="row" style="margin-top:10px"><button class="btn" data-act="prun" data-p="' + p.id + '">Run code</button><button class="btn pri" data-act="ptest" data-p="' + p.id + '">Run tests (' + (p.tests || []).length + ')</button><button class="btn sm" data-act="preset" data-p="' + p.id + '">Reset code</button></div>' +
    '<div class="small" style="font-weight:800;margin-top:12px">Console</div><pre class="console" id="cons">Press Run code to see your program’s output.</pre><div id="tests"></div><div id="after">' + (r.solved ? afterSolve(p) : '') + '</div></div></div>';
}
function sampleOut(p) { const t = (p.tests || [])[0]; return t ? t.out : ''; }
function solutionBlock(p, label) {
  return '<div class="box def blk"><div class="lab">' + label + '</div>' + codeBlock(p.sol, { stdin: p.sample?.in }) + (p.ex ? '<div class="prose">' + md(p.ex) + '</div>' : '') + '</div>';
}
function afterSolve(p) {
  return '<div class="box def blk"><div class="lab">Solved. Here is what this problem was testing</div><p><b>Main concept:</b> ' + inline(p.concept || TMAP[p.tkey]?.title || '') + '</p>' + (p.ex ? '<div class="prose">' + md(p.ex) + '</div>' : '') + '<details><summary style="cursor:pointer;font-weight:800">Reference solution</summary>' + codeBlock(p.sol, { stdin: p.sample?.in }) + '</details>' + (p.alt ? '<div class="small" style="font-weight:800;margin-top:8px">More elegant or alternative approaches</div><div class="prose">' + md(p.alt) + '</div>' : '') + '</div>';
}
function editorValue() { return CM ? CM.getValue() : ($('#ed')?.value ?? ''); }
function mountEditor(p) {
  CM = null; const ta = $('#ed'); if (!ta) return;
  const persist = () => { const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.code = editorValue(); r.ts = r.ts || Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  if (window.CodeMirror) {
    CM = window.CodeMirror.fromTextArea(ta, { mode: 'python', lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false, lineWrapping: false, extraKeys: { Tab: cm => cm.somethingSelected() ? cm.indentSelection('add') : cm.replaceSelection('    '), 'Shift-Tab': cm => cm.indentSelection('subtract'), 'Ctrl-Enter': () => act.prun(null, p.id), 'Cmd-Enter': () => act.prun(null, p.id) } });
    CM.on('change', () => { clearTimeout(mountEditor.t); mountEditor.t = setTimeout(persist, 600); });
  } else {
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('    ', s, ta.selectionEnd, 'end'); }
      if (e.key === 'Enter') { const s = ta.selectionStart; const before = ta.value.slice(0, s); const line = before.split('\n').pop(); let ind = line.match(/^\s*/)[0]; if (/:\s*$/.test(line)) ind += '    '; e.preventDefault(); ta.setRangeText('\n' + ind, s, ta.selectionEnd, 'end'); }
    });
    ta.addEventListener('input', () => { clearTimeout(mountEditor.t); mountEditor.t = setTimeout(persist, 600); });
  }
}
async function runTests(p, code) {
  const jobs = (p.tests || []).map(t => ({ code, stdin: t.in || [], pre: t.pre || '', post: t.post || '', echo: false, fresh: true }));
  const res = await runPy(jobs);
  return (p.tests || []).map((t, i) => ({ t, r: res[i], ...judge(t, res[i]) }));
}
function testsHtml(results) {
  const n = results.filter(x => x.pass).length;
  return '<div class="small" style="font-weight:800;margin-top:12px">Tests: ' + n + ' of ' + results.length + ' passed</div>' + results.map((x, i) => '<div class="test ' + (x.pass ? 'pass' : 'fail') + '"><span class="tag ' + (x.pass ? 'ok' : 'bad') + '">' + (x.pass ? 'Pass' : 'Fail') + '</span><div style="flex:1"><b>' + esc(x.t.n || 'Test ' + (i + 1)) + '</b>' + (x.t.in && x.t.in.length ? '<div class="small muted">Input: ' + esc(x.t.in.join(' ⏎ ')) + '</div>' : '') + (x.pass ? '' : '<div class="small">' + esc(x.why || '') + '</div>' + (x.t.out !== undefined && !x.t.raises ? '<div class="grid g2" style="gap:8px"><div><span class="small muted">Expected</span><pre>' + esc(x.t.out) + '</pre></div><div><span class="small muted">Your output</span><pre>' + esc((x.t.post ? x.r.post : x.r.out) || '(nothing)') + '</pre></div></div>' : '') + (x.t.hint ? '<div class="small">Hint: ' + inline(x.t.hint) + '</div>' : '')) + '</div></div>').join('');
}

/* ---------- flashcards (Leitner spaced repetition) ---------- */
const INTERVAL = [0, 1, 2, 4, 8, 16, 32];
let DECK = { m: '', queue: [], i: 0, flip: false, mode: 'due' };
function buildQueue() {
  const now = dayNum(today());
  let pool = CARDS.filter(c => !DECK.m || c.mod.id === DECK.m);
  if (DECK.mode === 'due') { const due = pool.filter(c => S.cards[c.id] && S.cards[c.id].due <= now); const fresh = pool.filter(c => !S.cards[c.id]).slice(0, 15); pool = due.concat(fresh); }
  else if (DECK.mode === 'hard') pool = pool.filter(c => S.cards[c.id] && (S.cards[c.id].box <= 1 || S.cards[c.id].lapses > 0));
  pool.sort((a, b) => (S.cards[a.id]?.box ?? 9) - (S.cards[b.id]?.box ?? 9));
  DECK.queue = shuffle(pool.slice(0, 12)).concat(pool.slice(12)).map(c => c.id); DECK.i = 0; DECK.flip = false;
}
function vFlash() {
  const mods = '<option value="">All modules</option>' + MODS.map(m => '<option value="' + m.id + '"' + (DECK.m === m.id ? ' selected' : '') + '>Module ' + m.n + ': ' + esc(m.title) + ' (' + CARDS.filter(c => c.mod === m).length + ')</option>').join('');
  if (!DECK.queue.length && !DECK.started) buildQueue();
  const id = DECK.queue[DECK.i], c = CMAP[id];
  const known = CARDS.filter(c => (!DECK.m || c.mod.id === DECK.m) && (S.cards[c.id]?.box || 0) >= 3).length, tot = CARDS.filter(c => !DECK.m || c.mod.id === DECK.m).length;
  let card = '';
  if (c) {
    const r = S.cards[c.id];
    card = '<div class="fc-wrap"><div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small muted">Card ' + (DECK.i + 1) + ' of ' + DECK.queue.length + '</span><span class="row"><span class="tag">' + esc(c.k || 'Concept') + '</span><span class="tag grey">' + esc(TMAP[c.tkey]?.title || '') + '</span>' + (r ? '<span class="tag pink">box ' + r.box + '</span>' : '<span class="tag ok">new</span>') + '</span></div>' +
      '<div class="fc ' + (DECK.flip ? 'flip' : '') + '" data-act="flip" tabindex="0" role="button" aria-label="Flip card"><div class="front"><div class="big">' + inline(c.f) + '</div>' + (c.fc ? codeBlock(c.fc, { run: false, showOut: false }) : '') + '<div class="small muted" style="text-align:center">Click or press Space to flip</div></div><div class="back"><div class="prose">' + md(c.b) + '</div>' + (c.c ? codeBlock(c.c, { run: false }) : '') + '</div></div>' +
      '<div class="row" style="justify-content:center;margin-top:16px">' + (DECK.flip ? '<button class="btn" style="border-color:var(--bad)" data-act="card" data-v="again">Need more practice</button><button class="btn" data-act="card" data-v="later">Review later</button><button class="btn pri" data-act="card" data-v="know">I know this</button>' : '<button class="btn pri" data-act="flip">Flip card</button>') + '</div></div>';
  } else card = '<div class="empty card"><h2>Deck finished</h2><p>' + (DECK.mode === 'due' ? 'No more cards are due right now. Come back tomorrow, or study the whole deck.' : 'You went through every card in this selection.') + '</p><button class="btn pri" data-act="deckmode" data-v="all">Study all cards</button></div>';
  return '<h1>Flashcards</h1><p class="muted">Cards come from your lecture slides. Spaced repetition: “I know this” moves a card to a later box (seen again after 1, 2, 4, 8, 16 days); “Need more practice” sends it back to box 0 and shows it again this session; “Review later” keeps it for tomorrow.</p>' +
    '<div class="card"><div class="row" style="align-items:flex-end"><label class="fl">Deck<select data-deck="m">' + mods + '</select></label><div class="row"><button class="btn sm ' + (DECK.mode === 'due' ? 'pri' : '') + '" data-act="deckmode" data-v="due">Due + new (' + dueCards(DECK.m).length + ' due)</button><button class="btn sm ' + (DECK.mode === 'all' ? 'pri' : '') + '" data-act="deckmode" data-v="all">Whole deck</button><button class="btn sm ' + (DECK.mode === 'hard' ? 'pri' : '') + '" data-act="deckmode" data-v="hard">Difficult cards</button></div></div><div style="margin-top:10px" class="small muted">' + known + ' of ' + tot + ' cards are well known (box 3 or higher).</div><div class="bar pink" style="margin-top:4px"><i style="width:' + pct(known, tot) + '%"></i></div></div><div style="margin-top:18px">' + card + '</div>';
}

/* ---------- mock exam ---------- */
let EXAM = null; const EXCFG = { mods: [], diff: 'mixed', n: 15, mins: 30, coding: 1 };
function vExam() {
  if (EXAM && !EXAM.done) return examRunning();
  if (EXAM && EXAM.done) return examReport(EXAM);
  const past = S.exams.slice().reverse();
  return '<h1>Mock exam mode</h1><p class="muted">A timed exam built from your lectures and practice sheets: multiple choice, output prediction, debugging, short theory answers and coding problems. No hints and no answers until you submit.</p>' +
    '<div class="card"><h3>Set up your exam</h3><div class="small" style="font-weight:800">Modules</div><div class="row" style="margin:6px 0 12px">' + MODS.map(m => '<label class="tag grey" style="cursor:pointer;padding:6px 12px"><input type="checkbox" data-exm="' + m.id + '"' + (!EXCFG.mods.length || EXCFG.mods.includes(m.id) ? ' checked' : '') + '> M' + m.n + ' ' + esc(m.short || m.title) + '</label>').join('') + '</div>' +
    '<div class="row" style="align-items:flex-end"><label class="fl">Difficulty<select data-ex="diff"><option value="easy"' + (EXCFG.diff === 'easy' ? ' selected' : '') + '>Easier</option><option value="mixed"' + (EXCFG.diff === 'mixed' ? ' selected' : '') + '>Mixed (realistic)</option><option value="hard"' + (EXCFG.diff === 'hard' ? ' selected' : '') + '>Harder</option></select></label><label class="fl">Questions<select data-ex="n">' + [10, 15, 20, 30].map(n => '<option' + (EXCFG.n === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label><label class="fl">Coding problems<select data-ex="coding">' + [0, 1, 2, 3].map(n => '<option' + (EXCFG.coding === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label><label class="fl">Time limit (minutes)<select data-ex="mins">' + [15, 30, 45, 60, 90].map(n => '<option' + (EXCFG.mins === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label><button class="btn pri" data-act="exstart">Start exam</button></div></div>' +
    (past.length ? '<h2 style="margin-top:24px">Past exams</h2><ul class="list">' + past.map((e, i) => '<li class="li"><span class="tag ' + (e.score >= 70 ? 'ok' : e.score >= 50 ? 'warn' : 'bad') + '">' + e.score + '%</span><span style="flex:1">' + esc(e.date) + ' · ' + e.items.length + ' questions · ' + esc(e.cfg || '') + '</span><button class="btn sm" data-act="exview" data-i="' + (S.exams.length - 1 - i) + '">View report</button></li>').join('') + '</ul>' : '');
}
function examStart() {
  const mods = EXCFG.mods.length ? EXCFG.mods : MODS.map(m => m.id);
  const dOk = q => EXCFG.diff === 'mixed' ? true : EXCFG.diff === 'easy' ? (q.d || 1) <= 2 : (q.d || 1) >= 2;
  let pool = QS.filter(q => mods.includes(q.mod.id) && dOk(q));
  // balance types: mcq/tf, out, err, fill, concept
  const by = k => shuffle(pool.filter(q => k.includes(q.type)));
  const n = EXCFG.n, picks = [];
  const plan = [['mcq', 'tf'], ['out'], ['err'], ['fill'], ['concept']], weights = [.35, .25, .15, .12, .13];
  plan.forEach((k, i) => picks.push(...by(k).slice(0, Math.round(n * weights[i]))));
  const rest = shuffle(pool.filter(q => !picks.includes(q))); while (picks.length < n && rest.length) picks.push(rest.pop());
  const probs = shuffle(PROBS.filter(p => mods.includes(p.mod.id) && (p.tests || []).length && (EXCFG.diff === 'easy' ? (p.d || p.lv || 1) <= 2 : EXCFG.diff === 'hard' ? (p.d || p.lv || 1) >= 2 : true) && !(p.tests || []).some(t => t.pre && /open\(/.test(t.pre) && false))).slice(0, EXCFG.coding);
  EXAM = { qs: shuffle(picks.slice(0, n)).map(q => q.id), probs: probs.map(p => p.id), ans: {}, code: {}, cur: 0, start: Date.now(), end: Date.now() + EXCFG.mins * 60000, done: false };
  for (const pid of EXAM.probs) EXAM.code[pid] = PMAP[pid].start || '';
  clearInterval(examStart.t); examStart.t = setInterval(tickExam, 1000);
}
function tickExam() {
  const el = $('#timer'); if (!EXAM || EXAM.done) { clearInterval(examStart.t); return; }
  const left = Math.max(0, EXAM.end - Date.now());
  if (el) el.textContent = String(Math.floor(left / 60000)).padStart(2, '0') + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0');
  if (!left) { toast('Time is up. Your exam was submitted.'); finishExam(); }
}
function examRunning() {
  const total = EXAM.qs.length + EXAM.probs.length, cur = EXAM.cur;
  const navs = EXAM.qs.map((id, i) => '<button class="' + (EXAM.ans[id] !== undefined && EXAM.ans[id] !== '' ? 'ans ' : '') + (i === cur ? 'cur' : '') + '" data-act="exgo" data-i="' + i + '">' + (i + 1) + '</button>').join('') + EXAM.probs.map((id, j) => '<button class="' + (EXAM.code[id] !== (PMAP[id].start || '') ? 'ans ' : '') + (EXAM.qs.length + j === cur ? 'cur' : '') + '" data-act="exgo" data-i="' + (EXAM.qs.length + j) + '" title="Coding problem">C' + (j + 1) + '</button>').join('');
  let body;
  if (cur < EXAM.qs.length) { const q = QMAP[EXAM.qs[cur]]; QSTATE[q.id] = { v: EXAM.ans[q.id] }; body = qHtml(q, cur, 'exam'); }
  else { const p = PMAP[EXAM.probs[cur - EXAM.qs.length]]; body = '<div class="q"><div class="qh"><span class="tag">Coding problem</span><span class="tag grey">' + esc(TMAP[p.tkey]?.title || '') + '</span></div><h3>' + esc(p.title) + '</h3><div class="prose">' + md(p.desc) + '</div>' + (p.io ? '<div class="prose">' + md(p.io) + '</div>' : '') + '<div class="editor" id="edwrap"><textarea id="ed" spellcheck="false" aria-label="Code editor">' + esc(EXAM.code[p.id]) + '</textarea></div><label class="fl" style="margin-top:8px">Keyboard input for a test run<textarea class="ta mono" id="stdin" rows="2">' + esc(p.sample?.in || '') + '</textarea></label><div class="row" style="margin-top:8px"><button class="btn sm" data-act="exrun" data-p="' + p.id + '">Run (no grading during the exam)</button></div><pre class="console" id="cons"></pre></div>'; }
  return '<div class="row" style="justify-content:space-between"><h1 style="margin:0">Mock exam</h1><div class="row"><span class="timer" id="timer" aria-live="off">--:--</span><button class="btn pri" data-act="exsubmit">Submit exam</button></div></div><p class="small muted">Question ' + (cur + 1) + ' of ' + total + '. Answers are saved as you go; you can jump between questions.</p><div class="qnav">' + navs + '</div>' + body +
    '<div class="row" style="justify-content:space-between"><button class="btn" data-act="exgo" data-i="' + Math.max(0, cur - 1) + '"' + (cur ? '' : ' disabled') + '>Previous</button><button class="btn pri" data-act="exgo" data-i="' + Math.min(total - 1, cur + 1) + '"' + (cur < total - 1 ? '' : ' disabled') + '>Next</button></div>';
}
function saveExamInput() {
  if (!EXAM || EXAM.done) return;
  const cur = EXAM.cur;
  if (cur >= EXAM.qs.length) { EXAM.code[EXAM.probs[cur - EXAM.qs.length]] = editorValue(); return; }
  const q = QMAP[EXAM.qs[cur]]; const inp = document.querySelector('[data-qin="' + q.id + '"]'); if (inp) EXAM.ans[q.id] = inp.value;
}
async function finishExam() {
  saveExamInput(); clearInterval(examStart.t); EXAM.done = true;
  const items = [];
  for (const id of EXAM.qs) { const q = QMAP[id]; const v = EXAM.ans[id]; let ok = v === undefined || v === '' ? false : gradeQ(q, v); items.push({ id, tkey: q.tkey, ok: ok === true, auto: q.type !== 'concept' || ok === true, pending: q.type === 'concept' && ok !== true && v, v }); if (q.type !== 'concept' || ok === true) recordQ(q, ok === true); }
  render();
  for (const pid of EXAM.probs) { const p = PMAP[pid]; const res = await runTests(p, EXAM.code[pid] || ''); const n = res.filter(r => r.pass).length; items.push({ pid, tkey: p.tkey, ok: n === res.length, frac: res.length ? n / res.length : 0, auto: true, code: true, res: res.map(r => ({ pass: r.pass, why: r.why, n: r.t.n })) }); }
  EXAM.items = items; scoreExam(EXAM);
  S.exams.push({ date: new Date().toLocaleString(), score: EXAM.score, cfg: EXCFG.diff + ' · ' + EXCFG.mins + ' min', items: items.map(it => ({ id: it.id, pid: it.pid, tkey: it.tkey, ok: it.ok, auto: it.auto, frac: it.frac, v: it.v })), mins: Math.round((Date.now() - EXAM.start) / 60000) });
  EXAM.saved = S.exams.length - 1; save(); render();
}
function scoreExam(E) {
  let pts = 0, max = 0;
  for (const it of E.items) { const w = it.code ? 3 : 1; max += w; pts += it.code ? w * (it.frac || 0) : (it.ok ? w : 0); }
  E.score = max ? Math.round(100 * pts / max) : 0;
}
function examReport(E) {
  const items = E.items || []; const byT = {};
  for (const it of items) { const k = it.tkey; byT[k] = byT[k] || { ok: 0, n: 0 }; byT[k].n++; if (it.ok) byT[k].ok++; }
  const rows = Object.entries(byT).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  const weak = rows.filter(([k, v]) => v.ok / v.n < .6);
  const mistakes = items.filter(it => !it.ok);
  return '<div class="row" style="justify-content:space-between"><h1 style="margin:0">Examination report</h1><button class="btn" data-act="exnew">Back to exam setup</button></div>' +
    '<div class="grid g4" style="margin-top:16px">' + stat(E.score + '%', 'total score (coding problems weigh 3 points)') + stat(items.filter(i => i.ok).length + ' / ' + items.length, 'fully correct') + stat(weak.length, 'weak areas found') + stat(items.filter(i => i.pending).length, 'short answers to mark') + '</div>' +
    '<div class="grid g2" style="margin-top:16px"><div class="card"><h2>Performance by topic</h2><table><thead><tr><th>Topic</th><th style="text-align:right">Score</th></tr></thead><tbody>' + rows.map(([k, v]) => '<tr><td><a href="#t-' + k + '">' + esc(TMAP[k]?.title || k) + '</a></td><td style="text-align:right;white-space:nowrap"><span class="tag ' + (v.ok / v.n >= .6 ? 'ok' : 'bad') + '">' + v.ok + '/' + v.n + '</span></td></tr>').join('') + '</tbody></table></div>' +
    '<div class="card"><h2>Recommended revision</h2>' + (weak.length ? '<ul class="list">' + weak.map(([k]) => '<li><a class="li" href="#t-' + k + '"><span class="tag bad">revise</span>' + esc(TMAP[k]?.title || k) + '</a></li>').join('') + '</ul>' : '<p>No weak areas in this exam. Try a harder setting.</p>') + '</div></div>' +
    '<h2 style="margin-top:24px">Every question, with explanations</h2>' + items.map((it, i) => {
      if (it.code) { const p = PMAP[it.pid]; return '<div class="q"><div class="qh"><span class="tag">Coding problem</span><span class="tag ' + (it.ok ? 'ok' : 'bad') + '">' + Math.round((it.frac || 0) * 100) + '% of tests passed</span></div><h3>' + esc(p.title) + '</h3><ul>' + (it.res || []).map(r => '<li>' + (r.pass ? 'Pass' : 'Fail') + ': ' + esc(r.n || '') + (r.pass ? '' : ' · ' + esc(r.why || '')) + '</li>').join('') + '</ul>' + solutionBlock(p, 'Reference solution') + '</div>'; }
      const q = QMAP[it.id]; if (!q) return '';
      QSTATE[q.id] = { v: it.v, done: true, ok: it.pending ? undefined : it.ok };
      return qHtml(q, i, 'review');
    }).join('');
}

/* ---------- weak topics & revision ---------- */
function vWeak() {
  const weak = weakTopics(), stale = staleTopics(), due = dueCards();
  const hardCards = CARDS.filter(c => S.cards[c.id] && (S.cards[c.id].lapses > 0 || S.cards[c.id].box === 0));
  const struggled = PROBS.filter(p => S.probs[p.id] && !S.probs[p.id].solved && (S.probs[p.id].att || 0) > 0);
  const similar = []; for (const p of struggled) for (const x of PROBS) if (x.tkey === p.tkey && x !== p && !S.probs[x.id]?.solved && !similar.includes(x) && !struggled.includes(x)) { similar.push(x); if (similar.length > 6) break; }
  const wrongQ = QS.filter(q => S.q[q.id] && !S.q[q.id].lastOk);
  const unpractised = TOPICS.filter(t => !QS.some(q => q.tkey === t.key && S.q[q.id])).slice(0, 6);
  return '<h1>Weak topics and revision</h1><p class="muted">Built automatically from your quiz answers, exam results, flashcard ratings and coding attempts.</p>' +
    '<div class="grid g2"><div class="card"><h2>Topics you frequently get wrong</h2>' + (weak.length ? '<ul class="list">' + weak.map(w => '<li><a class="li" href="#t-' + w.t.key + '"><span class="tag bad">' + w.wrong + ' of ' + w.tot + ' missed</span><span>' + esc(w.t.title) + '<br><span class="small muted">Module ' + w.t.mod.n + '</span></span></a></li>').join('') + '</ul>' : '<p class="muted">No recurring mistakes yet. Keep practising and this list fills in.</p>') + (wrongQ.length ? '<button class="btn sm pink" style="margin-top:10px" data-act="pwrong">Retry ' + wrongQ.length + ' questions I got wrong</button>' : '') + '</div>' +
    '<div class="card"><h2>Flashcards to review</h2><p>' + due.length + ' cards are due today, ' + hardCards.length + ' are marked difficult.</p><div class="row"><a class="btn sm pri" href="#flashcards" data-act="deckmode" data-v="due">Review due cards</a>' + (hardCards.length ? '<a class="btn sm" href="#flashcards" data-act="deckmode" data-v="hard">Drill difficult cards</a>' : '') + '</div></div>' +
    '<div class="card"><h2>Coding problems similar to ones you struggled with</h2>' + (struggled.length ? '<p class="small muted">Unsolved: ' + struggled.map(p => '<a href="#p-' + p.id + '">' + esc(p.title) + '</a>').join(', ') + '</p>' + (similar.length ? probList(similar) : '') : '<p class="muted">No unsolved attempts yet.</p>') + '</div>' +
    '<div class="card"><h2>Concepts you have not practised recently</h2>' + (stale.length || unpractised.length ? '<ul class="list">' + stale.map(t => '<li><a class="li" href="#t-' + t.key + '"><span class="tag warn">7+ days ago</span>' + esc(t.title) + '</a></li>').join('') + unpractised.map(t => '<li><a class="li" href="#t-' + t.key + '"><span class="tag grey">never quizzed</span>' + esc(t.title) + '</a></li>').join('') + '</ul>' : '<p class="muted">You are up to date.</p>') + '</div></div>';
}

/* ---------- about / sources ---------- */
function vAbout() {
  const flags = MODS.flatMap(m => (m.flags || []).map(f => [m, f]));
  return '<h1>Course map and sources</h1><p class="muted">Your uploaded materials are the source of truth. This page shows how the hub is organised and where every module comes from.</p>' +
    '<div class="card"><h2>How to read the labels</h2><div class="grid g2"><div class="box lec"><div class="lab">From the lecture</div>Content taken from your slides or practice sheets, with the source named.</div><div class="box ext"><div class="lab">Extra explanation (not on the slides)</div>Explanations added to help you understand. Not something your professor said.</div><div class="box flag"><div class="lab">Unclear or inaccurate in the slides</div>Places where a slide is ambiguous, has a typo, or differs from how Python behaves. Ask your professor if unsure.</div><div class="box"><div class="lab"><span class="tag pink">New · Level 1–3</span></div>Practice problems written for this hub, not from your sheets.</div></div></div>' +
    '<div class="card blk"><h2>Course structure</h2><div class="scroll"><table class="stack"><thead><tr><th>Module</th><th>Lecture file</th><th>Practice file</th><th>Topics</th></tr></thead><tbody>' + MODS.map(m => '<tr><td><a href="#' + m.id + '">' + m.n + '. ' + esc(m.title) + '</a></td><td>' + esc(m.lecFile || '–') + '</td><td>' + esc(m.pracFile || '–') + '</td><td>' + m.topics.map(t => esc(t.title)).join(', ') + '</td></tr>').join('') + '</tbody></table></div></div>' +
    '<div class="card blk"><h2>Everything flagged in the materials (' + flags.length + ')</h2><ul>' + flags.map(([m, f]) => '<li><b>Module ' + m.n + ':</b> ' + inline(f) + '</li>').join('') + '</ul></div>' +
    '<div class="card blk"><h2>Content totals</h2><p>' + TOPICS.length + ' topics · ' + QS.length + ' practice questions · ' + CARDS.length + ' flashcards · ' + PROBS.filter(p => p.origin === 'practice').length + ' original coding problems · ' + PROBS.filter(p => p.origin === 'new').length + ' new coding problems</p><button class="btn sm" data-act="resetall">Reset all my progress</button></div>';
}

/* ---------- router ---------- */
function route() {
  const h = (location.hash || '#dashboard').slice(1);
  if (h.startsWith('t-') && TMAP[h.slice(2)]) return ['topic', TMAP[h.slice(2)]];
  if (h.startsWith('p-') && PMAP[h.slice(2)]) return ['problem', PMAP[h.slice(2)]];
  if (MMAP[h]) return ['module', MMAP[h]];
  return [['dashboard', 'modules', 'review', 'practice', 'code', 'flashcards', 'exam', 'weak', 'about'].includes(h) ? h : 'dashboard'];
}
let lastRoute = '';
function render(keepScroll) {
  if (EXAM && !EXAM.done) saveExamInput();
  CB = []; TR = [];
  const [v, x] = route(); const r = location.hash;
  const navKey = v === 'topic' || v === 'module' ? 'modules' : v === 'problem' ? 'code' : v;
  $('#nav').innerHTML = navHtml(navKey);
  let html;
  try {
    html = v === 'topic' ? vTopic(x) : v === 'module' ? vModule(x) : v === 'problem' ? vProblem(x) : v === 'modules' ? vModules() : v === 'review' ? vReview() : v === 'practice' ? vPractice() : v === 'code' ? vCode() : v === 'flashcards' ? vFlash() : v === 'exam' ? vExam() : v === 'weak' ? vWeak() : v === 'about' ? vAbout() : vDashboard();
  } catch (e) { console.error(e); html = '<div class="card"><h2>Something went wrong showing this page</h2><p class="muted">' + esc(e.message) + '</p><a class="btn" href="#dashboard">Back to dashboard</a></div>'; }
  const main = $('#main'); main.innerHTML = html;
  if (v === 'problem') mountEditor(x);
  if (v === 'exam' && EXAM && !EXAM.done && EXAM.cur >= EXAM.qs.length) mountEditor({ id: '__exam' }), tickExam();
  if (v === 'exam' && EXAM && !EXAM.done) tickExam();
  if (r !== lastRoute && !keepScroll) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  lastRoute = r; $('#side').classList.remove('open');
}
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#t-')) topicTab = topicTab; render(); });
let prevHash = location.hash;
window.addEventListener('hashchange', () => { if (location.hash !== prevHash && location.hash.startsWith('#t-') && prevHash.startsWith('#t-')) { } prevHash = location.hash; });


/* ---------- quick review ---------- */
const RV = { m: '', ex: false };
function vReview() {
  const mods = RV.m ? MODS.filter(m => m.id === RV.m) : MODS;
  const tabs = '<div class="tabs" role="tablist">' + ['<button class="' + (!RV.m ? 'on' : '') + '" data-act="rvm" data-m="">All modules</button>'].concat(MODS.map(m => '<button class="' + (RV.m === m.id ? 'on' : '') + '" data-act="rvm" data-m="' + m.id + '">' + m.n + '. ' + esc(m.short || m.title) + '</button>')).join('') + '</div>';
  const li = (a) => a && a.length ? '<ul class="rvl">' + a.map(x => '<li>' + inline(x) + '</li>').join('') + '</ul>' : '';
  const topic = (t) => {
    const k = t.key_ || {};
    const defs = k.defs && k.defs.length ? '<ul class="rvl">' + k.defs.map(([a, b]) => '<li><b>' + inline(a) + '</b>: ' + inline(b) + '</li>').join('') + '</ul>' : '';
    const syn = k.syntax && k.syntax.length ? '<pre class="rvc">' + k.syntax.map(x => hl(x)).join('\n\n') + '</pre>' : '';
    const part = (h, inner, cls) => inner ? '<div class="rvp ' + (cls || '') + '"><div class="rvh">' + h + '</div>' + inner + '</div>' : '';
    return '<div class="card rvt"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="margin:0">' + esc(t.title) + '</h3><a class="small" href="#t-' + t.key + '">Full lesson</a></div>' +
      '<div class="rvg">' + part('Remember', defs) + part('Rules', li(k.rules)) + part('Syntax', syn) + part('Common mistakes', li(k.mistakes), 'bad') + (RV.ex ? part('Exam focus', li(k.exam), 'ex') : '') + '</div></div>';
  };
  return '<h1>Quick review</h1><p class="muted">Only the essentials of each topic: key terms, rules, syntax and the mistakes that cost marks. For explanations and examples, open the full lesson.</p>' +
    '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="rvx">' + (RV.ex ? 'Hide' : 'Show') + ' exam focus points</button></div>' + tabs +
    mods.map(m => '<h2 style="margin-top:22px">Module ' + m.n + ': ' + esc(m.title) + '</h2>' + m.topics.map(topic).join('')).join('');
}

/* ---------- toast & modal ---------- */
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
function confirmBox(text, yes, cb) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = '<div role="dialog" aria-modal="true"><p>' + esc(text) + '</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">Cancel</button><button class="btn pri" data-x="1">' + esc(yes) + '</button></div></div>';
  m.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b || e.target === m) { m.remove(); if (b && b.dataset.x === '1') cb(); } });
  document.body.appendChild(m); m.querySelector('[data-x="1"]').focus();
}

/* ---------- AI tutor (optional, via sample capability) ---------- */
let SAMPLE = null;
(async () => { try { if (window.claude && window.claude.use) { SAMPLE = await window.claude.use('sample'); if (SAMPLE) render(true); } } catch (e) { SAMPLE = null; } })();
async function aiGrade(q, answer) {
  const prompt = 'You are grading a beginner Python student\'s short answer for a university intro course (BE101a). Be encouraging but honest and concise (max 90 words). Grade only against the model answer.\n\nQuestion: ' + q.q + '\nModel answer: ' + q.model + '\nStudent answer: ' + answer + '\n\nReply as JSON: {"verdict":"correct"|"partial"|"incorrect","feedback":"..."}';
  const r = await SAMPLE.json(prompt, { modelTier: 'quick' });
  return r;
}

/* ---------- actions ---------- */
const act = {
  rvm(el) { RV.m = el.dataset.m; render(); },
  rvx(el) { RV.ex = !RV.ex; render(true); },
  menu() { $('#side').classList.toggle('open'); },
  theme() { const dark = S.theme ? S.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; S.theme = dark ? 'light' : 'dark'; applyTheme(); save(); },
  ttab(el) { topicTab = el.dataset.k; render(true); const tb = $('.tabs'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView(); },
  toggledone(el) { const k = el.dataset.t; if (S.topics[k]) delete S.topics[k]; else { S.topics[k] = Date.now(); toast('Topic marked complete'); } save(); render(true); },
  async cbrun(el) {
    const i = +el.dataset.cb, c = CB[i]; const out = $('#cbr' + i); const inEl = document.querySelector('[data-cbin="' + i + '"]');
    const stdin = (inEl ? inEl.value : c.stdin || '').split('\n'); if (stdin.length === 1 && stdin[0] === '') stdin.length = 0;
    out.innerHTML = '<div class="cb-out"><span class="h">Running…</span></div>';
    const [r] = await runPy([{ code: c.code, stdin, echo: true, fresh: false }]);
    out.innerHTML = '<div class="cb-out' + (r.err ? ' err' : '') + '"><span class="h">Your run</span>' + esc((r.out || '') + (r.err ? (r.out ? '\n' : '') + r.err : '') || '(no output)') + '</div>';
  },
  cbcopy(el) { const c = CB[+el.dataset.cb]; navigator.clipboard?.writeText(c.code).then(() => toast('Code copied'), () => toast('Copy was blocked by the browser')); },
  cbedit(el) { const c = CB[+el.dataset.cb]; PLAY.code = c.code; PLAY.stdin = c.stdin || ''; openPlayground(); },
  trnext(el) { const i = +el.dataset.tr; TR[i].step = Math.min(TR[i].b.steps.length - 1, TR[i].step + 1); $('#tr' + i).innerHTML = traceView(i); },
  trprev(el) { const i = +el.dataset.tr; TR[i].step = Math.max(0, TR[i].step - 1); $('#tr' + i).innerHTML = traceView(i); },
  qpick(el) { const id = el.dataset.q; const v = el.dataset.v === 'true' ? true : el.dataset.v === 'false' ? false : +el.dataset.v; QSTATE[id] = Object.assign(QSTATE[id] || {}, { v }); if (EXAM && !EXAM.done) { EXAM.ans[id] = v; } rerenderQ(id); },
  async qsubmit(el) {
    const id = el.dataset.q, q = QMAP[id], st = QSTATE[id] || (QSTATE[id] = {});
    const inp = document.querySelector('[data-qin="' + id + '"]'); if (inp) st.v = inp.value;
    if (st.v === undefined || st.v === '') { toast('Choose or type an answer first'); return; }
    st.done = true; st.ok = gradeQ(q, st.v); if (st.ok === null) st.ok = undefined;
    if (st.ok !== undefined) recordQ(q, st.ok);
    rerenderQ(id);
  },
  qretry(el) { const id = el.dataset.q; QSTATE[id] = {}; rerenderQ(id); },
  qself(el) { const id = el.dataset.q, st = QSTATE[id]; st.ok = el.dataset.v === '1'; recordQ(QMAP[id], st.ok); if (EXAM && EXAM.done && EXAM.items) { const it = EXAM.items.find(x => x.id === id); if (it) { it.ok = st.ok; it.pending = false; scoreExam(EXAM); if (EXAM.saved !== undefined) { S.exams[EXAM.saved].score = EXAM.score; const si = S.exams[EXAM.saved].items.find(x => x.id === id); if (si) si.ok = st.ok; save(); } render(true); return; } } rerenderQ(id); },
  async qai(el) {
    const id = el.dataset.q, q = QMAP[id], st = QSTATE[id]; el.disabled = true; el.textContent = 'Asking the tutor…';
    try { const r = await aiGrade(q, st.v); st.ai = (r.feedback || '') + ' *(AI-generated feedback; compare with the model answer.)*'; if (r.verdict === 'correct' || r.verdict === 'incorrect') { st.ok = r.verdict === 'correct'; recordQ(q, st.ok); } }
    catch (e) { st.ai = e && e.code === 'not_granted' ? 'The AI tutor is not available in this view. Mark your answer yourself.' : 'The AI tutor could not answer right now. Mark your answer yourself.'; }
    rerenderQ(id);
  },
  pstart() { PSET = shuffle(practicePool()).slice(0, 10); PSET.forEach(q => QSTATE[q.id] = {}); render(true); $('#pset')?.scrollIntoView(); },
  pall() { PSET = practicePool(); PSET.forEach(q => QSTATE[q.id] = {}); render(true); $('#pset')?.scrollIntoView(); },
  pwrong() { PF.only = 'wrong'; PF.m = ''; PF.t = ''; PF.type = ''; PF.d = ''; PSET = shuffle(practicePool()); PSET.forEach(q => QSTATE[q.id] = {}); if (location.hash !== '#practice') location.hash = '#practice'; else render(true); },
  setpractice(el) { PF.m = el.dataset.m; PF.t = ''; PSET = null; },
  setcode(el) { CF.m = el.dataset.m; CF.t = ''; },
  setdeck(el) { DECK.m = el.dataset.m; DECK.started = false; DECK.queue = []; },
  hint(el) { const p = PMAP[el.dataset.p]; const ps = PSTATE[p.id]; ps.hints++; const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.code = editorValue(); r.hints = Math.max(r.hints || 0, ps.hints); r.ts = Date.now(); save(); render(true); },
  showsol(el) { const p = PMAP[el.dataset.p]; confirmBox('Reveal the full solution? Try the hints first if you have not. The hub will note that you viewed it.', 'Show solution', () => { PSTATE[p.id].showSol = true; const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.code = editorValue(); r.sol = true; r.ts = Date.now(); save(); render(true); }); },
  preset(el) { const p = PMAP[el.dataset.p]; confirmBox('Replace your code with the starting code?', 'Reset', () => { const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.code = p.start || ''; save(); render(true); }); },
  async prun(el, pid) {
    const p = PMAP[pid || el.dataset.p]; const code = editorValue(); const stdin = ($('#stdin')?.value || '').split('\n'); if (stdin.length === 1 && stdin[0] === '') stdin.length = 0;
    const cons = $('#cons'); cons.textContent = 'Running…';
    const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.code = code; r.stdin = $('#stdin')?.value; save();
    const [res] = await runPy([{ code, stdin, pre: p.setup || '', echo: true, fresh: false }]);
    cons.innerHTML = esc(res.out || '') + (res.err ? '<span class="e">' + esc((res.out ? '\n' : '') + res.err) + '</span>' + errHelp(res) : '') + (!res.out && !res.err ? '<span style="opacity:.6">(the program printed nothing)</span>' : '');
  },
  async ptest(el) {
    const p = PMAP[el.dataset.p]; const code = editorValue(); const box = $('#tests'); box.innerHTML = '<p class="small muted">Running tests…</p>';
    const results = await runTests(p, code); box.innerHTML = testsHtml(results);
    const allOk = results.every(x => x.pass);
    const r = S.probs[p.id] || (S.probs[p.id] = { att: 0 }); r.att = (r.att || 0) + 1; r.code = code; r.ts = Date.now();
    if (allOk && !r.solved) { r.solved = Date.now(); toast('All tests passed. Problem solved!'); }
    save(); if (allOk) $('#after').innerHTML = afterSolve(p);
    $('#nav').innerHTML = navHtml('code');
  },
  flip() { DECK.flip = !DECK.flip; DECK.started = true; const fc = $('.fc'); if (fc) { fc.classList.toggle('flip', DECK.flip); render(true); } },
  card(el) {
    const id = DECK.queue[DECK.i]; const r = S.cards[id] || { box: 0, due: 0, lapses: 0, seen: 0 }; const now = dayNum(today()); r.seen++;
    if (el.dataset.v === 'know') { r.box = Math.min(6, r.box + 1); r.due = now + INTERVAL[r.box]; }
    else if (el.dataset.v === 'again') { if (r.box > 0 || r.seen > 1) r.lapses++; r.box = 0; r.due = now; DECK.queue.splice(Math.min(DECK.queue.length, DECK.i + 4), 0, id); }
    else { r.due = now + 1; }
    S.cards[id] = r; save(); DECK.i++; DECK.flip = false; DECK.started = true; render(true);
  },
  deckmode(el) { DECK.mode = el.dataset.v; DECK.started = true; buildQueue(); if (location.hash !== '#flashcards') location.hash = '#flashcards'; else render(true); },
  exstart() { const ms = [...document.querySelectorAll('[data-exm]')].filter(x => x.checked).map(x => x.dataset.exm); if (!ms.length) { toast('Pick at least one module'); return; } EXCFG.mods = ms.length === MODS.length ? [] : ms; examStart(); render(); },
  exgo(el) { saveExamInput(); EXAM.cur = +el.dataset.i; render(true); },
  exsubmit() { saveExamInput(); const un = EXAM.qs.filter(id => EXAM.ans[id] === undefined || EXAM.ans[id] === '').length; confirmBox(un ? 'You have ' + un + ' unanswered question(s). Submit anyway?' : 'Submit your exam for grading?', 'Submit', finishExam); },
  async exrun(el) { const code = editorValue(); EXAM.code[el.dataset.p] = code; const stdin = ($('#stdin')?.value || '').split('\n'); if (stdin.length === 1 && stdin[0] === '') stdin.length = 0; const cons = $('#cons'); cons.textContent = 'Running…'; const [res] = await runPy([{ code, stdin, pre: PMAP[el.dataset.p].setup || '', echo: true, fresh: true }]); cons.innerHTML = esc(res.out || '') + (res.err ? '<span class="e">' + esc('\n' + res.err) + '</span>' : ''); },
  exnew() { EXAM = null; render(); },
  exview(el) { const e = S.exams[+el.dataset.i]; EXAM = { done: true, items: e.items.map(it => Object.assign({}, it, { code: !!it.pid })), score: e.score, saved: +el.dataset.i }; render(); },
  resetall() { confirmBox('Delete all progress, answers, flashcard history and exams? This cannot be undone.', 'Delete everything', () => { const th = S.theme; S = blank(); S.theme = th; save(); render(); toast('Progress reset'); }); },
  playrun: async () => { const code = editorValue(); PLAY.code = code; const stdin = ($('#stdin')?.value || '').split('\n'); if (stdin.length === 1 && stdin[0] === '') stdin.length = 0; const cons = $('#cons'); cons.textContent = 'Running…'; const [res] = await runPy([{ code, stdin, echo: true, fresh: false }]); cons.innerHTML = esc(res.out || '') + (res.err ? '<span class="e">' + esc((res.out ? '\n' : '') + res.err) + '</span>' + errHelp(res) : '') + (!res.out && !res.err ? '<span style="opacity:.6">(no output)</span>' : ''); },
  playclose() { $('.modal.play')?.remove(); CM = null; }
};
function rerenderQ(id) {
  const el = document.getElementById('q-' + id); if (!el) return render(true);
  const q = QMAP[id]; const i = +(el.querySelector('.prose b')?.textContent || '1') - 1;
  const mode = EXAM && !EXAM.done ? 'exam' : EXAM && EXAM.done && location.hash === '#exam' ? 'review' : 'x';
  CB = CB || []; el.outerHTML = qHtml(q, i, mode);
}
function errHelp(r) {
  const tips = { NameError: 'A name is used before it was defined, or it is misspelled (Python is case-sensitive: `Print` is not `print`).', TypeError: 'An operation got the wrong type, e.g. adding a str and an int. Convert with int(), float() or str().', ValueError: 'The type is right but the value is not, e.g. int("abc").', IndexError: 'An index is outside the sequence. Valid indexes are 0 … len-1 (or -len … -1).', KeyError: 'That key is not in the dictionary. Use `in` or `.get()` to check first.', ZeroDivisionError: 'You divided by zero. Check the divisor first or use try/except (Module 9).', IndentationError: 'Indentation is wrong. Use 4 spaces for each block level.', SyntaxError: 'Python could not read the code: look for a missing colon, bracket or quote on the reported line.', EOFError: 'The program called input() more times than the lines you typed in the keyboard input box.', AttributeError: 'The object has no attribute or method with that name.', FileNotFoundError: 'The file does not exist in the current folder. Create it first (mode "w") or check the name.', Timeout: '' };
  const t = tips[r.etype]; return t ? '\n<span style="color:#ffd59a">Tip: ' + inline(t) + '</span>' : '';
}
const PLAY = { code: '', stdin: '' };
function openPlayground() {
  const m = document.createElement('div'); m.className = 'modal play';
  m.innerHTML = '<div style="max-width:900px;max-height:92vh;overflow:auto"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Python playground</h2><button class="btn sm" data-act="playclose">Close</button></div><p class="small muted">Edit and run freely. Files you create stay available until you reload the page.</p><div class="editor"><textarea id="ed" spellcheck="false" aria-label="Playground editor">' + esc(PLAY.code) + '</textarea></div><label class="fl" style="margin-top:8px">Keyboard input (one line per input() call)<textarea class="ta mono" id="stdin" rows="2">' + esc(PLAY.stdin) + '</textarea></label><div class="row" style="margin-top:8px"><button class="btn pri" data-act="playrun">Run</button></div><pre class="console" id="cons" style="margin-top:8px"></pre></div>';
  document.body.appendChild(m); mountEditor({ id: '__play' });
}

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const f = act[a.dataset.act]; if (!f) return;
  if (a.tagName !== 'A') e.preventDefault();
  f(a, undefined, e);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.pf) { PF[t.dataset.pf] = t.value; if (t.dataset.pf === 'm') PF.t = ''; render(true); }
  else if (t.dataset.cf) { CF[t.dataset.cf] = t.value; if (t.dataset.cf === 'm') CF.t = ''; render(true); }
  else if (t.dataset.deck) { DECK.m = t.value; DECK.started = true; buildQueue(); render(true); }
  else if (t.dataset.ex) { EXCFG[t.dataset.ex] = t.dataset.ex === 'diff' ? t.value : +t.value; }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset.qin) { QSTATE[t.dataset.qin] = Object.assign(QSTATE[t.dataset.qin] || {}, { v: t.value }); if (EXAM && !EXAM.done) EXAM.ans[t.dataset.qin] = t.value; } });
document.addEventListener('keydown', e => {
  if (location.hash === '#flashcards' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
    if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement?.classList.contains('btn')) return; e.preventDefault(); act.flip(); }
    if (DECK.flip && e.key === '1') act.card({ dataset: { v: 'again' } });
    if (DECK.flip && e.key === '2') act.card({ dataset: { v: 'later' } });
    if (DECK.flip && e.key === '3') act.card({ dataset: { v: 'know' } });
  }
  if (e.key === 'Escape') { $('.modal')?.remove(); }
});
window.addEventListener('beforeunload', () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } });
render();
setTimeout(() => { if (!PY.w) startWorker(); }, 1200);
window.__HUB = { MODS, QS, CARDS, PROBS, TOPICS, runPy, judge, hash };
}
