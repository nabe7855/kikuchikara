// ミミ：耳の大きなうさぎ。話をよく聴くことの象徴。
import type { CSSProperties, ReactNode } from 'react';

export type Mood = 'normal' | 'happy' | 'think' | 'cheer' | 'wave';

const INK = '#1b1e3a';
const STAR = 'M0-7L1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8z';

function Eyes({ kind }: { kind: 'open' | 'smile' | 'up' }) {
  if (kind === 'smile') return <path d="M34 71q5-6 10 0M56 71q5-6 10 0" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />;
  const y = kind === 'up' ? 67 : 70;
  const dx = kind === 'up' ? 1 : 0;
  return (
    <>
      <ellipse cx={39 + dx} cy={y} rx={kind === 'up' ? 3.6 : 4} ry={kind === 'up' ? 4.6 : 5} fill={INK} />
      <ellipse cx={61 + dx} cy={y} rx={kind === 'up' ? 3.6 : 4} ry={kind === 'up' ? 4.6 : 5} fill={INK} />
      <circle cx={40.4 + dx} cy={y - 1.8} r={1.4} fill="#fff" />
      <circle cx={62.4 + dx} cy={y - 1.8} r={1.4} fill="#fff" />
    </>
  );
}
function Mouth({ kind }: { kind: 'soft' | 'open' | 'o' }) {
  if (kind === 'open') return <path d="M44 79q6 10 12 0z" fill="#e2566f" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />;
  if (kind === 'o') return <ellipse cx={51} cy={82} rx={2.4} ry={2.8} fill="none" stroke={INK} strokeWidth={2.4} />;
  return <path d="M45 81q5 4 10 0" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />;
}

const FACE: Record<Mood, { eyes: 'open' | 'smile' | 'up'; mouth: 'soft' | 'open' | 'o'; tilt: number }> = {
  normal: { eyes: 'open', mouth: 'soft', tilt: 12 },
  happy: { eyes: 'smile', mouth: 'open', tilt: 12 },
  think: { eyes: 'up', mouth: 'o', tilt: 30 }, // 片耳をかたむけて、聴いている
  cheer: { eyes: 'smile', mouth: 'open', tilt: 6 },
  wave: { eyes: 'smile', mouth: 'soft', tilt: 12 }
};

export function Mimi({ mood = 'normal', size = 64 }: { mood?: Mood; size?: number }) {
  const f = FACE[mood];
  return (
    <svg className={`mimi mimi-${mood}`} viewBox="0 0 100 108" width={size} height={Math.round(size * 1.08)} aria-hidden="true" focusable="false">
      <g transform="rotate(-12 36 56)">
        <ellipse cx={36} cy={30} rx={11} ry={27} fill="#fff" stroke={INK} strokeWidth={3} />
        <ellipse cx={36} cy={33} rx={5} ry={18} fill="#ffc2cf" />
      </g>
      <g className="ear-r" style={{ '--tilt': `${f.tilt}deg` } as CSSProperties}>
        <ellipse cx={64} cy={30} rx={11} ry={27} fill="#fff" stroke={INK} strokeWidth={3} />
        <ellipse cx={64} cy={33} rx={5} ry={18} fill="#ffc2cf" />
        <circle cx={67} cy={11} r={5} fill="#f5b800" stroke={INK} strokeWidth={2} />
      </g>
      <ellipse cx={50} cy={75} rx={35} ry={29} fill="#fff" stroke={INK} strokeWidth={3} />
      <ellipse cx={29} cy={80} rx={6} ry={3.6} fill="#ff9fb2" opacity={0.75} />
      <ellipse cx={71} cy={80} rx={6} ry={3.6} fill="#ff9fb2" opacity={0.75} />
      <Eyes kind={f.eyes} />
      <Mouth kind={f.mouth} />
      {mood === 'cheer' && (
        <g className="sparkle" fill="#f5b800" stroke={INK} strokeWidth={1.4}>
          <path transform="translate(10 40)" d={STAR} />
          <path transform="translate(91 46) scale(.8)" d={STAR} />
          <path transform="translate(86 16) scale(.6)" d={STAR} />
        </g>
      )}
      {mood === 'wave' && (
        <g className="paw"><ellipse cx={88} cy={62} rx={8} ry={9} fill="#fff" stroke={INK} strokeWidth={3} /></g>
      )}
    </svg>
  );
}

/** ミミがふきだしで話す */
export function Coach({ children, mood = 'normal', size = 56, className = '' }: { children: ReactNode; mood?: Mood; size?: number; className?: string }) {
  return (
    <div className={`coach ${className}`}>
      <Mimi mood={mood} size={size} />
      <p className="coach-bubble">{children}</p>
    </div>
  );
}
