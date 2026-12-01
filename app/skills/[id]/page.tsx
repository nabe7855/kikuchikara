import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Coach } from '@/components/Mimi';
import { LessonList } from '@/components/Ladder';
import { SKILLS } from '@/lib/data';
import { skillById } from '@/lib/progress';

type Props = { params: Promise<{ id: string }> };

// 6つの技術それぞれを、検索に出るページとして書き出す
export function generateStaticParams() {
  return SKILLS.map((k) => ({ id: k.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const k = skillById((await params).id);
  if (!k) return {};
  return {
    title: `傾聴の技術「${k.name}」${k.tagline}`,
    description: `${k.body} 使えることば：${k.phrases.join('、')}。`
  };
}

export default async function SkillPage({ params }: Props) {
  const k = skillById((await params).id);
  if (!k) notFound();
  return (
    <>
      <Link className="back" href="/skills/">‹ 練習の一覧</Link>
      <header className="stack">
        <p className="eyebrow">技術 {k.no} / {SKILLS.length}</p>
        <h1>{k.name}</h1>
        <p>{k.body}</p>
      </header>
      <section className="stack">
        <h2>使えることば</h2>
        <ul className="phrases">{k.phrases.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <Coach mood="think" size={48} className="warn"><strong>やりがちなこと：</strong>{k.pitfall}</Coach>
      <section className="stack">
        <h2>練習する</h2>
        <LessonList skill={k.id} />
      </section>
    </>
  );
}
