#!/usr/bin/env python3
"""relay/krbot-files.txt 를 다시 만듦 (서버가 받을 krbot 파일 · sha256). krbot/ 을 고치면 꼭 돌릴 것 (시험이 지킴)."""
import hashlib
import os
import sys

R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def make():
    out = []
    for b, ds, fs in os.walk(os.path.join(R, 'krbot')):
        ds[:] = sorted(d for d in ds if d not in ('tests', '__pycache__'))
        for f in sorted(fs):
            p = os.path.join(b, f)
            if f.endswith(('.py', '.sql')) or f.startswith('settings_') and f.endswith('.json'):
                with open(p, 'rb') as h:
                    out.append(f"{hashlib.sha256(h.read()).hexdigest()} {os.path.relpath(p, os.path.join(R, 'krbot'))}\n")
    return ''.join(out)


if __name__ == '__main__':
    with open(os.path.join(R, 'relay', 'krbot-files.txt'), 'w', encoding='utf-8') as f:
        f.write(make())
    print(len(make().splitlines()), '개')
    sys.exit(0)
