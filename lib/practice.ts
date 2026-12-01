// 練習の進行と採点。画面（React）とは切りはなし、状態が変わるたびに onView で知らせる。
import type { Beat, Option, Scenario } from './data';
import type { Kind, LogItem, Parts } from './store';
import { buzz, estMs, hush, keepAwake, say } from './speech';

const NOD_WINDOW = 1900; // 文の終わりから、相槌を受けつける時間
const EARLY_OK = 350;    // 文の終わりより少し早くても、かぶせ扱いにしない幅
const WAIT_LEN = 2800;   // 相手が考えこむ時間

export type PracticeView = {
  index: number;        // いま話している文の番号
  total: number;
  done: number;         // 終わった文の数
  text: string;
  textMs: number;       // 文字が濃くなっていく時間
  filled: boolean;
  thinking: boolean;    // 相手が考えこんでいる
  cue: null | 'nod' | 'wait';
  feedback: null | { text: string; good: boolean; key: number };
  choice: null | { prompt: string; options: Option[]; picked: number | null };
};

export type PracticeResult = { log: LogItem[]; interrupts: number; parts: Parts; score: number };

export class Practice {
  private dead = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private phase: 'idle' | 'speak' | 'nod' | 'wait' | 'gap' | 'respond' = 'idle';
  private beat: Beat | null = null;
  private speakStart = 0;
  private est = 0;
  private early = false;
  private cut = false;
  private interrupts = 0;
  private log: LogItem[] = [];
  private tapResolve: (() => void) | null = null;
  private pickResolve: ((n: number) => void) | null = null;
  private nextResolve: (() => void) | null = null;
  private fbKey = 0;
  private v: PracticeView;

  constructor(
    private scn: Scenario,
    private guide: boolean,
    private onView: (v: PracticeView) => void,
    private onDone: (r: PracticeResult) => void
  ) {
    this.v = { index: -1, total: scn.beats.length, done: 0, text: '', textMs: 0, filled: false, thinking: false, cue: null, feedback: null, choice: null };
  }

  private set(patch: Partial<PracticeView>) {
    this.v = { ...this.v, ...patch };
    if (!this.dead) this.onView(this.v);
  }
  private feedback(text: string, good: boolean) {
    this.set({ feedback: { text, good, key: ++this.fbKey } });
    if (good) buzz(12);
  }
  private sleep(ms: number) {
    return new Promise<void>((res) => {
      const t = setTimeout(() => { this.timers.delete(t); res(); }, ms);
      this.timers.add(t);
    });
  }
  /** ms 以内に押されたら true */
  private waitTap(ms: number) {
    return new Promise<boolean>((res) => {
      const t = setTimeout(() => { this.tapResolve = null; res(false); }, ms);
      this.timers.add(t);
      this.tapResolve = () => { clearTimeout(t); this.tapResolve = null; res(true); };
    });
  }

  async start() {
    keepAwake(true);
    await this.sleep(600);
    const { beats } = this.scn;
    for (let i = 0; i < beats.length; i++) {
      if (this.dead) return;
      const b = beats[i];
      this.beat = b;
      this.est = estMs(b.text);
      this.phase = 'speak';
      this.speakStart = performance.now();
      this.early = false;
      this.cut = false;
      this.set({ index: i, text: b.text, textMs: Math.round(this.est), filled: false, thinking: false, cue: null, choice: null });
      await Promise.all([this.sleep(this.est), say(b.text)]);
      if (this.dead) return;
      this.set({ filled: true });

      if (b.after === 'nod') {
        let ok = this.early;
        if (!ok) {
          this.phase = 'nod';
          this.set({ cue: this.guide ? 'nod' : null });
          ok = await this.waitTap(NOD_WINDOW);
          if (this.dead) return;
          this.set({ cue: null });
          this.feedback(ok ? 'いいタイミング' : 'ここで一言ほしかった', ok);
        }
        this.log.push({ i, kind: 'nod', ok, cut: this.cut });
        this.phase = 'gap';
        await this.sleep(ok ? 650 : 500);
      } else if (b.after === 'wait') {
        let tapped = this.early;
        if (!tapped) {
          this.phase = 'wait';
          this.set({ cue: this.guide ? 'wait' : null, thinking: true });
          tapped = await this.waitTap(WAIT_LEN);
          if (this.dead) return;
          this.set({ cue: null });
        }
        this.feedback(tapped ? '待てずに口をはさんだ' : 'よく待てました', !tapped);
        this.log.push({ i, kind: 'wait', ok: !tapped, cut: this.cut });
        this.phase = 'gap';
        await this.sleep(700);
      } else {
        this.phase = 'respond';
        const options = [...b.options].sort(() => Math.random() - 0.5);
        this.set({ feedback: null, choice: { prompt: b.prompt, options, picked: null } });
        const n = await new Promise<number>((res) => { this.pickResolve = res; });
        if (this.dead) return;
        const o = options[n];
        if (o.ok) buzz(12);
        this.set({ choice: { prompt: b.prompt, options, picked: n } });
        await new Promise<void>((res) => { this.nextResolve = res; });
        if (this.dead) return;
        this.log.push({ i, kind: 'respond', ok: o.ok, picked: o.t, cut: this.cut });
        this.set({ choice: null });
      }
      this.set({ done: i + 1 });
    }
    this.finish();
  }

  /** 相槌ボタン */
  tap() {
    if (this.phase === 'nod' || this.phase === 'wait') { this.tapResolve?.(); return; }
    if (this.phase !== 'speak' || !this.beat) return;
    const nearEnd = performance.now() - this.speakStart > this.est - EARLY_OK;
    if (nearEnd) {
      if (this.early) return;
      this.early = true; // 文の終わりぎりぎりの相槌は、間に合ったものとして扱う
      if (this.beat.after === 'nod') this.feedback('いいタイミング', true);
      return;
    }
    if (!this.cut) { this.cut = true; this.interrupts++; }
    this.feedback('話にかぶってしまった', false);
  }
  pick(n: number) { const r = this.pickResolve; this.pickResolve = null; r?.(n); }
  next() { const r = this.nextResolve; this.nextResolve = null; r?.(); }
  get answering() { return this.phase === 'respond'; }

  stop() {
    if (this.dead) return;
    this.dead = true;
    this.timers.forEach(clearTimeout);
    hush();
    keepAwake(false);
  }

  private finish() {
    const count = (k: Kind): [number, number] => {
      const xs = this.log.filter((l) => l.kind === k);
      return [xs.filter((l) => l.ok).length, xs.length];
    };
    const got = this.log.filter((l) => l.ok).length;
    const penalty = Math.min(20, this.interrupts * 5); // かぶせ1回につき5点、最大20点
    const score = Math.max(0, Math.round((got / this.log.length) * 100) - penalty);
    const result: PracticeResult = { log: this.log, interrupts: this.interrupts, parts: { nod: count('nod'), wait: count('wait'), respond: count('respond') }, score };
    this.stop();
    this.onDone(result);
  }
}
