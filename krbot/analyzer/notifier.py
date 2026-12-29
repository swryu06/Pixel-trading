#!/usr/bin/env python3
"""텔레그램 요약 (KST): 15:35 국장 마감 · 20:00 3개 시장 통합 + 승인 대기 제안 · 06:10 미장 마감.

- 글은 trades.db 와 config/proposal.json 만 보고 만듦 (키·토큰·계좌번호는 글에 넣지 않음).
- 보내기는 core.notify (환경변수 KRBOT_TG_TOKEN · KRBOT_TG_CHAT · 없으면 화면에만).
- --loop: 하루에 한 번씩만 보냄 (notify_sent 표에 적어 다시 켜도 두 번 안 보냄). 16:30 에는 분석기를 한 번 돌림 (proposal.json 만 씀).

쓰는 법 (krbot/ 에서):
  python3 -m analyzer.notifier --kind kr_close --dry     # 글만 보기 (안 보냄)
  python3 -m analyzer.notifier --kind daily              # 지금 한 번 보내기
  python3 -m analyzer.notifier --kind us_close --dry
  python3 -m analyzer.notifier --loop                    # 15:35 · 20:00 · 06:10 에 자동
"""
import argparse
import datetime as dt
import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core import notify as tg  # noqa: E402
from core.db import DB  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
PROPOSAL = os.path.join(ROOT, 'config', 'proposal.json')
# (종류, 시각, 보내는 요일) · 요일 0=월
SCHEDULE = (('us_close', dt.time(6, 10), (1, 2, 3, 4, 5)),   # 미국 월~금 장 → 한국 화~토 아침
            ('kr_close', dt.time(15, 35), (0, 1, 2, 3, 4)),
            ('advisor', dt.time(16, 30), (0, 1, 2, 3, 4, 5, 6)),
            ('daily', dt.time(20, 0), (0, 1, 2, 3, 4, 5, 6)))
GRACE_MIN = 45  # 이 시간 안에 못 보냈으면 그날은 건너뜀 (늦은 글 안 보냄)
KINDS = ('kr_close', 'daily', 'us_close')


def won(x):
    return f'{x:+,.0f}원'


def _safe_lines(db):
    out = []
    for r in db.c.execute('SELECT bot, errors, last_code FROM safe_mode WHERE halted=1 ORDER BY bot'):
        out.append(f'🚨 {r[0]} 안전 모드 (매수 정지 · 매도는 계속)')
    return out


def kr_lines(db, day):
    rows = [dict(r) for r in db.c.execute("SELECT * FROM trade_log WHERE market='kr' AND trade_date=? ORDER BY id", (day,))]
    ent = [r for r in rows if r['event'] == 'entry']
    ex = [r for r in rows if r['event'] == 'exit']
    sk = [r for r in rows if r['event'] == 'skip']
    eq = db.c.execute("SELECT equity_krw FROM equity_daily WHERE trade_date=? AND ticker='*' ORDER BY mode LIMIT 1", (day,)).fetchone()
    L = []
    if not rows and not eq:
        return ['거래 없음']
    L.append(f'매수 {len(ent)}건 · 매도 {len(ex)}건 · 건너뜀 {len(sk)}건')
    if ex:
        L.append(f"손익 {won(sum(r['pnl'] or 0 for r in ex))} (이긴 것 {sum(1 for r in ex if (r['pnl'] or 0) > 0)}/{len(ex)})")
    for r in ex:
        L.append(f"· {r['symbol']} {r['reason_tag']} {(r['pnl_pct'] or 0):+.2f}%")
    for r in sk:
        L.append(f"· {r['symbol']} 건너뜀 ({r['reason_tag']})")
    if eq:
        L.append(f'자산 {eq[0]:,.0f}원')
    return L


def us_lines(db, day):
    """day = 미국 거래일 (뉴욕 날짜). 그날 체결과 가장 최근 자산."""
    rows = [dict(r) for r in db.c.execute("SELECT * FROM trade_log WHERE market='us' AND bot='us_v1' AND trade_date=? ORDER BY id", (day,))]
    eq = db.c.execute("SELECT day, equity, bh, deposits, lev_pct FROM us_equity WHERE bot='us_v1' AND day<=? ORDER BY day DESC LIMIT 1", (day,)).fetchone()
    if not rows and not eq:
        return ['기록 없음']
    L = []
    for r in rows:
        usd = (r['qty'] or 0) * (r['fill_px'] or 0)
        L.append(f"· {r['symbol']} {'매수' if r['side'] == 'BUY' else '매도'} ${usd:,.2f} ({r['reason_tag']})")
    if not rows:
        L.append('체결 없음')
    if eq:
        dep = eq[3] or 0
        L.append(f"자산 ${eq[1]:,.2f}" + (f" ({(eq[1] / dep - 1) * 100:+.2f}%)" if dep > 0 else '') + f" · 레버리지 {eq[4] or 0:.0f}% ({eq[0]})")
    return L


def crypto_lines(db, day):
    if not db.c.execute("SELECT 1 FROM trade_log WHERE market='crypto' LIMIT 1").fetchone():
        return ['자료 없음']
    ex = [dict(r) for r in db.c.execute("SELECT * FROM trade_log WHERE market='crypto' AND trade_date=? AND event='exit'", (day,))]
    n = db.c.execute("SELECT COUNT(*) FROM trade_log WHERE market='crypto' AND trade_date=? AND event='entry'", (day,)).fetchone()[0]
    if not ex and not n:
        return ['오늘 기록 없음']
    return [f"매수 {n}건 · 매도 {len(ex)}건 · 손익 {won(sum(r['pnl'] or 0 for r in ex))}"]


