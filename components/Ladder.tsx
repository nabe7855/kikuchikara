'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { PASS, SKILLS, type Scenario, type SkillId } from '@/lib/data';
import { best, minutes, purposeOf, scenariosOf } from '@/lib/progress';
import { useStore } from '@/lib/store';

/** 6つの技術の一覧。クリア状況と、目的に合う「おすすめ」を表示する */
export function Ladder() {
  const st = useStore();
  const p = purposeOf(st);
  return (
    <ol className="ladder">
      {SKILLS.map((k) => {
        const ls = scenariosOf(k.id);
        const passed = ls.filter((s) => best(st, s.id) >= PASS).length;
        const done = passed === ls.length;
        return (
          <li key={k.id}>
            <Link href={`/skills/${k.id}/`} className={done ? 'full' : ''}>
              <span className="no">{done ? '✓' : k.no}</span>
              <span><strong>{k.name}</strong><small>{k.tagline}</small></span>
              {done ? <span className="pill done">クリア</span>
                : p?.focus === k.id ? <span className="pill">おすすめ</span>
                : <span className="prog">{passed}/{ls.length}</span>}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** ある技術の台本の一覧と、それぞれの最高点 */
export function LessonList({ skill }: { skill: SkillId }) {
  const st = useStore();
  return (
    <ul className="lessons">
      {scenariosOf(skill).map((s) => <LessonRow key={s.id} s={s} b={best(st, s.id)} />)}
    </ul>
  );
}
function LessonRow({ s, b }: { s: Scenario; b: number }) {
  return (
    <li>
      <Link href={`/play/${s.id}/`}>
        <span><strong>{s.title}</strong><small>{s.scene} ・ 約{minutes(s)}分</small></span>
        {b < 0 ? <span className="pill">未挑戦</span> : <span className={`score ${b >= PASS ? '' : 'low'}`}>{b}<small>点</small></span>}
      </Link>
    </li>
  );
}

/** 相槌ボタン。指が触れた瞬間に反応させる（click は指を離すまで遅れるため） */
export function TapButton({ cue, onTap, small = false }: { cue: null | 'nod' | 'wait'; onTap: () => void; small?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const press = () => {
    const el = ref.current;
    if (el) { el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 120); }
    onTap();
  };
  return (
    <button
      ref={ref}
      type="button"
      className={`tap ${cue === 'nod' ? 'now' : cue === 'wait' ? 'hold' : ''} ${small ? 'tap-small' : ''}`}
      aria-label="相槌を打つ"
      onPointerDown={(e) => { if (e.button === 0) press(); }}
      onClick={(e) => { if (e.detail === 0) press(); }} // キーボードで押したとき
    >
      相槌<small>スペースキーでも</small>
    </button>
  );
}
