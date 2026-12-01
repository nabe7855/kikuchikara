'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Mimi } from './Mimi';

const TABS = [
  { href: '/', label: 'ホーム', match: (p: string) => p === '/', icon: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> },
  { href: '/skills/', label: '練習', match: (p: string) => p.startsWith('/skills') || p.startsWith('/play'), icon: <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10M9 8h5" /> },
  { href: '/log/', label: '記録', match: (p: string) => p.startsWith('/log') || p.startsWith('/result'), icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { href: '/settings/', label: '設定', match: (p: string) => p.startsWith('/settings'), icon: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></> }
];

export function Nav() {
  const path = usePathname();
  useLegacyHashRedirect();
  return (
    <nav className="nav" aria-label="メニュー">
      <Link className="brand" href="/"><Mimi size={30} /><span>きくちから</span></Link>
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} data-tab aria-current={t.match(path) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg>
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** 前の版の URL（#play/intro など）で来た人を、新しい URL へ案内する */
function useLegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const m = location.hash.match(/^#(home|welcome|skills|skill|play|result|log|settings)(?:\/([\w-]+))?$/);
    if (!m) return;
    const [, name, arg] = m;
    const to =
      name === 'home' ? '/' :
      name === 'skill' ? `/skills/${arg}/` :
      name === 'play' && arg ? `/play/${arg}/` :
      name === 'result' && arg ? `/result/?id=${arg}` :
      `/${name}/`;
    router.replace(to);
  }, [router]);
}

/** 練習中・チュートリアル中は、メニューを隠して画面に集中させる */
export function useFocusMode(on: boolean) {
  useEffect(() => {
    document.body.classList.toggle('focus', on);
    return () => document.body.classList.remove('focus');
  }, [on]);
}
