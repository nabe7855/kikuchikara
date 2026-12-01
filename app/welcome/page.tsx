'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { TapButton } from '@/components/Ladder';
import { Coach, Mimi, type Mood } from '@/components/Mimi';
import { useFocusMode } from '@/components/Nav';
import { PASS, PURPOSES, SKILLS, type PurposeId } from '@/lib/data';
import { minutes, nextLesson, purposeOf } from '@/lib/progress';
import { buzz, say, unlockSpeech } from '@/lib/speech';
import { setStore, useStore } from '@/lib/store';

const STEPS = 5;

export default function Welcome() {
  const st = useStore();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useFocusMode(true);

  const go = (n: number) => {
    unlockSpeech(); // iPhone で、このあとの読み上げを許可してもらうため
    setStep(Math.min(STEPS - 1, Math.max(0, n)));
    window.scrollTo(0, 0);
    requestAnimationFrame(() => body.current?.focus({ preventScroll: true }));
  };
  const finish = () => setStore(() => ({ onboarded: true }));
  const skip = () => { finish(); router.push('/'); };

  const first = nextLesson(st);
  const p = purposeOf(st);

  return (
    <div className="ob">
      <div className="ob-top">
        {step > 0 ? <button type="button" className="quit" onClick={() => go(step - 1)}>‹ もどる</button> : <span />}
        <div className="ob-dots" role="img" aria-label={`${step + 1} / ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>
        {step < STEPS - 1 ? <button type="button" className="quit" onClick={skip}>スキップ</button> : <span />}
      </div>
      <div className="ob-body" tabIndex={-1} ref={body}>
        {step === 0 && (
          <>
            <div className="ob-hero"><Mimi mood="wave" size={140} /></div>
            <div className="stack ob-text">
              <h1>はじめまして、ミミです。</h1>
              <p>耳が大きいのが自慢のうさぎです。ここでは、人の話を「聴く」練習を、わたしといっしょにします。</p>
              <p className="muted">1回1分から。登録はいりません。</p>
            </div>
            <button type="button" className="btn block" onClick={() => go(1)}>よろしくね</button>
          </>
        )}
        {step === 1 && (
          <>
            <div className="stack ob-text">
              <p className="eyebrow">ゴール</p>
              <h1>「この人になら話せる」と思われる聴き手に。</h1>
              <p>傾聴には6つの技術があります。ひとつずつ練習して、{PASS}点以上でクリア。6つそろうと「聴き上手」の称号です。</p>
            </div>
            <ol className="ob-path">
              {SKILLS.map((k) => <li key={k.id}><span className="no">{k.no}</span><span><strong>{k.name}</strong><small>{k.tagline}</small></span></li>)}
              <li className="goal"><span className="no">★</span><span><strong>聴き上手</strong><small>ゴール</small></span></li>
            </ol>
            <button type="button" className="btn block" onClick={() => go(2)}>わかった</button>
          </>
        )}
        {step === 2 && <Demo onNext={() => go(3)} />}
        {step === 3 && (
          <>
            <Coach mood="think" size={56}>聴く力を、どんな場面で役立てたいですか？</Coach>
            <div className="stack ob-text"><h1>どこで役立てたい？</h1><p className="muted">あとから設定で変えられます。</p></div>
            <div className="choices">
              {PURPOSES.map((x) => (
                <button key={x.id} type="button" className={`choice ${st.purpose === x.id ? 'right' : ''}`}
                  onClick={() => { setStore(() => ({ purpose: x.id as PurposeId })); go(4); }}>{x.label}</button>
              ))}
            </div>
          </>
        )}
        {step === 4 && (
          <>
            <div className="ob-hero"><Mimi mood="cheer" size={120} /></div>
            <div className="stack ob-text">
              <h1>準備ができました。</h1>
              <p>{(p ?? PURPOSES[PURPOSES.length - 1]).msg}</p>
              <p className="muted">最初の練習は「{first.title}」。約{minutes(first)}分です。</p>
            </div>
            <div className="stack">
              <Link className="btn block" href={`/play/${first.id}/`} onClick={finish}>1分、聴いてみる</Link>
              <Link className="btn ghost block" href="/" onClick={finish}>ホームを見る</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- 光ったら押す、を1回だけ体験する ---------- */
const LINES = ['先輩、ちょっといいですか。', '少し、相談したいことがあって。'];

function Demo({ onNext }: { onNext: () => void }) {
  const [coach, setCoach] = useState<{ text: React.ReactNode; mood: Mood }>({ text: '相手の話が区切れたら、ボタンが黄色く光ります。そこで1回押してみて。', mood: 'normal' });
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'speak' | 'now' | 'done'>('idle');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (phase === 'done') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => {
      setPhase('speak');
      say(LINES[n % LINES.length]);
      timers.push(setTimeout(() => {
        setPhase('now');
        timers.push(setTimeout(() => {
          if (phaseRef.current !== 'now') return;
          setCoach({ text: '光っている間に、1回押してみてね。もう一度いきます。', mood: 'normal' });
          setPhase('idle');
          setN((x) => x + 1);
        }, 2400));
      }, 1700));
    }, n === 0 ? 600 : 1400));
    return () => timers.forEach(clearTimeout);
    // n が変わったら、次の文をもう一度流す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  const tap = () => {
    if (phaseRef.current === 'now') {
      setPhase('done');
      buzz(15);
      setCoach({ text: <><strong>そう、その感じ！</strong> 話の区切りで短く返すと、相手は安心して話をつづけられます。</>, mood: 'happy' });
    } else if (phaseRef.current === 'speak') {
      setCoach({ text: 'まだ話の途中です。光るまで、待ってみて。', mood: 'think' });
    }
  };

  return (
    <>
      <Coach mood={coach.mood} size={56}>{coach.text}</Coach>
      <div className="stack ob-text"><p className="eyebrow">練習でやること</p><h1>光ったら、押す。</h1></div>
      <div className="ob-demo">
        <div className="bubble" aria-live="polite">
          {phase !== 'idle' && <span key={n} className="line run" style={{ animationDuration: '1600ms' }}>{LINES[n % LINES.length]}</span>}
        </div>
        <TapButton cue={phase === 'now' ? 'nod' : null} onTap={tap} />
      </div>
      <ul className="howto">
        <li><span className="dot nod" /><span><strong>相槌</strong>：光ったら1回押す。</span></li>
        <li><span className="dot wait" /><span><strong>待つ</strong>：相手が考えこんでいる間は、押さない。</span></li>
        <li><span className="dot resp" /><span><strong>返すことば</strong>：3つの中から、合うものをえらぶ。</span></li>
      </ul>
      <button type="button" className="btn block" disabled={phase !== 'done'} onClick={onNext}>つぎへ</button>
    </>
  );
}
