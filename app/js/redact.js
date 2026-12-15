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
