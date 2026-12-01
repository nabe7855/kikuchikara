'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { TapButton } from '@/components/Ladder';
import { Coach, Mimi } from '@/components/Mimi';
import { useFocusMode } from '@/components/Nav';
import { TITLES, type Scenario } from '@/lib/data';
import { Practice, type PracticeResult, type PracticeView } from '@/lib/practice';
import { clearedCount, clearedSkill, minutes, scenarioById, skillById } from '@/lib/progress';
import { canSpeak, unlockSpeech } from '@/lib/speech';
import { getStore, setSettings, setStore, useStore, type Rec } from '@/lib/store';

export function PlayView({ id }: { id: string }) {
  const s = scenarioById(id)!;
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState('');
  const [runKey, setRunKey] = useState(0);

  if (playing) {
    return (
      <Session
        key={runKey}
        scn={s}
        onQuit={() => setPlaying(false)}
        onInterrupted={() => { setPlaying(false); setNotice('画面を離れたので、練習を止めました。もう一度はじめられます。'); }}
      />
    );
  }
  return (
    <Ready
      scn={s}
      notice={notice}
      onStart={() => { unlockSpeech(); setNotice(''); setRunKey((n) => n + 1); setPlaying(true); }}
    />
  );
}

/* ---------- 練習前 ---------- */
function Ready({ scn, notice, onStart }: { scn: Scenario; notice: string; onStart: () => void }) {
  const st = useStore();
  const [speakable, setSpeakable] = useState(true);
  useEffect(() => setSpeakable(canSpeak()), []);
  const kinds = new Set(scn.beats.map((b) => b.after));
  const k = skillById(scn.skill)!;
  return (
    <>
      <Link className="back" href={`/skills/${scn.skill}/`}>‹ {k.name}</Link>
      {notice && <Coach mood="think" size={44} className="warn">{notice}</Coach>}
      <header className="stack">
        <p className="eyebrow">{scn.scene} ・ 約{minutes(scn)}分</p>
        <h1>{scn.title}</h1>
        <p>{scn.lead}</p>
      </header>
      <section className="card stack">
        <h2>やること</h2>
        <ul className="howto">
          {kinds.has('nod') && <li><span className="dot nod" /><span><strong>相槌</strong>：ボタンが光ったら、1回押す。</span></li>}
          {kinds.has('wait') && <li><span className="dot wait" /><span><strong>待つ</strong>：相手が黙って考えている間は、押さない。</span></li>}
          {kinds.has('respond') && <li><span className="dot resp" /><span><strong>返すことば</strong>：3つの中から、いちばん合うものをえらぶ。</span></li>}
        </ul>
      </section>
      <section className="card stack">
        <label className="switch" htmlFor="opt-guide">
          <span><strong>ガイドを表示</strong><br /><span className="muted">押すところ、待つところを色で知らせます。</span></span>
          <input type="checkbox" id="opt-guide" checked={st.settings.guide} onChange={(e) => setSettings({ guide: e.target.checked })} />
        </label>
        <label className="switch" htmlFor="opt-voice">
          <span><strong>音声で読み上げ</strong><br /><span className="muted">{speakable ? '音が出ないときは、消音モードと音量を確かめてください。' : 'この端末では読み上げが使えません。文字で練習します。'}</span></span>
          <input type="checkbox" id="opt-voice" checked={st.settings.voice && speakable} disabled={!speakable} onChange={(e) => setSettings({ voice: e.target.checked })} />
        </label>
      </section>
      <div className="sticky-cta"><button type="button" className="btn block" onClick={onStart}>練習をはじめる</button></div>
    </>
  );
}

