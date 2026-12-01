import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SCENARIOS } from '@/lib/data';
import { scenarioById, skillById } from '@/lib/progress';
import { PlayView } from './PlayView';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return SCENARIOS.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = scenarioById((await params).id);
  if (!s) return {};
  return { title: `${s.title}（${skillById(s.skill)?.name}の練習）`, description: s.lead };
}

export default async function PlayPage({ params }: Props) {
  const s = scenarioById((await params).id);
  if (!s) notFound();
  return <PlayView id={s.id} />;
}
