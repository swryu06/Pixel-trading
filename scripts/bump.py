#!/usr/bin/env python3
"""앱 버전 올리기 (패치 숫자만). 저장소 맨 위에서:  python3 scripts/bump.py 184 185
app/sw.js 의 V, app/js/update.js 의 APP_V, tests 안의 버전 글자를 같이 바꿉니다."""
import sys, glob, re, os
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '')
if len(sys.argv) != 3 or not all(x.isdigit() for x in sys.argv[1:]):
    sys.exit('쓰는 법: python3 scripts/bump.py <지금 패치> <새 패치>   예) 184 185')
a, b = sys.argv[1], sys.argv[2]
pats = [(f"pt-v228.{a}", f"pt-v228.{b}"), (f"pt-v228\\.{a}", f"pt-v228\\.{b}"), (f"'v228.{a}'", f"'v228.{b}'"), (f"'v228\\.{a}'", f"'v228\\.{b}'")]
files = [W + 'app/sw.js', W + 'app/js/update.js'] + glob.glob(W + 'tests/app/*.mjs') + glob.glob(W + 'tests/server/*.mjs')
n = 0
for f in files:
    s = open(f, encoding='utf-8').read(); o = s
    for x, y in pats:
        s = re.sub(re.escape(x) + r'(?!\d)', lambda m, y=y: y, s)  # 뒤에 숫자가 이어지면 안 바꿈 (18 ↔ 184)
    if s != o:
        open(f, 'w', encoding='utf-8').write(s); n += 1
print('바꾼 파일', n)
