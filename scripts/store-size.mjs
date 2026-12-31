#!/usr/bin/env node
// 💽 v228.140 작은 저장소(localStorage) 크기 재기
//  node scripts/store-size.mjs                 → 코드에서 기록 이름을 모아 대략 크기(보관 한도 × 줄 크기)로 순위
//  node scripts/store-size.mjs --dump file.json → 실제 크기 (백업 파일 { data: { 이름: 글 } } · 또는 localStorage 통째 { 'pt.이름': 글 })
//  칸: 어디 (큰 저장소 v180 · 큰 저장소 v228.140 · 옮길 수 있음 · 폰 저장소 고정) · KB · 정의한 파일
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const js = join(root, 'app', 'js');
globalThis.localStorage ??= { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
const S = await import(join(js, 'store.js'));
const QUOTA = S.QUOTA_BYTES, ROW = 220;
const MORE = new Set(S.MORE_KEYS), BASE = new Set(S.IDB_KEYS.filter(k => !MORE.has(k)));

// ① 이름 모으기
const names = new Map(); // 이름 → { files:Set, cap }
const add = (k, f, cap = 0) => { const o = names.get(k) || { files: new Set(), cap: 0 }; o.files.add(f); o.cap = Math.max(o.cap, cap); names.set(k, o); };
const RE_CALL = /\b(?:S\.)?(?:load|save|append|appendMany|rawOf|remove)\(\s*'([A-Za-z0-9_]{2,40})'/g;
const RE_CONST = /\b(?:key|log|bk|st|arc|gk|wk|lastKey)\s*:\s*'([A-Za-z0-9_]{3,40})'/g;
const RE_CAP = /\b(?:keep\w*|\w*Cap|max\w*)\s*:\s*(\d{2,6})\b/g;
// 보관 한도: 이름이 적힌 그 줄의 keep·…Cap·max 숫자 (상수 묶음은 보통 한 줄) · 없으면 0 (기본 크기)
for (const f of readdirSync(js).filter(x => x.endsWith('.js') && x !== 'store.js')) {
  for (const line of readFileSync(join(js, f), 'utf8').split('\n')) {
    let cap = 0; for (const m of line.matchAll(RE_CAP)) cap = Math.max(cap, Math.min(+m[1], 20000));
    for (const m of line.matchAll(RE_CALL)) add(m[1], f, 0);
    for (const m of line.matchAll(RE_CONST)) if (/[A-Z]|Log|Book|St$/.test(m[1])) add(m[1], f, cap);
  }
}
for (const k of S.IDB_KEYS) if (!names.has(k)) add(k, '(store.js)');

// ② 크기: 실제(덤프) 또는 대략
const di = process.argv.indexOf('--dump');
let real = null;
if (di > 0) {
  const o = JSON.parse(readFileSync(process.argv[di + 1], 'utf8'));
  const d = o && o.data && typeof o.data === 'object' ? o.data : o;
  real = new Map(Object.entries(d).map(([k, v]) => [k.replace(/^pt\./, ''), S.strBytes(String(k)) + S.strBytes(typeof v === 'string' ? v : JSON.stringify(v))]));
  for (const k of real.keys()) if (!names.has(k)) add(k, '(덤프)');
}
const est = (k, o) => {
  if (real) return real.get(k) || 0;
  const r = S.RETENTION[k]; if (r?.max) return r.kind === 'bytes' ? r.max : r.max * (k === 'preds' ? 370 : ROW);
  if (/(Log|Book|Hist|log)$/.test(k)) return Math.max(8192, Math.min(2e6, (o.cap || 300) * ROW)); // 늘기만 하는 기록
  return Math.max(1024, Math.min(2e6, (o.cap || 10) * ROW)); // 상태·설정 (보통 작음)
};
const where = k => (BASE.has(k) ? '큰 저장소 (v180)' : MORE.has(k) ? '큰 저장소 (v228.140)' : S.spillOk(k) ? '옮길 수 있음 (가득 차면)' : '폰 저장소 고정');
const rows = [...names].map(([k, o]) => ({ k, bytes: est(k, o), at: where(k), files: [...o.files].slice(0, 3).join(',') })).filter(x => x.bytes > 0).sort((a, b) => b.bytes - a.bytes);
const kb = b => (b / 1024).toFixed(0).padStart(6);
const lsNow = rows.filter(x => !BASE.has(x.k)), lsAfter = rows.filter(x => !BASE.has(x.k) && !MORE.has(x.k));
const sum = a => a.reduce((s, x) => s + x.bytes, 0);
console.log(`💽 ${real ? '실제' : '최대 어림 (보관 한도까지 찼을 때 · 줄당 ' + ROW + 'B)'} · 기록 ${rows.length}개 · 폰 저장소 약 ${(QUOTA / 1048576).toFixed(0)}MiB`);
console.log(`  폰 저장소 (v228.139): ${kb(sum(lsNow))}KB ≈ ${Math.round(sum(lsNow) / QUOTA * 100)}%  →  (v228.140 고정 목록 뒤): ${kb(sum(lsAfter))}KB ≈ ${Math.round(sum(lsAfter) / QUOTA * 100)}%  (그래도 ${S.SPILL.hi}%↑ 면 켤 때 ${S.SPILL.lo}% 밑까지 더 옮김)`);
console.log('   KB  어디                     이름                       파일');
for (const x of rows.slice(0, +(process.argv[process.argv.indexOf('--top') + 1]) || 40)) console.log(`${kb(x.bytes)}  ${x.at.padEnd(22)}  ${x.k.padEnd(26)} ${x.files}`);