/* ---------- 練習中 ---------- */
function Session({ scn, onQuit, onInterrupted }: { scn: Scenario; onQuit: () => void; onInterrupted: () => void }) {
  const router = useRouter();
  const [v, setV] = useState<PracticeView | null>(null);
  const engine = useRef<Practice | null>(null);
  useFocusMode(true);

  useEffect(() => {
    const p = new Practice(scn, getStore().settings.guide, setV, (r) => {
      const rec = saveResult(scn, r);
      router.push(`/result/?id=${rec.id}`);
    });
    engine.current = p;
    p.start();
    window.scrollTo(0, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || p.answering) return; // 選択肢をえらぶときはボタン操作をじゃましない
      e.preventDefault();
      p.tap();
    };
    const onHide = () => { if (document.hidden) { p.stop(); onInterrupted(); } };
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      p.stop();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHide);
    };
    // 練習は画面を開いた1回だけ始める
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = scn.beats.length;
  const done = v?.done ?? 0;
  return (
    <div className="session">
      <div className="session-top">
        <div className="progress" role="progressbar" aria-label="進み具合" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <button type="button" className="quit" onClick={onQuit}>やめる</button>
      </div>
      <div className="speaker">
        <span className="avatar">{scn.speaker[0]}</span>
        <span><strong>{scn.speaker}</strong><small>{scn.role}</small></span>
      </div>
      <div className="bubble" aria-live="polite">
        {v && v.index >= 0 && (
          <span key={v.index} className={`line run ${v.filled ? 'full' : ''}`} style={{ animationDuration: `${v.textMs}ms` }}>{v.text}</span>
        )}
        {v?.thinking && <span className="thinking" aria-label="考えている"><i /><i /><i /></span>}
      </div>
      <div className="stage">
        {v?.choice ? (
          <Choices choice={v.choice} onPick={(n) => engine.current?.pick(n)} onNext={() => engine.current?.next()} />
        ) : (
          <>
            <div className="feedback" aria-live="polite">
              {v?.feedback && <span key={v.feedback.key} className={`chip ${v.feedback.good ? 'good' : 'bad'}`}>{v.feedback.text}</span>}
            </div>
            <div className="cue">
              {v?.cue === 'nod' && <><Mimi size={28} /><span>いま、相槌</span></>}
              {v?.cue === 'wait' && <><Mimi mood="think" size={28} /><span>ここは待とう</span></>}
            </div>
            <TapButton cue={v?.cue ?? null} onTap={() => engine.current?.tap()} />
          </>
        )}
      </div>
    </div>
  );
}

function Choices({ choice, onPick, onNext }: { choice: NonNullable<PracticeView['choice']>; onPick: (n: number) => void; onNext: () => void }) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const picked = choice.picked;
  useEffect(() => {
    if (picked === null) return;
    nextRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    nextRef.current?.focus({ preventScroll: true });
  }, [picked]);
  const o = picked === null ? null : choice.options[picked];
  return (
    <div className="choices">
      <h3>{choice.prompt}</h3>
      {choice.options.map((x, n) => (
        <button
          key={x.t}
          type="button"
          className={`choice ${picked !== null && x.ok ? 'right' : picked === n ? 'wrong' : ''}`}
          disabled={picked !== null}
          onClick={() => onPick(n)}
        >{x.t}</button>
      ))}
      {o && (
        <div className="stack">
          <Coach mood={o.ok ? 'happy' : 'think'} size={44}><strong>{o.ok ? 'いい返しです。' : 'ここは惜しい。'}</strong>{o.why}</Coach>
          <button type="button" ref={nextRef} className="btn block" onClick={onNext}>つづきを聴く</button>
        </div>
      )}
    </div>
  );
}

/** 結果を保存し、技術クリア・称号アップがあれば記録に残す */
function saveResult(scn: Scenario, r: PracticeResult): Rec {
  const before = getStore();
  const wasCleared = clearedSkill(before, scn.skill);
  const beforeCount = clearedCount(before);
  const rec: Rec = { id: Date.now().toString(36), scn: scn.id, date: new Date().toISOString(), ...r };
  const after = setStore((st) => ({ history: [...st.history, rec].slice(-200) }));
  if (!wasCleared && clearedSkill(after, scn.skill)) rec.cleared = scn.skill;
  const afterCount = clearedCount(after);
  if (afterCount > beforeCount) rec.title = TITLES[afterCount];
  if (rec.cleared || rec.title) setStore((st) => ({ history: st.history.map((h) => (h.id === rec.id ? { ...rec } : h)) }));
  return rec;
}
