'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PURPOSES, type PurposeId } from '@/lib/data';
import { canSpeak, hush, say } from '@/lib/speech';
import { setSettings, setStore, useStore } from '@/lib/store';

export default function SettingsPage() {
  const st = useStore();
  const [speakable, setSpeakable] = useState(true);
  const [confirmWipe, setConfirmWipe] = useState(false);
  useEffect(() => setSpeakable(canSpeak()), []);
  const s = st.settings;
  return (
    <>
      <header><h1>設定</h1></header>
      <section className="card stack">
        <h2>音声</h2>
        <label className="switch" htmlFor="set-voice">
          <span><strong>音声で読み上げ</strong><br /><span className="muted">{speakable ? '音が出ないときは、消音モードと音量を確かめてください。' : 'この端末では使えません。'}</span></span>
          <input type="checkbox" id="set-voice" checked={s.voice && speakable} disabled={!speakable} onChange={(e) => setSettings({ voice: e.target.checked })} />
        </label>
        <label className="switch" htmlFor="set-rate">
          <span><strong>話す速さ</strong></span>
          <select id="set-rate" value={String(s.rate)} onChange={(e) => setSettings({ rate: Number(e.target.value) })}>
            <option value="0.85">ゆっくり</option>
            <option value="1">ふつう</option>
            <option value="1.15">はやめ</option>
          </select>
        </label>
        <button type="button" className="btn ghost" disabled={!speakable} onClick={() => { hush(); say('こんにちは。今日は少し、話を聞いてもらえますか。'); }}>音声をためす</button>
      </section>
      <section className="card stack">
        <h2>練習</h2>
        <label className="switch" htmlFor="set-guide">
          <span><strong>ガイドを表示</strong><br /><span className="muted">押すところ、待つところを色で知らせます。慣れたらオフに。</span></span>
          <input type="checkbox" id="set-guide" checked={s.guide} onChange={(e) => setSettings({ guide: e.target.checked })} />
        </label>
        <label className="switch" htmlFor="set-purpose">
          <span><strong>役立てたい場面</strong><br /><span className="muted">おすすめの練習が変わります。</span></span>
          <select id="set-purpose" value={st.purpose ?? ''} onChange={(e) => setStore(() => ({ purpose: (e.target.value || null) as PurposeId | null }))}>
            <option value="">えらばない</option>
            {PURPOSES.map((p) => <option key={p.id} value={p.id}>{p.label.replace(/（.*）/, '')}</option>)}
          </select>
        </label>
        <Link className="btn ghost" href="/welcome/">チュートリアルをもう一度見る</Link>
      </section>
      <section className="card stack">
        <h2>データ</h2>
        <p className="muted">練習の記録は、この端末のブラウザの中だけに保存されます。マイクは使わず、外部への送信もありません。</p>
        {confirmWipe ? (
          <>
            <p><strong>{st.history.length}回分の記録を消します。元に戻せません。</strong></p>
            <div className="actions">
              <button type="button" className="btn danger" onClick={() => { setStore(() => ({ history: [] })); setConfirmWipe(false); }}>消す</button>
              <button type="button" className="btn ghost" onClick={() => setConfirmWipe(false)}>やめる</button>
            </div>
          </>
        ) : (
          <button type="button" className="btn ghost" onClick={() => setConfirmWipe(true)}>記録をすべて消す</button>
        )}
      </section>
    </>
  );
}
