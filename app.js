import { SKILLS, SCENARIOS } from './data.js';

/* ---------- 保存 ---------- */
const KEY = 'kikuchikara.v1';
const DEFAULTS = { voice: true, rate: 1, guide: true };
const store = loadStore();

function loadStore() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* 保存が使えない環境でも動かす */ }
  return { history: Array.isArray(raw.history) ? raw.history : [], settings: { ...DEFAULTS, ...(raw.settings || {}) } };
}
function saveStore() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 無視 */ }
}

/* ---------- 小道具 ---------- */
const view = document.getElementById('view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const scn = (id) => SCENARIOS.find((s) => s.id === id);
const skill = (id) => SKILLS.find((s) => s.id === id);
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
const fmtDate = (d) => { const x = new Date(d); return `${x.getMonth() + 1}月${x.getDate()}日`; };
const best = (id) => store.history.filter((h) => h.scn === id).reduce((m, h) => Math.max(m, h.score), -1);
const AFTER_LABEL = { nod: '相槌', wait: '待つ', respond: '返すことば' };

function streak() {
  const days = new Set(store.history.map((h) => dayKey(h.date)));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function nextLesson() {
  return SCENARIOS.find((s) => best(s.id) < 0) || SCENARIOS[SCENARIOS.length - 1];
}
function minutes(s) {
  const ms = s.beats.reduce((t, b) => t + estMs(b.text, 1) + (b.after === 'respond' ? 6000 : 1800), 0);
  return Math.max(1, Math.round(ms / 60000));
}

/* ---------- 読み上げ ---------- */
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let jaVoice = null;
function pickVoice() {
  if (!canSpeak) return;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
  jaVoice = vs.find((v) => /natural|google|kyoko|o-ren|nanami/i.test(v.name)) || vs[0] || null;
}
if (canSpeak) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

function estMs(text, rate = store.settings.rate) {
  const pauses = (text.match(/[、。…]/g) || []).length;
  return Math.max(1200, (text.length * 150 + pauses * 120) / rate + 300);
}
function say(text) {
  if (!canSpeak || !store.settings.voice) return Promise.resolve();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text.replace(/…+/g, '、'));
    u.lang = 'ja-JP'; u.rate = store.settings.rate;
    if (jaVoice) u.voice = jaVoice;
    u.onend = u.onerror = () => res();
    setTimeout(res, estMs(text) * 1.8 + 1500); // 音声が終了を知らせてこない端末への保険
    speechSynthesis.speak(u);
  });
}
function hush() { if (canSpeak) speechSynthesis.cancel(); }

/* ---------- 画面の切り替え ---------- */
let session = null;

