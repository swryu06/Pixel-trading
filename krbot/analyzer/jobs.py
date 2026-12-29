#!/usr/bin/env python3
"""서버에서 5분마다 한 번 도는 일 (systemd krbot-tick.timer) · 주문 없음.

차례: ① 서버 앱의 실전 기록 옮기기 → ② 미국 마감 뒤 하루 한 번 미국 v1.0 모의 → ③ 정해진 시각이면 분석(16:30)·텔레그램(15:35 · 20:00 · 06:10, 겨울 06:25)
한 가지가 실패해도 나머지는 계속.

  python3 -m analyzer.jobs --data /var/lib/krbot --in /run/krbot
"""
import argparse
import datetime as dt
import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from analyzer import app_import, notifier  # noqa: E402
from bots import us_bot  # noqa: E402
from core.db import DB  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))


def us_due(db, now):
    """미국 마감 판단 시각(뉴욕 16:20)이 지난 가장 최근 평일을 아직 안 했으면 그 날짜. 실패하면 20분마다 다시."""
    d = dt.date.fromisoformat(us_bot.ny_date(now))
    while d.weekday() >= 5 or us_bot.ny_ts(d.isoformat(), 16, 20) > now:
        d -= dt.timedelta(days=1)
    day, st = d.isoformat(), db.kv_get('us_v1_job', {}) or {}
    return None if st.get('day') == day or now - (st.get('try') or 0) < 1200 else day


def main(argv=None, v1=None, step=None, now=None):
    ap = argparse.ArgumentParser(description='5분마다 도는 일 (기록 옮기기 · 미국 모의 · 분석 · 텔레그램)')
    ap.add_argument('--data', default=os.path.join(ROOT, 'db'))
    ap.add_argument('--in', dest='src', default='')
    a = ap.parse_args(argv)
    now = time.time() if now is None else now
    path = os.path.join(a.data, 'trades.db')
    db = DB(path)
    bad = 0

    def part(name, f):
        nonlocal bad
        try:
            f()
        except Exception as e:
            bad += 1
            print(f'{name} 실패: {type(e).__name__}', flush=True)
            try:
                db.c.rollback()
            except Exception:
                pass

    def imp():
        p = os.path.join(a.src, 'app.json')
        if a.src and os.path.exists(p):
            with open(p, encoding='utf-8') as f:
                n = app_import.run(db, json.load(f))
            if any(n.values()):
                print('실전 기록 새로', n, flush=True)

    def us():
        day = us_due(db, now)
        if not day:
            return
        db.kv_set('us_v1_job', {**(db.kv_get('us_v1_job', {}) or {}), 'try': now})
        if (v1 or us_bot.main)(['--v1', '--log-db', path, '--v1-db', os.path.join(a.data, 'us_v1.db')]) == 0:
            db.kv_set('us_v1_job', {'day': day, 'try': now})
    part('기록 옮기기', imp)
    part('미국 모의', us)
    part('보고', lambda: (step or notifier.step)(db, dt.datetime.fromtimestamp(now, KST), proposal_path=os.path.join(a.data, 'proposal.json')))
    db.close()
    return 0 if not bad else 1


if __name__ == '__main__':
    sys.exit(main())
