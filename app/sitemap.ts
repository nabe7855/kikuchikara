import type { MetadataRoute } from 'next';
import { SKILLS } from '@/lib/data';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

// 検索エンジンに知らせるページ。練習の中身（記録など）は端末ごとなので入れない。
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/skills', ...SKILLS.map((k) => `/skills/${k.id}`)].map((p) => ({ url: `${SITE_URL}${p}/` }));
}
