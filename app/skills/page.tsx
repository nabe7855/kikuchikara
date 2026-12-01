import type { Metadata } from 'next';
import { Ladder } from '@/components/Ladder';
import { PASS } from '@/lib/data';

export const metadata: Metadata = {
  title: '傾聴の6つの技術',
  description: 'あいづち、待つ、くり返し、気持ちを受けとめる、要約、ひらいた質問。傾聴の6つの技術を、順に練習できます。'
};

export default function SkillsPage() {
  return (
    <>
      <header className="stack">
        <h1>練習</h1>
        <p className="muted">技術をえらんで、説明を読んでから練習します。{PASS}点以上でクリアです。</p>
      </header>
      <Ladder />
    </>
  );
}
