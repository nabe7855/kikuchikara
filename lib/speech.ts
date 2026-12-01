// 端末の音声合成で台本を読み上げる。使えない端末では何もしない。
import { getStore } from './store';
import { estMs as baseEst } from './timing';

let jaVoice: SpeechSynthesisVoice | null = null;
let unlocked = false;
let watching = false;

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('ja'));
  jaVoice = vs.find((v) => /natural|google|kyoko|o-ren|nanami/i.test(v.name)) ?? vs[0] ?? null;
}
function ensureVoice() {
  if (!canSpeak()) return;
  if (!watching) { watching = true; speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
  if (!jaVoice) pickVoice();
}

/** iPhone の Safari は、タップの瞬間に一度しゃべらせないと、その後の読み上げを止めてしまう。タップ処理の中で呼ぶ。 */
export function unlockSpeech() {
  if (!canSpeak() || unlocked || !getStore().settings.voice) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0; u.lang = 'ja-JP';
    speechSynthesis.speak(u);
    unlocked = true;
  } catch { /* 無視 */ }
}

/** 読み上げにかかるおおよその時間（いまの話す速さで） */
export const estMs = (text: string) => baseEst(text, getStore().settings.rate);

export function say(text: string): Promise<void> {
  const { voice, rate } = getStore().settings;
  if (!canSpeak() || !voice) return Promise.resolve();
  ensureVoice();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text.replace(/…+/g, '、'));
    u.lang = 'ja-JP'; u.rate = rate;
    if (jaVoice) u.voice = jaVoice;
    u.onend = u.onerror = () => res();
    setTimeout(res, estMs(text) * 1.8 + 1500); // 終了を知らせてこない端末への保険
    speechSynthesis.resume?.(); // Android の Chrome で止まったままになるのを防ぐ
    speechSynthesis.speak(u);
  });
}

export function hush() { if (canSpeak()) speechSynthesis.cancel(); }

export const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* 振動がない端末 */ } };

/* 練習中は画面を消さない（スマホが自動でロックされると練習が止まるため） */
let wakeLock: WakeLockSentinel | null = null;
export async function keepAwake(on: boolean) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* 対応していない端末 */ }
}
