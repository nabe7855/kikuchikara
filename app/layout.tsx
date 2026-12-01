import type { Metadata, Viewport } from 'next';
import { Zen_Maru_Gothic } from 'next/font/google';
import { Nav } from '@/components/Nav';
import { BASE, SITE } from '@/lib/site';
import './globals.css';

const display = Zen_Maru_Gothic({ weight: ['500', '700', '900'], subsets: ['latin'], display: 'swap', preload: false, variable: '--font-display' });

const DESCRIPTION = '相槌、待つ、くり返し、気持ちを受けとめる、要約、ひらいた質問。傾聴の6つの技術を、うさぎのミミといっしょに1回1分から練習できる無料のトレーニング。';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'きくちから｜傾聴トレーニング', template: '%s｜きくちから' },
  description: DESCRIPTION,
  manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: `${BASE}/icon.svg`, apple: `${BASE}/icons/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: 'きくちから', statusBarStyle: 'default' },
  openGraph: { title: 'きくちから｜傾聴トレーニング', description: '傾聴の6つの技術を、1回1分から練習できます。登録不要・無料。', type: 'website', locale: 'ja_JP', images: [`${BASE}/icons/icon-512.png`] }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f5fb' },
    { media: '(prefers-color-scheme: dark)', color: '#12142a' }
  ]
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={display.variable}>
      <body>
        <div className="shell">
          <Nav />
          <main id="view" tabIndex={-1}>{children}</main>
        </div>
      </body>
    </html>
  );
}
