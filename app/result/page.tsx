'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Coach, Mimi } from '@/components/Mimi';
import { PASS, type Scenario } from '@/lib/data';
import { fmtDate, nextLesson, scenarioById, skillById } from '@/lib/progress';
import { SITE_URL } from '@/lib/site';
import { useStore, type Kind, type LogItem, type Rec } from '@/lib/store';

const LABEL: Record<Kind, string> = { nod: '相槌', wait: '待つ', respond: '返すことば' };

export default function ResultPage() {
  return <Suspense fallback={<div className="loading" aria-busy="true" />}><Result /></Suspense>;
}

function Result() {
  const st = useStore();
  const id = useSearchParams().get('id');
  const [note, setNote] = useState('');
  if (!st.ready) return <div className="loading" aria-busy="true" />;
  const r = st.history.find((h) => h.id === id);
  const s = r && scenarioById(r.scn);
  if (!r || !s) {
    return (
      <section className="card empty">
        <Mimi mood="think" size={80} />
        <p>この結果は見つかりませんでした。<br />記録は、練習したブラウザの中にだけ残ります。</p>
        <Link className="btn" href="/log/">記録を見る</Link>
      </section>
    );
  }

  const pass = r.score >= PASS;
  const mood = r.score >= 85 ? 'cheer' : pass ? 'happy' : 'normal';
  const head = r.score >= 85 ? 'しっかり聴けています！' : pass ? `${PASS}点を超えました。いい調子！` : `あと${PASS - r.score}点でクリアです。`;
  const next = nextLesson(st);
  const again = <Link className={`btn ${pass && next.id !== s.id ? 'ghost' : ''}`} href={`/play/${s.id}/`}>もう一度</Link>;
  const go = next.id !== s.id && <Link className={`btn ${pass ? '' : 'ghost'}`} href={`/play/${next.id}/`}>つぎへ：{next.title}</Link>;

  const share = async () => {
    const text = `傾聴トレーニング「${s.title}」で${r.score}点でした。`;
    const url = `${SITE_URL}/`;
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setNote('結果の文章をコピーしました。');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') setNote(`${text} ${url}`);
    }
  };

  return (
    <>
      <header className="stack"><p className="eyebrow">{s.scene} ・ {fmtDate(r.date)}</p><h1>{s.title}</h1></header>
      {r.cleared && (
        <section className="card levelup">
          <Mimi mood="cheer" size={84} />
          <div className="stack">
            <p className="eyebrow">技術クリア</p>
            <h2>「{skillById(r.cleared)?.name}」をクリアしました！</h2>
            {r.title && <p>称号が<strong>「{r.title}」</strong>になりました。</p>}
          </div>
        </section>
      )}
      <section className="card score-card">
        <div className="big">{r.score}<small>点</small></div>
        <span className={`pill ${pass ? 'done' : ''}`}>{pass ? 'クリア' : `クリアは${PASS}点から`}</span>
      </section>
      <Coach mood={mood} size={64}><strong>{head}</strong><br />{tip(r)}</Coach>
      <section className="card stack">
        <h2>内訳</h2>
        <ul className="parts">
          {(Object.keys(LABEL) as Kind[]).filter((k) => r.parts[k][1] > 0).map((k) => {
            const [a, b] = r.parts[k];
            return <li key={k}><span>{LABEL[k]}</span><b>{a} / {b}</b><span className="meter"><i style={{ width: `${(a / b) * 100}%` }} /></span></li>;
          })}
          <li>
            <span>話にかぶせた回数</span><b>{r.interrupts}回</b>
            {r.interrupts > 0 && <span className="muted" style={{ gridColumn: '1 / -1' }}>1回につき5点引いています（最大20点）。</span>}
          </li>
        </ul>
      </section>
      <section className="card stack">
        <h2>ふりかえり</h2>
        <ol className="review">{r.log.map((l) => <ReviewRow key={l.i} l={l} s={s} />)}</ol>
      </section>
      <div className="actions">
        {pass ? <>{go}{again}</> : <>{again}{go}</>}
        <button type="button" className="btn ghost" onClick={share}>結果を共有</button>
      </div>
      <p className="muted" aria-live="polite">{note}</p>
    </>
  );
}

function tip(r: Rec) {
  if (r.interrupts >= 2) return '文が終わるまで待ってから、ひと呼吸おいて返してみましょう。';
  const weak = (['wait', 'respond', 'nod'] as Kind[]).find((k) => r.parts[k][1] > 0 && r.parts[k][0] < r.parts[k][1]);
  if (weak === 'wait') return '相手が黙ったら、心の中で3つ数えてみましょう。';
  if (weak === 'respond') return '返す前に「これは助言になっていないか」を確かめてみましょう。';
  if (weak === 'nod') return '文の終わりを聞き取ったら、すぐに短く返してみましょう。';
  return 'この調子で、次の練習に進みましょう。';
}

function ReviewRow({ l, s }: { l: LogItem; s: Scenario }) {
  const b = s.beats[l.i];
  let note: React.ReactNode;
  if (l.kind === 'nod') note = l.ok ? '相槌を打てました。' : '相槌がありませんでした。';
  else if (l.kind === 'wait') note = l.ok ? '黙って待てました。' : '考えている途中で口をはさみました。';
  else if (b.after === 'respond') {
    const right = b.options.find((o) => o.ok)!;
    const mine = b.options.find((o) => o.t === l.picked);
    note = l.ok ? <>えらんだ返し：「{right.t}」</> : <>えらんだ返し：「{l.picked}」<br />{mine?.why}<br />おすすめ：「{right.t}」</>;
  }
  return (
    <li>
      <span className={`mark ${l.ok ? 'ok' : 'ng'}`} aria-label={l.ok ? 'できた' : 'できなかった'}>{l.ok ? '○' : '×'}</span>
      <span><q>{b.text}</q><small>{note}{l.cut && '（途中でかぶせた）'}</small></span>
    </li>
  );
}
