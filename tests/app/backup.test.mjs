// 💾 백업 · 불러오기
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, restoreBackup, BACKUP_APP } from '../../app/js/backup.js';

const ls = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), key: i => [...m.keys()][i], get length() { return m.size; }, m }; };

test('백업: 키·비밀번호·지금 상태·캐시는 빼고 기록만', () => {
  const a = ls({ 'pt.settings': JSON.stringify({ claudeKey: 'sk-x', bithumbKey: 'k', bithumbSecret: 's', relayKey: 'r', relayIP: '1.2.3.4', maxOpen: 30 }), 'pt.journal': '[{"pnl":1}]', 'pt.rules': '[]', 'pt.state': '{"positions":[1]}', 'pt.newsCache': '{}', 'other': 'x' });
  const b = makeBackup(a, Date.parse('2026-12-19T00:00:00Z'));
  assert.equal(b.app, BACKUP_APP);
  assert.deepEqual(Object.keys(b.data).sort(), ['journal', 'rules', 'settings']);
  const st = JSON.parse(b.data.settings);
  assert.equal(st.maxOpen, 30);
  for (const k of ['claudeKey', 'bithumbKey', 'bithumbSecret', 'relayKey']) assert.ok(!(k in st), k);
  assert.doesNotMatch(JSON.stringify(b), /sk-x|"s"|bithumbSecret/);
});

test('불러오기: 기록은 덮어쓰고 지금 폰의 키·지금 상태는 그대로, 엉뚱한 파일은 거부', () => {
  const phone = ls({ 'pt.settings': JSON.stringify({ claudeKey: 'mine', bithumbKey: 'bk', maxOpen: 5 }), 'pt.state': '{"positions":[]}' });
  const r = restoreBackup({ app: BACKUP_APP, v: 1, data: { settings: JSON.stringify({ maxOpen: 30, claudeKey: 'evil' }), journal: '[1,2]', state: '{"positions":[9]}', 'bad key': '1', broken: '{' } }, phone);
  assert.deepEqual({ ok: r.ok, n: r.n, why: r.why, partial: r.partial }, { ok: true, n: 2, why: '', partial: false });
  const st = JSON.parse(phone.getItem('pt.settings'));
  assert.equal(st.maxOpen, 30); assert.equal(st.claudeKey, 'mine'); assert.equal(st.bithumbKey, 'bk');
  assert.equal(phone.getItem('pt.journal'), '[1,2]');
  assert.equal(phone.getItem('pt.state'), '{"positions":[]}');
  assert.equal(restoreBackup({ hello: 1 }, phone).ok, false);
  assert.equal(restoreBackup(null, phone).ok, false);
});
