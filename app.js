import { SKILLS, SCENARIOS, PURPOSES, TITLES, PASS } from './data.js';
import { mimi } from './mascot.js';

/* ---------- 保存 ---------- */
const KEY = 'kikuchikara.v1';
const DEFAULTS = { voice: true, rate: 1, guide: true };
const store = loadStore();

function loadStore() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* 保存が使えない環境でも動かす */ }
  const history = Array.isArray(raw.history) ? raw.history : [];
  return {
    history,
    settings: { ...DEFAULTS, ...(raw.settings || {}) },
    onboarded: raw.onboarded ?? history.length > 0,
    purpose: raw.purpose || null
  };
}
function saveStore() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 無視 */ }
}

/* ---------- 小道具 ---------- */
const view = document.getElementById('view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const scn = (id) => SCENARIOS.find((s) => s.id === id);
const skill = (id) => SKILLS.find((s) => s.id === id);
const purposeOf = () => PURPOSES.find((p) => p.id === store.purpose) || null;
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
const fmtDate = (d) => { const x = new Date(d); return `${x.getMonth() + 1}月${x.getDate()}日`; };
const best = (id) => store.history.filter((h) => h.scn === id).reduce((m, h) => Math.max(m, h.score), -1);
const clearedSkill = (id) => SCENARIOS.filter((s) => s.skill === id).every((s) => best(s.id) >= PASS);
const clearedCount = () => SKILLS.filter((k) => clearedSkill(k.id)).length;
const practicedToday = () => store.history.some((h) => dayKey(h.date) === dayKey(new Date()));
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* 振動がない端末 */ } };
const AFTER_LABEL = { nod: '相槌', wait: '待つ', respond: '返すことば' };

function coach(html, mood = 'normal', size = 56, cls = '') {
  return `<div class="coach ${cls}">${mimi(mood, size)}<p class="coach-bubble">${html}</p></div>`;
}
function streak() {
  const days = new Set(store.history.map((h) => dayKey(h.date)));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function nextLesson() {
  const p = purposeOf();
  for (const k of SKILLS) {
    const left = SCENARIOS.filter((s) => s.skill === k.id && best(s.id) < PASS);
    if (left.length) return left.find((s) => p?.scenes.includes(s.scene)) || left[0];
  }
  return SCENARIOS[SCENARIOS.length - 1];
}
function minutes(s) {
  const ms = s.beats.reduce((t, b) => t + estMs(b.text, 1) + (b.after === 'respond' ? 6000 : 1800), 0);
  return Math.max(1, Math.round(ms / 60000));
}
function pressAnim(el) {
  el.classList.add('pressed');
  setTimeout(() => el.classList.remove('pressed'), 120);
}

/* ---------- 読み上げ ---------- */
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let jaVoice = null;
let speechUnlocked = false;
function pickVoice() {
  if (!canSpeak) return;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('ja'));
  jaVoice = vs.find((v) => /natural|google|kyoko|o-ren|nanami/i.test(v.name)) || vs[0] || null;
}
if (canSpeak) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

// iPhone の Safari は、タップの瞬間に一度しゃべらせないと、その後の読み上げを止めてしまう
function unlockSpeech() {
  if (!canSpeak || speechUnlocked || !store.settings.voice) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0; u.lang = 'ja-JP';
    speechSynthesis.speak(u);
    speechUnlocked = true;
  } catch { /* 無視 */ }
}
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
    setTimeout(res, estMs(text) * 1.8 + 1500); // 終了を知らせてこない端末への保険
    speechSynthesis.resume?.(); // Android の Chrome で止まったままになるのを防ぐ
    speechSynthesis.speak(u);
  });
}
function hush() { if (canSpeak) speechSynthesis.cancel(); }

/* ---------- 画面を消さない ---------- */
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* 対応していない端末 */ }
}

/* ---------- 画面の切り替え ---------- */
let session = null;
let notice = '';
const ob = { step: 0, demo: null };

