// 記録から、クリア状況・つぎの練習・つづけた日数を計算する。
import { PASS, PURPOSES, SCENARIOS, SKILLS, type Scenario, type SkillId } from './data';
import type { Store } from './store';
import { estMs } from './timing';

export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);
export const skillById = (id: string) => SKILLS.find((s) => s.id === id);
export const scenariosOf = (id: SkillId) => SCENARIOS.filter((s) => s.skill === id);
export const purposeOf = (st: Store) => PURPOSES.find((p) => p.id === st.purpose) ?? null;

export const dayKey = (d: string | Date) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
export const fmtDate = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}月${x.getDate()}日`; };

/** その台本の最高点。まだなら -1 */
export const best = (st: Store, id: string) => st.history.filter((h) => h.scn === id).reduce((m, h) => Math.max(m, h.score), -1);
export const clearedSkill = (st: Store, id: SkillId) => scenariosOf(id).every((s) => best(st, s.id) >= PASS);
export const clearedCount = (st: Store) => SKILLS.filter((k) => clearedSkill(st, k.id)).length;
export const practicedToday = (st: Store) => st.history.some((h) => dayKey(h.date) === dayKey(new Date()));

export function streak(st: Store) {
  const days = new Set(st.history.map((h) => dayKey(h.date)));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** まだクリアしていない最初の技術の中から、目的の場面に合う台本を優先して選ぶ */
export function nextLesson(st: Store): Scenario {
  const p = purposeOf(st);
  for (const k of SKILLS) {
    const left = scenariosOf(k.id).filter((s) => best(st, s.id) < PASS);
    if (left.length) return left.find((s) => p?.scenes.includes(s.scene)) ?? left[0];
  }
  return SCENARIOS[SCENARIOS.length - 1];
}

export function minutes(s: Scenario) {
  const ms = s.beats.reduce((t, b) => t + estMs(b.text, 1) + (b.after === 'respond' ? 6000 : 1800), 0);
  return Math.max(1, Math.round(ms / 60000));
}
