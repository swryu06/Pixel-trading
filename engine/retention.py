"""보관 정책: AI 리서치 보고서처럼 계속 쌓이는 파일을 정리한다.

Munder Difflin (MIT, Copyright (c) 2026 Chaitanya Giri)의 src/shared/retention.ts planReap 을 옮겼다.
원본의 원칙: 기간이 아니라 '개수'로 제한한다 (바쁜 날 하루와 한가한 한 달을 같은 약속으로 다루기 위해).
  1. 가장 최근 max 개는 항상 남긴다
  2. keep_daily_days 가 있으면, 그보다 오래된 것 중 최근 N일은 하루에 하나씩 더 남긴다
  3. min_age 보다 어린 파일은 계획과 상관없이 남긴다 (쓰는 중인 파일 보호)
  4. 나머지는 지운다. 단, 전부 지우는 계획은 거부한다.
"""
import datetime as dt
import logging
import time
from pathlib import Path

log = logging.getLogger("retention")


def plan_reap(files, max_keep, now, keep_daily_days=0, min_age=60):
    """files: [(name, mtime)] → (keep, drop)"""
    srt = sorted(files, key=lambda f: (f[1], f[0]), reverse=True)
    max_keep = max(1, int(max_keep))
    keep, drop, days = [], [], set()
    day = lambda t: dt.date.fromtimestamp(t).isoformat()
    used = 0
    for i, (name, mt) in enumerate(srt):
        if i < max_keep:
            keep.append(name); days.add(day(mt)); continue
        if now - mt < min_age:
            keep.append(name); continue
        if used < keep_daily_days and day(mt) not in days:
            days.add(day(mt)); used += 1; keep.append(name); continue
        drop.append(name)
    if files and not keep:
        return [f[0] for f in srt], []
    return keep, drop


def sweep(directory: Path, pattern="*.md", max_keep=200, keep_daily_days=30):
    if not directory.exists():
        return 0
    files = [(p.name, p.stat().st_mtime) for p in directory.glob(pattern) if p.is_file()]
    _, drop = plan_reap(files, max_keep, time.time(), keep_daily_days)
    for name in drop:
        try:
            (directory / name).unlink()
        except OSError:
            pass
    if drop:
        log.info("보관 정리: %s 에서 %d개 삭제", directory, len(drop))
    return len(drop)