function route() {
  endSession();
  stopDemo();
  let [name, arg] = (location.hash.replace(/^#/, '') || 'home').split('/');
  if (!store.onboarded && name === 'home') name = 'welcome';
  const pages = { home: Home, welcome: Welcome, skills: Skills, skill: SkillPage, play: Play, result: Result, log: Log, settings: Settings };
  const page = pages[name] || Home;
  const tab = { skill: 'skills', play: 'skills', result: 'log' }[name] || (pages[name] ? name : 'home');
  document.querySelectorAll('.nav a[data-tab]').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (name === 'welcome' && arg) ob.step = Math.min(OB_STEPS - 1, Math.max(0, Number(arg) || 0));
  document.body.classList.toggle('focus', name === 'welcome');
  view.innerHTML = page(arg);
  if (name === 'welcome') mountWelcome();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- はじめてのチュートリアル ---------- */
const OB_STEPS = 5;
const DEMO_LINES = ['先輩、ちょっといいですか。', '少し、相談したいことがあって。'];

function Welcome() {
  const dots = `<div class="ob-dots" aria-label="${ob.step + 1} / ${OB_STEPS}">${Array.from({ length: OB_STEPS }, (_, i) => `<i class="${i <= ob.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const top = `<div class="ob-top">${ob.step > 0 ? '<button class="quit" data-action="ob-back">‹ もどる</button>' : '<span></span>'}${dots}${ob.step < OB_STEPS - 1 ? '<button class="quit" data-action="ob-skip">スキップ</button>' : '<span></span>'}</div>`;
  const first = nextLesson();
  const p = purposeOf();
  const steps = [
    () => `<div class="ob-hero">${mimi('wave', 140)}</div>
      <div class="stack ob-text">
        <h1>はじめまして、ミミです。</h1>
        <p>耳が大きいのが自慢のうさぎです。ここでは、人の話を「聴く」練習を、わたしといっしょにします。</p>
        <p class="muted">1回1分から。登録はいりません。</p>
      </div>
      <button class="btn block" data-action="ob-next">よろしくね</button>`,
    () => `<div class="stack ob-text">
        <p class="eyebrow">ゴール</p>
        <h1>「この人になら話せる」と思われる聴き手に。</h1>
        <p>傾聴には6つの技術があります。ひとつずつ練習して、${PASS}点以上でクリア。6つそろうと「聴き上手」の称号です。</p>
      </div>
      <ol class="ob-path">
        ${SKILLS.map((k) => `<li><span class="no">${k.no}</span><span><strong>${esc(k.name)}</strong><small>${esc(k.tagline)}</small></span></li>`).join('')}
        <li class="goal"><span class="no">★</span><span><strong>聴き上手</strong><small>ゴール</small></span></li>
      </ol>
      <button class="btn block" data-action="ob-next">わかった</button>`,
    () => `<div id="ob-coach">${coach('相手の話が区切れたら、ボタンが黄色く光ります。そこで1回押してみて。', 'normal', 56)}</div>
      <div class="stack ob-text">
        <p class="eyebrow">練習でやること</p>
        <h1>光ったら、押す。</h1>
      </div>
      <div class="ob-demo">
        <div class="bubble" id="ob-line" aria-live="polite"></div>
        <button class="tap" id="ob-tap" data-action="ob-tap">相槌<small>スペースキーでも</small></button>
      </div>
      <ul class="howto">
        <li><span class="dot nod"></span><span><strong>相槌</strong>：光ったら1回押す。</span></li>
        <li><span class="dot wait"></span><span><strong>待つ</strong>：相手が考えこんでいる間は、押さない。</span></li>
        <li><span class="dot resp"></span><span><strong>返すことば</strong>：3つの中から、合うものをえらぶ。</span></li>
      </ul>
      <button class="btn block" data-action="ob-next" id="ob-go" disabled>つぎへ</button>`,
    () => `${coach('聴く力を、どんな場面で役立てたいですか？', 'think', 56)}
      <div class="stack ob-text"><h1>どこで役立てたい？</h1><p class="muted">あとから設定で変えられます。</p></div>
      <div class="choices">${PURPOSES.map((x) => `<button class="choice ${store.purpose === x.id ? 'right' : ''}" data-action="ob-purpose" data-id="${x.id}">${esc(x.label)}</button>`).join('')}</div>`,
    () => `<div class="ob-hero">${mimi('cheer', 120)}</div>
      <div class="stack ob-text">
        <h1>準備ができました。</h1>
        <p>${esc(p ? p.msg : PURPOSES[PURPOSES.length - 1].msg)}</p>
        <p class="muted">最初の練習は「${esc(first.title)}」。約${minutes(first)}分です。</p>
      </div>
      <div class="stack">
        <a class="btn block" href="#play/${first.id}" data-action="ob-done">1分、聴いてみる</a>
        <a class="btn ghost block" href="#home" data-action="ob-done">ホームを見る</a>
      </div>`
  ];
  return `<div class="ob">${top}<div class="ob-body" tabindex="-1">${steps[ob.step]()}</div></div>`;
}
function renderWelcome() {
  stopDemo();
  view.innerHTML = Welcome();
  mountWelcome();
  window.scrollTo(0, 0);
  view.querySelector('.ob-body')?.focus({ preventScroll: true });
}
function mountWelcome() {
  if (ob.step === 2) { ob.demo = { n: 0, phase: 'idle', t: null }; ob.demo.t = setTimeout(demoLine, 600); }
}
function stopDemo() {
  if (ob.demo) { clearTimeout(ob.demo.t); ob.demo = null; }
}
function obCoach(html, mood) {
  const el = document.getElementById('ob-coach');
  if (el) el.innerHTML = coach(html, mood, 56);
}
function demoLine() {
  const d = ob.demo, line = document.getElementById('ob-line'), tap = document.getElementById('ob-tap');
  if (!d || !line) return;
  const text = DEMO_LINES[d.n % DEMO_LINES.length];
  d.phase = 'speak';
  tap.classList.remove('now');
  line.innerHTML = `<span class="line run" style="animation-duration:1600ms">${esc(text)}</span>`;
  say(text);
  d.t = setTimeout(() => {
    d.phase = 'now'; tap.classList.add('now');
    d.t = setTimeout(() => {
      d.phase = 'miss'; tap.classList.remove('now');
      obCoach('光っている間に、1回押してみてね。もう一度いきます。', 'normal');
      d.n++; d.t = setTimeout(demoLine, 1400);
    }, 2400);
  }, 1700);
}
function demoTap() {
  const d = ob.demo, tap = document.getElementById('ob-tap');
  if (!d || !tap) return;
  pressAnim(tap);
  if (d.phase === 'now') {
    clearTimeout(d.t);
    d.phase = 'done';
    tap.classList.remove('now');
    buzz(15);
    obCoach('<strong>そう、その感じ！</strong> 話の区切りで短く返すと、相手は安心して話をつづけられます。', 'happy');
    document.getElementById('ob-go').disabled = false;
  } else if (d.phase === 'speak') {
    obCoach('まだ話の途中です。光るまで、待ってみて。', 'think');
  }
}

/* ---------- ホーム ---------- */
function Home() {
  const n = store.history.length;
  const next = nextLesson();
  const k = clearedCount();
  const avg = n ? Math.round(store.history.reduce((t, h) => t + h.score, 0) / n) : null;
  const [msg, mood] = homeMessage(n, k);
  return `${coach(msg, mood, 60, 'home-coach')}
    <section class="hero">
      <p class="eyebrow">${n ? 'つぎの練習' : 'はじめの1回'}</p>
      <h1>${esc(next.title)}</h1>
      <p>${esc(skill(next.skill).no)}. ${esc(skill(next.skill).name)} ・ 約${minutes(next)}分</p>
      <a class="btn" href="#play/${next.id}">${n ? 'はじめる' : '1分、聴いてみる'}</a>
    </section>
    <section class="card goal" aria-label="ゴールまでの進み具合">
      <div class="goal-head">
        <span><small>いまの称号</small><strong>${esc(TITLES[k])}</strong></span>
        <span class="muted">${k < SKILLS.length ? `聴き上手まで あと${SKILLS.length - k}技術` : 'ゴール達成！'}</span>
      </div>
      <div class="segs">${SKILLS.map((s) => `<i class="${clearedSkill(s.id) ? 'on' : ''}" title="${esc(s.name)}"></i>`).join('')}</div>
    </section>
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
function homeMessage(n, k) {
  const p = purposeOf();
  if (n === 0) return ['はじめまして、ミミです。まずは1分、後輩の相談を聴いてみましょう。光ったら押すだけです。', 'wave'];
  if (k === SKILLS.length) return ['6つの技術をすべてクリアしました！ ここからは通し練習で、点数を磨いていきましょう。', 'cheer'];
  if (practicedToday()) return [`今日も練習できましたね。${streak() > 1 ? `${streak()}日つづいています。` : ''}つづけることが、いちばんの近道です。`, 'happy'];
  if (streak() > 0) return [`${streak()}日つづいています。今日も1分、やってみましょう。`, 'normal'];
  if (p && n < 3) return [esc(p.msg), 'normal'];
  return ['おかえりなさい。今日も1分だけ、聴く練習をしましょう。', 'normal'];
}

function ladder() {
  const p = purposeOf();
  return `<ol class="ladder">${SKILLS.map((k) => {
    const ls = SCENARIOS.filter((s) => s.skill === k.id);
    const passed = ls.filter((s) => best(s.id) >= PASS).length;
    const done = passed === ls.length;
    const right = done ? '<span class="pill done">クリア</span>'
      : p?.focus === k.id ? '<span class="pill">おすすめ</span>'
      : `<span class="prog">${passed}/${ls.length}</span>`;
    return `<li><a href="#skill/${k.id}" class="${done ? 'full' : ''}">
      <span class="no">${done ? '✓' : k.no}</span>
      <span><strong>${esc(k.name)}</strong><small>${esc(k.tagline)}</small></span>
      ${right}
    </a></li>`;
  }).join('')}</ol>`;
}

function Skills() {
  return `<header class="stack"><h1>練習</h1><p class="muted">技術をえらんで、説明を読んでから練習します。${PASS}点以上でクリアです。</p></header>${ladder()}`;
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
      <ul class="phrases">${k.phrases.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </section>
    ${coach(`<strong>やりがちなこと：</strong>${esc(k.pitfall)}`, 'think', 48, 'warn')}
    <section class="stack">
      <h2>練習する</h2>
      <ul class="lessons">${ls.map(lessonRow).join('')}</ul>
    </section>`;
}
function lessonRow(s) {
  const b = best(s.id);
  const right = b < 0 ? '<span class="pill">未挑戦</span>' : `<span class="score ${b >= PASS ? '' : 'low'}">${b}<small>点</small></span>`;
  return `<li><a href="#play/${s.id}">
    <span><strong>${esc(s.title)}</strong><small>${esc(s.scene)} ・ 約${minutes(s)}分</small></span>${right}
  </a></li>`;
}

/* ---------- 練習前 ---------- */
function Play(id) {
  const s = scn(id);
  if (!s) return Skills();
  const kinds = new Set(s.beats.map((b) => b.after));
  const k = skill(s.skill);
  const note = notice; notice = '';
  return `<a class="back" href="#skill/${s.skill}">‹ ${esc(k.name)}</a>
    ${note ? coach(esc(note), 'think', 44, 'warn') : ''}
    <header class="stack">
      <p class="eyebrow">${esc(s.scene)} ・ 約${minutes(s)}分</p>
      <h1>${esc(s.title)}</h1>
      <p>${esc(s.lead)}</p>
    </header>
    <section class="card stack">
      <h2>やること</h2>
      <ul class="howto">
        ${kinds.has('nod') ? '<li><span class="dot nod"></span><span><strong>相槌</strong>：ボタンが光ったら、1回押す。</span></li>' : ''}
        ${kinds.has('wait') ? '<li><span class="dot wait"></span><span><strong>待つ</strong>：相手が黙って考えている間は、押さない。</span></li>' : ''}
        ${kinds.has('respond') ? '<li><span class="dot resp"></span><span><strong>返すことば</strong>：3つの中から、いちばん合うものをえらぶ。</span></li>' : ''}
      </ul>
    </section>
    <section class="card stack">
      <label class="switch" for="opt-guide"><span><strong>ガイドを表示</strong><br><span class="muted">押すところ、待つところを色で知らせます。</span></span>
        <input type="checkbox" id="opt-guide" ${store.settings.guide ? 'checked' : ''}></label>
      <label class="switch" for="opt-voice"><span><strong>音声で読み上げ</strong><br><span class="muted">${canSpeak ? '音が出ないときは、消音モードと音量を確かめてください。' : 'この端末では読み上げが使えません。文字で練習します。'}</span></span>
        <input type="checkbox" id="opt-voice" ${store.settings.voice && canSpeak ? 'checked' : ''} ${canSpeak ? '' : 'disabled'}></label>
    </section>
    <div class="sticky-cta"><button class="btn block" data-action="start" data-id="${s.id}">練習をはじめる</button></div>`;
}

/* ---------- 練習中 ---------- */
const NOD_WINDOW = 1900;   // 文の終わりから、相槌を受けつける時間
const EARLY_OK = 350;      // 文の終わりより少し早くても、かぶせ扱いにしない幅
const WAIT_LEN = 2800;     // 相手が考えこむ時間

const TAP_BUTTON = `<button class="tap" id="tap" data-action="tap" aria-label="相槌を打つ">相槌<small>スペースキーでも</small></button>`;

function startSession(id) {
  const s = scn(id);
  session = { scn: s, guide: store.settings.guide, phase: 'idle', log: [], interrupts: 0, dead: false, timers: new Set(), tapResolve: null };
  document.body.classList.add('focus');
  keepAwake(true);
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
      ${TAP_BUTTON}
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
  keepAwake(false);
  document.body.classList.remove('focus');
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
  if (text && good) buzz(12);
}
function cue(s, mode) {
  const tap = document.getElementById('tap'), c = document.getElementById('cue');
  if (!tap) return;
  tap.classList.remove('now', 'hold');
  c.innerHTML = '';
  if (!s.guide) return;
  if (mode === 'nod') { tap.classList.add('now'); c.innerHTML = `${mimi('normal', 28)}<span>いま、相槌</span>`; }
  if (mode === 'wait') { tap.classList.add('hold'); c.innerHTML = `${mimi('think', 28)}<span>ここは待とう</span>`; }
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
      if (o.ok) buzz(12);
      document.getElementById('why').innerHTML = `<div class="stack">
        ${coach(`<strong>${o.ok ? 'いい返しです。' : 'ここは惜しい。'}</strong>${esc(o.why)}`, o.ok ? 'happy' : 'think', 44)}
        <button class="btn block" data-action="next">つづきを聴く</button></div>`;
      s.next = () => { s.next = null; res(o); };
      const nb = document.querySelector('[data-action="next"]');
      nb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      nb.focus({ preventScroll: true });
    };
  });
}
function restoreStage() {
  document.getElementById('stage').innerHTML = `<div class="feedback" id="feedback" aria-live="polite"></div>
    <div class="cue" id="cue"></div>${TAP_BUTTON}`;
}

