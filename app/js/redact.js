// 화면·기록에 비밀값이 찍히지 않게: Munder Difflin redactSecrets.ts 원본 + 설정에 넣은 키 자체도 지움
// (빗썸 키는 알려진 접두어가 없어 원본 패턴만으로는 못 잡으므로 값 그대로 등록합니다)
import { redactSecrets } from '../vendor/upstream.mjs';

let known = [];
export function registerSecrets(values) { known = values.filter(v => typeof v === 'string' && v.length >= 8); }
export function redact(text) {
  let s = redactSecrets(String(text ?? ''));
  for (const v of known) s = s.split(v).join('[redacted]');
  return s;
}
// 🔑 키처럼 생긴 것 지우기 (v170 오류 기록용 · 등록 안 된 키도): JWT · sk- 로 시작하는 키 · key=/secret=/password= 뒤 값 · 24자 넘는 영문·숫자 덩어리
export function scrubKeys(text) {
  return String(text ?? '')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[키 지움]')
    .replace(/(?:bot)?\d{6,}:[\w-]{30,}/g, '[키 지움]') // ✈️ v216 텔레그램 봇 토큰
    .replace(/\bsk-[\w-]{8,}/gi, '[키 지움]')
    .replace(/((?:[a-z]*[_-]?key|secret|password|passwd|token|authorization)["']?\s*[:=]\s*["']?)[^\s"'&,;)]+/gi, '$1[지움]')
    .replace(/\b(?:Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, '[키 지움]')
    .replace(/[A-Za-z0-9+/_=]{24,}/g, m => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '[긴 값 지움]' : m));
}