function route() {
  endSession();
  const [name, arg] = (location.hash.replace(/^#/, '') || 'home').split('/');
  const pages = { home: Home, skills: Skills, skill: SkillPage, play: Play, result: Result, log: Log, settings: Settings };
  const page = pages[name] || Home;
  const tab = { skill: 'skills', play: 'skills', result: 'log' }[name] || (pages[name] ? name : 'home');
  document.querySelectorAll('.nav a[data-tab]').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.body.classList.remove('playing');
  view.innerHTML = page(arg);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- ホーム ---------- */
function Home() {
  const n = store.history.length;
  const next = nextLesson();
  const avg = n ? Math.round(store.history.reduce((t, h) => t + h.score, 0) / n) : null;
  const hero = n === 0
    ? `<section class="hero">
        <h1>話し上手より、<br>聴き上手。</h1>
        <p>相手が「聴いてもらえた」と感じる6つの技術を、1回1分から練習できます。まずは後輩の相談を聴いてみましょう。</p>
        <a class="btn" href="#play/intro">1分、聴いてみる</a>
      </section>`
    : `<section class="hero">
        <p class="eyebrow" style="color:inherit;opacity:.8">つぎの練習</p>
        <h1>${esc(next.title)}</h1>
        <p>${esc(skill(next.skill).name)} ・ 約${minutes(next)}分</p>
        <a class="btn" href="#play/${next.id}">はじめる</a>
      </section>`;
  return `${hero}
    <section class="stats" aria-label="これまでの練習">
      <div class="stat"><b>${streak()}</b><span>日つづけて</span></div>
      <div class="stat"><b>${n}</b><span>回の練習</span></div>
      <div class="stat"><b>${avg ?? '–'}</b><span>平均点</span></div>
    </section>
    <section class="stack">
      <h2>傾聴の6つの技術</h2>
      <p class="muted">上から順に進むと、少しずつ深く聴けるようになります。</p>
      ${ladder()}
    </section>`;
}

function ladder() {
  return `<ol class="ladder">${SKILLS.map((k) => {
    const ls = SCENARIOS.filter((s) => s.skill === k.id);
    const done = ls.filter((s) => best(s.id) >= 0).length;
    return `<li><a href="#skill/${k.id}" class="${done === ls.length ? 'full' : ''}">
      <span class="no">${k.no}</span>
      <span><strong>${esc(k.name)}</strong><small>${esc(k.tagline)}</small></span>
      <span class="prog">${done}/${ls.length}</span>
    </a></li>`;
  }).join('')}</ol>`;
}

function Skills() {
  return `<header class="stack"><h1>練習</h1><p class="muted">技術をえらんで、説明を読んでから練習します。</p></header>${ladder()}`;
}

function SkillPage(id) {
  const k = skill(id);
  if (!k) return Skills();
  const ls = SCENARIOS.filter((s) => s.skill === id);
  return `<a class="back" href="#skills">‹ 練習の一覧</a>
    <header class="stack">
      <p class="eyebrow">技術 ${k.no} / 6</p>
      <h1>${esc(k.name)}</h1>
      <p>${esc(k.body)}</p>
    </header>
    <section class="stack">
      <h2>使えることば</h2>
      <ul class="phrases">${k.phrases.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    </section>
    <p class="pitfall"><strong>やりがちなこと：</strong>${esc(k.pitfall)}</p>
    <section class="stack">
      <h2>練習する</h2>
      <ul class="lessons">${ls.map(lessonRow).join('')}</ul>
    </section>`;
}
function lessonRow(s) {
  const b = best(s.id);
  return `<li><a href="#play/${s.id}">
    <span><strong>${esc(s.title)}</strong><small>${esc(s.scene)} ・ 約${minutes(s)}分</small></span>
    ${b >= 0 ? `<span class="score">${b}</span>` : '<span class="pill">未挑戦</span>'}
  </a></li>`;
}

/* ---------- 練習前 ---------- */
function Play(id) {
  const s = scn(id);
  if (!s) return Skills();
  const kinds = new Set(s.beats.map((b) => b.after));
  const k = skill(s.skill);
  return `<a class="back" href="#skill/${s.skill}">‹ ${esc(k.name)}</a>
    <header class="stack">
      <p class="eyebrow">${esc(s.scene)} ・ 約${minutes(s)}分</p>
      <h1>${esc(s.title)}</h1>
      <p>${esc(s.lead)}</p>
    </header>
    <section class="card stack">
      <h2>やること</h2>
      <ul class="howto">
        ${kinds.has('nod') ? '<li><span class="dot nod"></span><span><strong>相槌</strong>：文が終わったら、まるいボタンを1回押す。</span></li>' : ''}
        ${kinds.has('wait') ? '<li><span class="dot wait"></span><span><strong>待つ</strong>：相手が黙って考えている間は、押さない。</span></li>' : ''}
        ${kinds.has('respond') ? '<li><span class="dot resp"></span><span><strong>返すことば</strong>：3つの中から、いちばん合うものをえらぶ。</span></li>' : ''}
      </ul>
    </section>
    <section class="card stack">
      <label class="switch"><span><strong>ガイドを表示</strong><br><span class="muted">押すところ、待つところを色で知らせます。</span></span>
        <input type="checkbox" id="opt-guide" ${store.settings.guide ? 'checked' : ''}></label>
      <label class="switch"><span><strong>音声で読み上げ</strong><br><span class="muted">${canSpeak ? 'オフにすると、文字だけで練習できます。' : 'この端末では読み上げが使えません。文字で練習します。'}</span></span>
        <input type="checkbox" id="opt-voice" ${store.settings.voice && canSpeak ? 'checked' : ''} ${canSpeak ? '' : 'disabled'}></label>
    </section>
    <button class="btn block" data-action="start" data-id="${s.id}">練習をはじめる</button>`;
}

/* ---------- 練習中 ---------- */
const NOD_WINDOW = 1900;   // 文の終わりから、相槌を受けつける時間
const EARLY_OK = 350;      // 文の終わりより少し早くても、かぶせ扱いにしない幅
const WAIT_LEN = 2800;     // 相手が考えこむ時間

function startSession(id) {
  const s = scn(id);
  session = { scn: s, guide: store.settings.guide, phase: 'idle', log: [], interrupts: 0, dead: false, timers: new Set(), tapResolve: null };
  document.body.classList.add('playing');
  view.innerHTML = `<div class="session">
    <div class="session-top">
      <div class="progress" role="progressbar" aria-label="進み具合" aria-valuemin="0" aria-valuemax="${s.beats.length}" aria-valuenow="0"><i id="bar"></i></div>
      <button class="quit" data-action="quit">やめる</button>
    </div>
    <div class="speaker"><span class="avatar">${esc(s.speaker[0])}</span><span><strong>${esc(s.speaker)}</strong><small>${esc(s.role)}</small></span></div>
    <div class="bubble" id="bubble" aria-live="polite"></div>
    <div class="stage" id="stage">
      <div class="feedback" id="feedback" aria-live="polite"></div>
      <div class="cue" id="cue"></div>
      <button class="tap" id="tap" data-action="tap">相槌<small>スペースキーでも</small></button>
    </div>
  </div>`;
  window.scrollTo(0, 0);
  runSession(session);
}

function endSession() {
  if (!session) return;
  session.dead = true;
  session.timers.forEach(clearTimeout);
  session = null;
  hush();
}

function sleep(ms, s) {
  return new Promise((res) => { const t = setTimeout(() => { s.timers.delete(t); res(); }, ms); s.timers.add(t); });
}
function waitTap(ms, s) {
  return new Promise((res) => {
    const t = setTimeout(() => { s.tapResolve = null; res(null); }, ms);
    s.timers.add(t);
    const opened = performance.now();
    s.tapResolve = () => { clearTimeout(t); s.tapResolve = null; res(Math.round(performance.now() - opened)); };
  });
}
function feedback(text, good) {
  const el = document.getElementById('feedback');
  if (el) el.innerHTML = text ? `<span class="chip ${good ? 'good' : 'bad'}">${esc(text)}</span>` : '';
}
function cue(s, mode) {
  const tap = document.getElementById('tap'), c = document.getElementById('cue');
  if (!tap) return;
  tap.classList.remove('now', 'hold');
  c.textContent = '';
  if (!s.guide) return;
  if (mode === 'nod') { tap.classList.add('now'); c.textContent = 'いま、相槌'; }
  if (mode === 'wait') { tap.classList.add('hold'); c.textContent = 'ここは待つ'; }
}

async function runSession(s) {
  const { beats } = s.scn;
  const bubble = document.getElementById('bubble');
  const bar = document.getElementById('bar');
  await sleep(600, s);
  for (let i = 0; i < beats.length; i++) {
    if (s.dead) return;
    const b = beats[i];
    const est = estMs(b.text);
    Object.assign(s, { beat: b, phase: 'speak', speakStart: performance.now(), est, early: false, cut: false });
    cue(s, null);
    bubble.innerHTML = `<span class="line run" style="animation-duration:${Math.round(est)}ms">${esc(b.text)}</span>`;
    await Promise.all([sleep(est, s), say(b.text)]);
    if (s.dead) return;
    bubble.firstElementChild.classList.add('full');

    if (b.after === 'nod') {
      let ms = s.early ? 0 : null;
      if (!s.early) {
        s.phase = 'nod'; cue(s, 'nod');
        ms = await waitTap(NOD_WINDOW, s);
        if (s.dead) return;
        cue(s, null);
        feedback(ms === null ? 'ここで一言ほしかった' : 'いいタイミング', ms !== null);
      }
      s.log.push({ i, kind: 'nod', ok: ms !== null, cut: s.cut });
      s.phase = 'gap';
      await sleep(ms === null ? 500 : 650, s);
    } else if (b.after === 'wait') {
      let tapped = s.early;
      if (!tapped) {
        s.phase = 'wait'; cue(s, 'wait');
        bubble.insertAdjacentHTML('beforeend', '<span class="thinking" aria-label="考えている"><i></i><i></i><i></i></span>');
        tapped = (await waitTap(WAIT_LEN, s)) !== null;
        if (s.dead) return;
        cue(s, null);
      }
      feedback(tapped ? '待てずに口をはさんだ' : 'よく待てました', !tapped);
      s.log.push({ i, kind: 'wait', ok: !tapped, cut: s.cut });
      s.phase = 'gap';
      await sleep(700, s);
    } else {
      s.phase = 'respond'; feedback('');
      const pick = await choose(b, s);
      if (s.dead) return;
      s.log.push({ i, kind: 'respond', ok: pick.ok, picked: pick.t, cut: s.cut });
      restoreStage();
    }
    bar.style.width = `${((i + 1) / beats.length) * 100}%`;
    bar.parentElement.setAttribute('aria-valuenow', i + 1);
  }
  finish(s);
}

function choose(b, s) {
  const stage = document.getElementById('stage');
  const opts = b.options.map((o) => ({ o, r: Math.random() })).sort((x, y) => x.r - y.r).map((x) => x.o);
  stage.innerHTML = `<div class="choices">
    <h3>${esc(b.prompt)}</h3>
    ${opts.map((o, n) => `<button class="choice" data-action="pick" data-n="${n}">${esc(o.t)}</button>`).join('')}
    <div id="why"></div>
  </div>`;
  return new Promise((res) => {
    s.pick = (n) => {
      const o = opts[n];
      s.pick = null;
      stage.querySelectorAll('.choice').forEach((el, k) => {
        el.disabled = true;
        if (opts[k].ok) el.classList.add('right');
        else if (k === n) el.classList.add('wrong');
      });
      document.getElementById('why').innerHTML = `<div class="stack"><p class="why"><strong>${o.ok ? 'いい返しです。' : 'ここは惜しい。'}</strong>${esc(o.why)}</p>
        <button class="btn block" data-action="next">つづきを聴く</button></div>`;
      s.next = () => { s.next = null; res(o); };
      document.querySelector('[data-action="next"]').focus();
    };
  });
}
function restoreStage() {
  document.getElementById('stage').innerHTML = `<div class="feedback" id="feedback" aria-live="polite"></div>
    <div class="cue" id="cue"></div>
    <button class="tap" id="tap" data-action="tap">相槌<small>スペースキーでも</small></button>`;
}

function onTap() {
  const s = session;
  if (!s) return;
  const tap = document.getElementById('tap');
  if (tap) { tap.classList.add('pressed'); setTimeout(() => tap.classList.remove('pressed'), 120); }
  if (s.phase === 'nod' || s.phase === 'wait') { s.tapResolve?.(); return; }
  if (s.phase !== 'speak') return;
  const nearEnd = performance.now() - s.speakStart > s.est - EARLY_OK;
  if (nearEnd) {
    if (s.early) return;
    if (s.beat.after === 'nod') { s.early = true; feedback('いいタイミング', true); }
    else if (s.beat.after === 'wait') { s.early = true; }
    return;
  }
  if (!s.cut) { s.cut = true; s.interrupts++; }
  feedback('話にかぶってしまった', false);
}

function finish(s) {
  const count = (kind) => { const xs = s.log.filter((l) => l.kind === kind); return [xs.filter((l) => l.ok).length, xs.length]; };
  const parts = { nod: count('nod'), wait: count('wait'), respond: count('respond') };
  const total = s.log.length;
  const got = s.log.filter((l) => l.ok).length;
  const penalty = Math.min(20, s.interrupts * 5);
  const rec = {
    id: Date.now().toString(36), scn: s.scn.id, date: new Date().toISOString(),
    score: Math.max(0, Math.round((got / total) * 100) - penalty),
    parts, interrupts: s.interrupts, log: s.log
  };
  store.history.push(rec);
  if (store.history.length > 200) store.history.shift();
  saveStore();
  location.hash = `result/${rec.id}`;
}

/* ---------- 結果 ---------- */
function Result(id) {
  const r = store.history.find((h) => h.id === id);
  if (!r) return Log();
  const s = scn(r.scn);
  if (!s) return Log();
  const head = r.score >= 85 ? 'しっかり聴けています' : r.score >= 60 ? 'いい調子です' : 'ここから伸びます';
  const rows = ['nod', 'wait', 'respond'].filter((k) => r.parts[k][1] > 0).map((k) => {
    const [a, b] = r.parts[k];
    return `<li><span>${AFTER_LABEL[k]}</span><b>${a} / ${b}</b><span class="meter"><i style="width:${(a / b) * 100}%"></i></span></li>`;
  }).join('');
  const idx = SCENARIOS.indexOf(s);
  const next = SCENARIOS[idx + 1];
  return `<header class="stack"><p class="eyebrow">${esc(s.scene)} ・ ${fmtDate(r.date)}</p><h1>${esc(s.title)}</h1></header>
    <section class="card score-card">
      <div class="big">${r.score}<small>点</small></div>
      <h2>${head}</h2>
      <p class="muted">${esc(tip(r))}</p>
    </section>
    <section class="card stack">
      <h2>内訳</h2>
      <ul class="parts">${rows}
        <li><span>話にかぶせた回数</span><b>${r.interrupts}回</b>${r.interrupts ? `<span class="muted" style="grid-column:1/-1">1回につき5点引いています（最大20点）。</span>` : ''}</li>
      </ul>
    </section>
    <section class="card stack">
      <h2>ふりかえり</h2>
      <ol class="review">${r.log.map((l) => reviewRow(l, s)).join('')}</ol>
    </section>
    <div class="actions">
      ${next ? `<a class="btn" href="#play/${next.id}">つぎへ：${esc(next.title)}</a>` : ''}
      <a class="btn ghost" href="#play/${s.id}">もう一度</a>
      <button class="btn ghost" data-action="share" data-id="${r.id}">結果を共有</button>
    </div>
    <p class="muted" id="share-note" aria-live="polite"></p>`;
}
function tip(r) {
  if (r.interrupts >= 2) return '文が終わるまで待ってから、ひと呼吸おいて返してみましょう。';
  const weak = ['wait', 'respond', 'nod'].find((k) => r.parts[k][1] > 0 && r.parts[k][0] < r.parts[k][1]);
  if (weak === 'wait') return '相手が黙ったら、心の中で3つ数えてみましょう。';
  if (weak === 'respond') return '返す前に「これは助言になっていないか」を確かめてみましょう。';
  if (weak === 'nod') return '文の終わりを聞き取ったら、すぐに短く返してみましょう。';
  return 'この調子で、次の技術に進みましょう。';
}
function reviewRow(l, s) {
  const b = s.beats[l.i];
  let note;
  if (l.kind === 'nod') note = l.ok ? '相槌を打てました。' : '相槌がありませんでした。';
  else if (l.kind === 'wait') note = l.ok ? '黙って待てました。' : '考えている途中で口をはさみました。';
  else {
    const right = b.options.find((o) => o.ok);
    const mine = b.options.find((o) => o.t === l.picked);
    note = l.ok ? `えらんだ返し：「${esc(right.t)}」` : `えらんだ返し：「${esc(l.picked)}」<br>${esc(mine?.why || '')}<br>おすすめ：「${esc(right.t)}」`;
  }
  return `<li><span class="mark ${l.ok ? 'ok' : 'ng'}" aria-label="${l.ok ? 'できた' : 'できなかった'}">${l.ok ? '○' : '×'}</span>
    <span><q>${esc(b.text)}</q><small>${note}${l.cut ? '（途中でかぶせた）' : ''}</small></span></li>`;
}

/* ---------- 記録 ---------- */
function Log() {
  const h = store.history;
  if (!h.length) {
    return `<header><h1>記録</h1></header>
      <section class="card empty"><p>まだ記録がありません。<br>最初の練習は1分で終わります。</p><a class="btn" href="#play/intro">1分、聴いてみる</a></section>`;
  }
  const recent = h.slice(-12);
  return `<header class="stack"><h1>記録</h1><p class="muted">${h.length}回の練習 ・ ${streak()}日つづけて</p></header>
    <section class="card stack">
      <h2>最近の点数</h2>
      <div class="chart" role="img" aria-label="最近${recent.length}回の点数">${recent.map((r) => `<div>${r.score}<i style="height:${r.score}%"></i></div>`).join('')}</div>
    </section>
    <section class="card stack">
      <h2>履歴</h2>
      <ul class="history">${h.slice().reverse().slice(0, 50).map((r) => {
        const s = scn(r.scn);
        return `<li><a href="#result/${r.id}"><span><strong>${esc(s ? s.title : '練習')}</strong><br><span class="muted">${fmtDate(r.date)}</span></span><b>${r.score}</b></a></li>`;
      }).join('')}</ul>
    </section>`;
}

/* ---------- 設定 ---------- */
function Settings() {
  const st = store.settings;
  return `<header><h1>設定</h1></header>
    <section class="card stack">
      <h2>音声</h2>
      <label class="switch"><span><strong>音声で読み上げ</strong>${canSpeak ? '' : '<br><span class="muted">この端末では使えません。</span>'}</span>
        <input type="checkbox" id="set-voice" ${st.voice && canSpeak ? 'checked' : ''} ${canSpeak ? '' : 'disabled'}></label>
      <label class="switch"><span><strong>話す速さ</strong></span>
        <select id="set-rate">
          <option value="0.85" ${st.rate === 0.85 ? 'selected' : ''}>ゆっくり</option>
          <option value="1" ${st.rate === 1 ? 'selected' : ''}>ふつう</option>
          <option value="1.15" ${st.rate === 1.15 ? 'selected' : ''}>はやめ</option>
        </select></label>
      <button class="btn ghost" data-action="voice-test" ${canSpeak ? '' : 'disabled'}>音声をためす</button>
    </section>
    <section class="card stack">
      <h2>練習</h2>
      <label class="switch"><span><strong>ガイドを表示</strong><br><span class="muted">押すところ、待つところを色で知らせます。慣れたらオフに。</span></span>
        <input type="checkbox" id="set-guide" ${st.guide ? 'checked' : ''}></label>
    </section>
    <section class="card stack">
      <h2>データ</h2>
      <p class="muted">練習の記録は、この端末のブラウザの中だけに保存されます。マイクは使わず、外部への送信もありません。</p>
      <div id="wipe"><button class="btn ghost" data-action="wipe-ask">記録をすべて消す</button></div>
    </section>`;
}

/* ---------- 操作 ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'start') {
    store.settings.guide = document.getElementById('opt-guide').checked;
    if (canSpeak) store.settings.voice = document.getElementById('opt-voice').checked;
    saveStore();
    startSession(el.dataset.id);
  } else if (a === 'tap') onTap();
  else if (a === 'pick') session?.pick?.(Number(el.dataset.n));
  else if (a === 'next') session?.next?.();
  else if (a === 'quit') { const id = session?.scn.id; endSession(); location.hash = `play/${id}`; route(); }
  else if (a === 'share') share(el.dataset.id);
  else if (a === 'voice-test') { hush(); say('こんにちは。今日は少し、話を聞いてもらえますか。'); }
  else if (a === 'wipe-ask') {
    document.getElementById('wipe').innerHTML = `<p><strong>${store.history.length}回分の記録を消します。元に戻せません。</strong></p>
      <div class="actions"><button class="btn danger" data-action="wipe-do">消す</button><button class="btn ghost" data-action="wipe-cancel">やめる</button></div>`;
  } else if (a === 'wipe-do') { store.history = []; saveStore(); route(); }
  else if (a === 'wipe-cancel') route();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'set-voice') store.settings.voice = t.checked;
  else if (t.id === 'set-guide') store.settings.guide = t.checked;
  else if (t.id === 'set-rate') store.settings.rate = Number(t.value);
  else return;
  saveStore();
});
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || !session || e.repeat) return;
  if (session.phase === 'respond') return; // 選択肢のボタン操作をじゃましない
  e.preventDefault();
  onTap();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && session) { const id = session.scn.id; endSession(); location.hash = `play/${id}`; route(); }
});

async function share(id) {
  const r = store.history.find((h) => h.id === id);
  const s = r && scn(r.scn);
  if (!s) return;
  const text = `傾聴トレーニング「${s.title}」で${r.score}点でした。`;
  const url = location.origin + location.pathname;
  const note = document.getElementById('share-note');
  try {
    if (navigator.share) { await navigator.share({ text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`);
    note.textContent = '結果の文章をコピーしました。';
  } catch (err) {
    if (err?.name !== 'AbortError') note.textContent = `${text} ${url}`;
  }
}

route();