function onTap() {
  const s = session;
  if (!s) return;
  const tap = document.getElementById('tap');
  if (tap) pressAnim(tap);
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
  const got = s.log.filter((l) => l.ok).length;
  const penalty = Math.min(20, s.interrupts * 5);
  const before = clearedCount();
  const skillWasCleared = clearedSkill(s.scn.skill);
  const rec = {
    id: Date.now().toString(36), scn: s.scn.id, date: new Date().toISOString(),
    score: Math.max(0, Math.round((got / s.log.length) * 100) - penalty),
    parts, interrupts: s.interrupts, log: s.log
  };
  store.history.push(rec);
  if (store.history.length > 200) store.history.shift();
  if (!skillWasCleared && clearedSkill(s.scn.skill)) rec.cleared = s.scn.skill;
  const after = clearedCount();
  if (after > before) rec.title = TITLES[after];
  saveStore();
  location.hash = `result/${rec.id}`;
}

/* ---------- 結果 ---------- */
function Result(id) {
  const r = store.history.find((h) => h.id === id);
  if (!r) return Log();
  const s = scn(r.scn);
  if (!s) return Log();
  const pass = r.score >= PASS;
  const mood = r.score >= 85 ? 'cheer' : pass ? 'happy' : 'normal';
  const head = r.score >= 85 ? 'しっかり聴けています！' : pass ? `${PASS}点を超えました。いい調子！` : `あと${PASS - r.score}点でクリアです。`;
  const rows = ['nod', 'wait', 'respond'].filter((k) => r.parts[k][1] > 0).map((k) => {
    const [a, b] = r.parts[k];
    return `<li><span>${AFTER_LABEL[k]}</span><b>${a} / ${b}</b><span class="meter"><i style="width:${(a / b) * 100}%"></i></span></li>`;
  }).join('');
  const next = nextLesson();
  const primary = pass && next.id !== s.id
    ? `<a class="btn" href="#play/${next.id}">つぎへ：${esc(next.title)}</a><a class="btn ghost" href="#play/${s.id}">もう一度</a>`
    : `<a class="btn" href="#play/${s.id}">もう一度</a>${next.id !== s.id ? `<a class="btn ghost" href="#play/${next.id}">つぎへ：${esc(next.title)}</a>` : ''}`;
  return `<header class="stack"><p class="eyebrow">${esc(s.scene)} ・ ${fmtDate(r.date)}</p><h1>${esc(s.title)}</h1></header>
    ${r.cleared ? `<section class="card levelup">${mimi('cheer', 84)}<div class="stack">
      <p class="eyebrow">技術クリア</p>
      <h2>「${esc(skill(r.cleared).name)}」をクリアしました！</h2>
      ${r.title ? `<p>称号が<strong>「${esc(r.title)}」</strong>になりました。</p>` : ''}
    </div></section>` : ''}
    <section class="card score-card">
      <div class="big">${r.score}<small>点</small></div>
      <span class="pill ${pass ? 'done' : ''}">${pass ? 'クリア' : `クリアは${PASS}点から`}</span>
    </section>
    ${coach(`<strong>${head}</strong><br>${esc(tip(r))}`, mood, 64)}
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
      ${primary}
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
  return 'この調子で、次の練習に進みましょう。';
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
      <section class="card empty">${mimi('wave', 88)}<p>まだ記録がありません。<br>最初の練習は1分で終わります。</p><a class="btn" href="#play/${nextLesson().id}">1分、聴いてみる</a></section>`;
  }
  const recent = h.slice(-12);
  return `<header class="stack"><h1>記録</h1><p class="muted">いまの称号「${esc(TITLES[clearedCount()])}」 ・ ${h.length}回の練習 ・ ${streak()}日つづけて</p></header>
    <section class="card stack">
      <h2>最近の点数</h2>
      <div class="chart" role="img" aria-label="最近${recent.length}回の点数">${recent.map((r) => `<div>${r.score}<i class="${r.score >= PASS ? '' : 'low'}" style="height:${Math.max(4, r.score)}%"></i></div>`).join('')}</div>
      <p class="muted">点線より上がクリア（${PASS}点）です。</p>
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
      <label class="switch" for="set-voice"><span><strong>音声で読み上げ</strong><br><span class="muted">${canSpeak ? '音が出ないときは、消音モードと音量を確かめてください。' : 'この端末では使えません。'}</span></span>
        <input type="checkbox" id="set-voice" ${st.voice && canSpeak ? 'checked' : ''} ${canSpeak ? '' : 'disabled'}></label>
      <label class="switch" for="set-rate"><span><strong>話す速さ</strong></span>
        <select id="set-rate">
          <option value="0.85" ${st.rate === 0.85 ? 'selected' : ''}>ゆっくり</option>
          <option value="1" ${st.rate === 1 ? 'selected' : ''}>ふつう</option>
          <option value="1.15" ${st.rate === 1.15 ? 'selected' : ''}>はやめ</option>
        </select></label>
      <button class="btn ghost" data-action="voice-test" ${canSpeak ? '' : 'disabled'}>音声をためす</button>
    </section>
    <section class="card stack">
      <h2>練習</h2>
      <label class="switch" for="set-guide"><span><strong>ガイドを表示</strong><br><span class="muted">押すところ、待つところを色で知らせます。慣れたらオフに。</span></span>
        <input type="checkbox" id="set-guide" ${st.guide ? 'checked' : ''}></label>
      <label class="switch" for="set-purpose"><span><strong>役立てたい場面</strong><br><span class="muted">おすすめの練習が変わります。</span></span>
        <select id="set-purpose">
          <option value="">えらばない</option>
          ${PURPOSES.map((p) => `<option value="${p.id}" ${store.purpose === p.id ? 'selected' : ''}>${esc(p.label.replace(/（.*）/, ''))}</option>`).join('')}
        </select></label>
      <a class="btn ghost" href="#welcome" data-action="ob-again">チュートリアルをもう一度見る</a>
    </section>
    <section class="card stack">
      <h2>データ</h2>
      <p class="muted">練習の記録は、この端末のブラウザの中だけに保存されます。マイクは使わず、外部への送信もありません。</p>
      <div id="wipe"><button class="btn ghost" data-action="wipe-ask">記録をすべて消す</button></div>
    </section>`;
}

