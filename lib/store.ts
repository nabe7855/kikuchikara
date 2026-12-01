'use client';

// 練習の記録と設定。この端末のブラウザ（localStorage）にだけ保存する。
import { useSyncExternalStore } from 'react';
import type { PurposeId, SkillId } from './data';

export type Kind = 'nod' | 'wait' | 'respond';
export type LogItem = { i: number; kind: Kind; ok: boolean; cut: boolean; picked?: string };
export type Parts = Record<Kind, [ok: number, total: number]>;
export type Rec = {
  id: string; scn: string; date: string; score: number;
  parts: Parts; interrupts: number; log: LogItem[];
  cleared?: SkillId; title?: string;
};
export type Settings = { voice: boolean; rate: number; guide: boolean };
export type Store = {
  ready: boolean; // ブラウザの保存内容を読み込んだあとだけ true
  history: Rec[];
  settings: Settings;
  onboarded: boolean;
  purpose: PurposeId | null;
};

const KEY = 'kikuchikara.v1';
const DEFAULTS: Settings = { voice: true, rate: 1, guide: true };
const SERVER: Store = { ready: false, history: [], settings: DEFAULTS, onboarded: true, purpose: null };

let state: Store | null = null;
const listeners = new Set<() => void>();

function load(): Store {
  let raw: Partial<Store> = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* 保存が使えない環境でも動かす */ }
  const history = Array.isArray(raw.history) ? raw.history : [];
  return {
    ready: true,
    history,
    settings: { ...DEFAULTS, ...(raw.settings || {}) },
    onboarded: raw.onboarded ?? history.length > 0,
    purpose: raw.purpose ?? null
  };
}

export function getStore(): Store {
  if (typeof window === 'undefined') return SERVER;
  if (!state) state = load();
  return state;
}

export function setStore(fn: (s: Store) => Partial<Store>): Store {
  const prev = getStore();
  state = { ...prev, ...fn(prev) };
  try {
    const { history, settings, onboarded, purpose } = state;
    localStorage.setItem(KEY, JSON.stringify({ history, settings, onboarded, purpose }));
  } catch { /* 容量不足などは無視 */ }
  listeners.forEach((l) => l());
  return state;
}

export function setSettings(patch: Partial<Settings>) {
  setStore((s) => ({ settings: { ...s.settings, ...patch } }));
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useStore(): Store {
  return useSyncExternalStore(subscribe, getStore, () => SERVER);
}
