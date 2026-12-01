// 読み上げにかかるおおよその時間（ミリ秒）。rate は話す速さ（1 がふつう）。
export function estMs(text: string, rate = 1) {
  const pauses = (text.match(/[、。…]/g) || []).length;
  return Math.max(1200, (text.length * 150 + pauses * 120) / rate + 300);
}