/* ---------- 操作 ---------- */
// 相槌ボタンは指が触れた瞬間に反応させる（click は指を離すまで遅れるため）
document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const el = e.target.closest('[data-action="tap"], [data-action="ob-tap"]');
  if (!el) return;
  if (el.dataset.action === 'tap') onTap(); else demoTap();
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) handleAction(el, e);
  unlockSpeech();
});

function handleAction(el, e) {
  const a = el.dataset.action;
  if (a === 'tap' || a === 'ob-tap') {
    if (e.detail === 0) { if (a === 'tap') onTap(); else demoTap(); } // キーボード操作のときだけ
  } else if (a === 'start') {
    store.settings.guide = document.getElementById('opt-guide').checked;
    if (canSpeak) store.settings.voice = document.getElementById('opt-voice').checked;
    saveStore();
    unlockSpeech();
    startSession(el.dataset.id);
  } else if (a === 'pick') session?.pick?.(Number(el.dataset.n));
  else if (a === 'next') session?.next?.();
  else if (a === 'quit') route(); // 練習中もURLは練習前の画面のままなので、描き直すだけで戻れる
  else if (a === 'share') share(el.dataset.id);
  else if (a === 'voice-test') { hush(); say('こんにちは。今日は少し、話を聞いてもらえますか。'); }
  else if (a === 'ob-next') { ob.step = Math.min(OB_STEPS - 1, ob.step + 1); renderWelcome(); }
  else if (a === 'ob-back') { ob.step = Math.max(0, ob.step - 1); renderWelcome(); }
  else if (a === 'ob-purpose') { store.purpose = el.dataset.id; saveStore(); ob.step = 4; renderWelcome(); }
  else if (a === 'ob-skip') { store.onboarded = true; saveStore(); location.hash = 'home'; route(); }
  else if (a === 'ob-done') { store.onboarded = true; saveStore(); }
  else if (a === 'ob-again') { ob.step = 0; }
  else if (a === 'wipe-ask') {
    document.getElementById('wipe').innerHTML = `<p><strong>${store.history.length}回分の記録を消します。元に戻せません。</strong></p>
      <div class="actions"><button class="btn danger" data-action="wipe-do">消す</button><button class="btn ghost" data-action="wipe-cancel">やめる</button></div>`;
  } else if (a === 'wipe-do') { store.history = []; saveStore(); route(); }
  else if (a === 'wipe-cancel') route();
}

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'set-voice') store.settings.voice = t.checked;
  else if (t.id === 'set-guide') store.settings.guide = t.checked;
  else if (t.id === 'set-rate') store.settings.rate = Number(t.value);
  else if (t.id === 'set-purpose') store.purpose = t.value || null;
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
  if (document.hidden && session) {
    notice = '画面を離れたので、練習を止めました。もう一度はじめられます。';
    route();
  }
});
// iPhone の Safari で、押したときの見た目（:active）を効かせる
document.addEventListener('touchstart', () => {}, { passive: true });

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
