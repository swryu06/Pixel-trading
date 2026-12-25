# 🪧 v226.13 결과 간판 글꼴: NanumSquareRound Bold(SIL OFL) 를 작게 잘라 woff2 로 (LTE) · pip install fonttools brotli
# 바꾼 판이라 OFL 예약 이름(Nanum)을 안 쓰고 PTSignRound 로 바꿈 · 실행: python3 scripts/fxfont.py
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
src='/usr/share/fonts/truetype/nanum/NanumSquareRoundB.ttf'
text=''.join(chr(c) for c in range(0x20,0x7f))+'\u2212\u00b7\u20a9\u2026\u2013'+'원손절목표확신관망회피만거절맞음건도현다인'
opts=subset.Options(); opts.flavor='woff2'; opts.layout_features=['kern','liga']; opts.name_IDs=['*']; opts.hinting=False; opts.desubroutinize=True; opts.notdef_outline=True
f=TTFont(src); s=subset.Subsetter(opts); s.populate(text=text); s.subset(f)
# 원본에 수학 빼기(U+2212)가 없음 → 같은 너비의 줄표(–) 모양으로 이어 줌 ('손절 −1.5%' 가 폰 글꼴로 섞이지 않게)
for t in f['cmap'].tables:
    if t.isUnicode() and 0x2013 in t.cmap: t.cmap[0x2212]=t.cmap[0x2013]
# OFL Reserved Font Name 'Nanum' -> rename modified (subset) version
NEW='PTSignRound'
for r in f['name'].names:
    if r.nameID in (1,16): r.string=NEW
    elif r.nameID==4: r.string=NEW+' Bold'
    elif r.nameID==6: r.string=NEW+'-Bold'
    elif r.nameID==3: r.string='1.000;'+NEW+'-Bold;subset'
    elif r.nameID==2 and r.toUnicode()=='Regular': r.string='Bold'
f.flavor='woff2'; f.save(sys.argv[1] if len(sys.argv)>1 else "app/fonts/PTSignRound-Bold.woff2")
