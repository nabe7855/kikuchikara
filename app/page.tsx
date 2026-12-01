'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Coach, type Mood } from '@/components/Mimi';
import { Ladder } from '@/components/Ladder';
import { SKILLS, TITLES } from '@/lib/data';
import { clearedCount, clearedSkill, minutes, nextLesson, practicedToday, purposeOf, skillById, streak } from '@/lib/progress';
import { useStore, type Store } from '@/lib/store';

function homeMessage(st: Store, k: number): [string, Mood] {
  const n = st.history.length;
  const s = streak(st);
  const p = purposeOf(st);
  if (n === 0) return ['はじめまして、ミミです。まずは1分、後輩の相談を聴いてみましょう。光ったら押すだけです。', 'wave'];
  if (k === SKILLS.length) return ['6つの技術をすべてクリアしました！ ここからは通し練習で、点数を磨いていきましょう。', 'cheer'];
  if (practicedToday(st)) return [`今日も練習できましたね。${s > 1 ? `${s}日つづいています。` : ''}つづけることが、いちばんの近道です。`, 'happy'];
  if (s > 0) return [`${s}日つづいています。今日も1分、やってみましょう。`, 'normal'];
  if (p && n < 3) return [p.msg, 'normal'];
  return ['おかえりなさい。今日も1分だけ、聴く練習をしましょう。', 'normal'];
}

export default function Home() {
  const st = useStore();
  const router = useRouter();
  useEffect(() => {
    if (st.ready && !st.onboarded) router.replace('/welcome/');
  }, [st.ready, st.onboarded, router]);

  // 保存内容を読み込むまでは、中身を出さない（初回の画面が一瞬ちらつくのを防ぐ）
  if (!st.ready || !st.onboarded) return <div className="loading" aria-busy="true" />;

  const n = st.history.length;
  const next = nextLesson(st);
  const sk = skillById(next.skill)!;
  const k = clearedCount(st);
  const avg = n ? Math.round(st.history.reduce((t, h) => t + h.score, 0) / n) : null;
  const [msg, mood] = homeMessage(st, k);

  return (
    <>
      <Coach mood={mood} size={60} className="home-coach">{msg}</Coach>
      <section className="hero">
        <p className="eyebrow">{n ? 'つぎの練習' : 'はじめの1回'}</p>
        <h1>{next.title}</h1>
        <p>{sk.no}. {sk.name} ・ 約{minutes(next)}分</p>
        <Link className="btn" href={`/play/${next.id}/`}>{n ? 'はじめる' : '1分、聴いてみる'}</Link>
      </section>
      <section className="card goal" aria-label="ゴールまでの進み具合">
        <div className="goal-head">
          <span><small>いまの称号</small><strong>{TITLES[k]}</strong></span>
          <span className="muted">{k < SKILLS.length ? `聴き上手まで あと${SKILLS.length - k}技術` : 'ゴール達成！'}</span>
        </div>
        <div className="segs">{SKILLS.map((s) => <i key={s.id} className={clearedSkill(st, s.id) ? 'on' : ''} title={s.name} />)}</div>
      </section>
      <section className="stats" aria-label="これまでの練習">
        <div className="stat"><b>{streak(st)}</b><span>日つづけて</span></div>
        <div className="stat"><b>{n}</b><span>回の練習</span></div>
        <div className="stat"><b>{avg ?? '–'}</b><span>平均点</span></div>
      </section>
      <section className="stack">
        <h2>傾聴の6つの技術</h2>
        <p className="muted">上から順に進むと、少しずつ深く聴けるようになります。</p>
        <Ladder />
      </section>
    </>
  );
}
