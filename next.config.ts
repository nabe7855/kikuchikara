import type { NextConfig } from 'next';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

// サーバーを持たない静的サイトとして書き出す（GitHub Pages に置くため）
const nextConfig: NextConfig = {
  output: 'export',
  basePath: base || undefined,
  trailingSlash: true,
  images: { unoptimized: true }
};

export default nextConfig;
