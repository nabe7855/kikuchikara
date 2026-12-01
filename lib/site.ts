// 公開先。GitHub Pages では /kikuchikara の下に置くので、ビルド時に NEXT_PUBLIC_BASE_PATH で渡す。
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const SITE = 'https://nabe7855.github.io';
export const SITE_URL = `${SITE}${BASE}`;
