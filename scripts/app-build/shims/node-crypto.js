// 브라우저용 대체: breaker.ts 는 같은 도구 호출인지 비교하려고만 해시를 씁니다.
// 같은 입력 → 같은 값이면 충분하므로 FNV-1a(64비트) 해시로 대신합니다.
export function createHash() {
  let data = '';
  return {
    update(s) { data += String(s); return this; },
    digest() {
      let h = 0xcbf29ce484222325n; const p = 0x100000001b3n;
      for (const b of new TextEncoder().encode(data)) { h ^= BigInt(b); h = (h * p) & 0xffffffffffffffffn; }
      return h.toString(16).padStart(16, '0');
    },
  };
}
