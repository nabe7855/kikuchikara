'use client';

import Link from 'next/link';
import { Mimi } from '@/components/Mimi';
import { PASS, TITLES } from '@/lib/data';
import { clearedCount, fmtDate, nextLesson, scenarioById, streak } from '@/lib/progress';
import { useStore } from '@/lib/store';

export default function LogPage() {
  const st = useStore();
  if (!st.ready) return <div className="loading" aria-busy="true" />;
  const h = st.history;
  if (!h.length) {
    return (
      <>
        <header><h1>記録</h1></header>
        <section className="card empty">
          <Mimi mood="wave" size={88} />
          <p>まだ記録がありません。<br />最初の練習は1分で終わります。</p>
          <Link className="btn" href={`/play/${nextLesson(st).id}/`}>1分、聴いてみる</Link>
        </section>
      </>
    );
  }
  const recent = h.slice(-12);
  return (
    <>
      <header className="stack">
        <h1>記録</h1>
        <p className="muted">いまの称号「{TITLES[clearedCount(st)]}」 ・ {h.length}回の練習 ・ {streak(st)}日つづけて</p>
      </header>
      <section className="card stack">
        <h2>最近の点数</h2>
        <div className="chart" role="img" aria-label={`最近${recent.length}回の点数`}>
          {recent.map((r) => (
            <div key={r.id}>{r.score}<i className={r.score >= PASS ? '' : 'low'} style={{ height: `${Math.max(4, r.score)}%` }} /></div>
          ))}
        </div>
        <p className="muted">点線より上がクリア（{PASS}点）です。</p>
      </section>
      <section className="card stack">
        <h2>履歴</h2>
        <ul className="history">
          {h.slice().reverse().slice(0, 50).map((r) => (
            <li key={r.id}>
              <Link href={`/result/?id=${r.id}`}>
                <span><strong>{scenarioById(r.scn)?.title ?? '練習'}</strong><br /><span className="muted">{fmtDate(r.date)}</span></span>
                <b>{r.score}</b>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
