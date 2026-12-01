// ミミ：耳の大きなうさぎ。話をよく聴くことの象徴。
// mood: normal（ふつう）| happy（よろこぶ）| think（耳をかたむける）| cheer（おいわい）| wave（あいさつ）
const INK = '#1b1e3a';

const EYES = {
  open: `<ellipse cx="39" cy="70" rx="4" ry="5" fill="${INK}"/><ellipse cx="61" cy="70" rx="4" ry="5" fill="${INK}"/><circle cx="40.4" cy="68.2" r="1.4" fill="#fff"/><circle cx="62.4" cy="68.2" r="1.4" fill="#fff"/>`,
  smile: `<path d="M34 71q5-6 10 0M56 71q5-6 10 0" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`,
  up: `<ellipse cx="40" cy="67" rx="3.6" ry="4.6" fill="${INK}"/><ellipse cx="62" cy="67" rx="3.6" ry="4.6" fill="${INK}"/><circle cx="41" cy="65.4" r="1.2" fill="#fff"/><circle cx="63" cy="65.4" r="1.2" fill="#fff"/>`
};
const MOUTH = {
  soft: `<path d="M45 81q5 4 10 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
  open: `<path d="M44 79q6 10 12 0z" fill="#e2566f" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`,
  o: `<ellipse cx="51" cy="82" rx="2.4" ry="2.8" fill="none" stroke="${INK}" stroke-width="2.4"/>`
};
const FACE = {
  normal: [EYES.open, MOUTH.soft, 12],
  happy: [EYES.smile, MOUTH.open, 12],
  think: [EYES.up, MOUTH.o, 30],
  cheer: [EYES.smile, MOUTH.open, 6],
  wave: [EYES.smile, MOUTH.soft, 12]
};
const STAR = 'M0-7L1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8z';

export function mimi(mood = 'normal', size = 64) {
  const [eyes, mouth, tilt] = FACE[mood] || FACE.normal;
  const extra =
    mood === 'cheer' ? `<g class="sparkle" fill="#f5b800" stroke="${INK}" stroke-width="1.4"><path transform="translate(10 40)" d="${STAR}"/><path transform="translate(91 46) scale(.8)" d="${STAR}"/><path transform="translate(86 16) scale(.6)" d="${STAR}"/></g>` :
    mood === 'wave' ? `<g class="paw"><ellipse cx="88" cy="62" rx="8" ry="9" fill="#fff" stroke="${INK}" stroke-width="3"/></g>` : '';
  return `<svg class="mimi mimi-${mood}" viewBox="0 0 100 108" width="${size}" height="${Math.round(size * 1.08)}" aria-hidden="true" focusable="false">
    <g class="ear-l" transform="rotate(-12 36 56)"><ellipse cx="36" cy="30" rx="11" ry="27" fill="#fff" stroke="${INK}" stroke-width="3"/><ellipse cx="36" cy="33" rx="5" ry="18" fill="#ffc2cf"/></g>
    <g class="ear-r" style="--tilt:${tilt}deg" transform="rotate(${tilt} 64 56)"><ellipse cx="64" cy="30" rx="11" ry="27" fill="#fff" stroke="${INK}" stroke-width="3"/><ellipse cx="64" cy="33" rx="5" ry="18" fill="#ffc2cf"/><circle cx="67" cy="11" r="5" fill="#f5b800" stroke="${INK}" stroke-width="2"/></g>
    <ellipse cx="50" cy="75" rx="35" ry="29" fill="#fff" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="29" cy="80" rx="6" ry="3.6" fill="#ff9fb2" opacity=".75"/><ellipse cx="71" cy="80" rx="6" ry="3.6" fill="#ff9fb2" opacity=".75"/>
    ${eyes}${mouth}${extra}
  </svg>`;
}