def proposal_lines(path=PROPOSAL):
    try:
        with open(path, encoding='utf-8') as f:
            obj = json.load(f)
    except (OSError, ValueError):
        return ['제안 파일 없음']
    pend = [i for s in (obj.get('sections') or {}).values() for i in s.get('items') or [] if i.get('status') == 'pending_approval']
    if not pend:
        return ['승인 기다리는 제안 없음']
    L = [f'승인 기다리는 제안 {len(pend)}건 (자동 적용 안 함)']
    for i in pend[:8]:
        L.append(f"· [{i['market']}] {i['target']} {i['param']}: {i['current_value']} → {i['proposed_value']} (표본 {i['sample_size']})")
    if len(pend) > 8:
        L.append(f'· … {len(pend) - 8}건 더')
    return L


def kr_close_text(db, day):
    return '\n'.join([f'🇰🇷 국장 마감 {day} (모의)'] + kr_lines(db, day) + _safe_lines(db))


def us_close_text(db, kst_day):
    us_day = (dt.date.fromisoformat(kst_day) - dt.timedelta(days=1)).isoformat()
    return '\n'.join([f'🇺🇸 미장 마감 {us_day} (모의)'] + us_lines(db, us_day) + _safe_lines(db))


def daily_text(db, day, proposal_path=PROPOSAL):
    us_day = (dt.date.fromisoformat(day) - dt.timedelta(days=1)).isoformat()
    L = [f'📊 통합 리포트 {day} (모의)', '🇰🇷 국내'] + kr_lines(db, day) + ['🇺🇸 미국'] + us_lines(db, us_day) + ['🪙 코인'] + crypto_lines(db, day)
    return '\n'.join(L + ['📝 제안'] + proposal_lines(proposal_path) + _safe_lines(db))


def build(db, kind, now, proposal_path=PROPOSAL):
    day = now.date().isoformat()
    if kind == 'kr_close':
        return kr_close_text(db, day)
    if kind == 'us_close':
        return us_close_text(db, day)
    if kind == 'daily':
        return daily_text(db, day, proposal_path)
    raise ValueError('kind 는 kr_close / daily / us_close')


# ── 하루 한 번 ──
def sent(db, kind, day):
    return db.c.execute('SELECT 1 FROM notify_sent WHERE kind=? AND day=?', (kind, day)).fetchone() is not None


def mark(db, kind, now):
    db.c.execute('INSERT OR IGNORE INTO notify_sent VALUES (?,?,?)', (kind, now.date().isoformat(), now.isoformat(timespec='seconds')))
    db.c.commit()


def due(db, now):
    """지금 보낼 종류들 (정해진 시각 ~ 45분 안 · 오늘 아직 안 보낸 것)."""
    out = []
    for kind, at, days in SCHEDULE:
        t0 = dt.datetime.combine(now.date(), at, now.tzinfo)
        if now.weekday() in days and t0 <= now < t0 + dt.timedelta(minutes=GRACE_MIN) and not sent(db, kind, now.date().isoformat()):
            out.append(kind)
    return out


def step(db, now, send=tg.send, proposal_path=PROPOSAL, advisor=None):
    """루프 한 바퀴. 돌려줌: 이번에 한 종류들."""
    done = []
    for kind in due(db, now):
        mark(db, kind, now)  # 먼저 적음 (보내다 죽어도 두 번 안 보냄)
        try:
            if kind == 'advisor':
                (advisor or _advisor)(db, now, proposal_path)
            else:
                send(build(db, kind, now, proposal_path))
        except Exception as e:
            print(now.strftime('%H:%M'), f'{kind} 실패: {type(e).__name__}', flush=True)
        done.append(kind)
    return done


def _advisor(db, now, proposal_path):
    from analyzer import param_advisor as pa
    pa.run(db, proposal_path, now=now, bars=pa.yahoo_bars())


def loop(db, clock=None, sleep=time.sleep, send=tg.send, proposal_path=PROPOSAL, rounds=None):
    clock = clock or (lambda: dt.datetime.now(KST))
    n = 0
    while rounds is None or n < rounds:
        step(db, clock(), send, proposal_path)
        sleep(30)
        n += 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='텔레그램 요약 (15:35 · 20:00 · 06:10 KST)')
    ap.add_argument('--db', default=os.path.join(ROOT, 'db', 'trades.db'))
    ap.add_argument('--proposal', default=PROPOSAL)
    ap.add_argument('--kind', choices=KINDS)
    ap.add_argument('--date', help='YYYY-MM-DD (KST · 기본 오늘)')
    ap.add_argument('--dry', action='store_true', help='글만 보여 주고 안 보냄')
    ap.add_argument('--loop', action='store_true')
    a = ap.parse_args(argv)
    db = DB(a.db)
    if a.loop:
        print('리포트 루프 시작 (KST 06:10 · 15:35 · 16:30 분석 · 20:00)', flush=True)
        loop(db, proposal_path=a.proposal)
        return 0
    if not a.kind:
        ap.error('--kind 또는 --loop 가 필요')
    now = dt.datetime.now(KST)
    if a.date:
        now = dt.datetime.combine(dt.date.fromisoformat(a.date), now.timetz())
    text = build(db, a.kind, now, a.proposal)
    if a.dry:
        print(text)
        return 0
    print('보냄:', tg.send(text))
    return 0


if __name__ == '__main__':
    sys.exit(main())
