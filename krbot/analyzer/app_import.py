#!/usr/bin/env python3
"""서버 앱의 매매 기록을 trade_log 로 옮김 (읽기만 · 키 없음).

두 단계 (권한을 나눔):
  1) feed   : root 가 잠깐 실행. 서버 거울(/var/lib/pt-srv/mirror)에서 **정한 칸만** 골라 작은 JSON 하나로. 텔레그램 토큰만 따로 한 파일로.
              빗썸·토스·Claude 키는 읽어도 어디에도 안 씀. 링크(symlink)는 따라가지 않음.
  2) import : krbot 사용자가 실행. 그 JSON 을 trades.db 의 trade_log 에 넣음 (같은 기록은 한 번만).

봇 이름: crypto (코인 · 유진 등) · app_kr (국내 3칸 실전) · app_us (미국 v1.0 실전). 모의 봇 kr_bot · us_v1 과 안 섞임.
"""
import datetime as dt
import json
import os
import stat
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

KST = dt.timezone(dt.timedelta(hours=9))
MIRROR, SECRETS = '/var/lib/pt-srv/mirror', '/etc/pt-srv/secrets.json'
CAP = 32 << 20
NUM, TXT = (int, float), (str,)
FIELDS = {  # 이 칸만 옮김 (나머지는 버림)
    'journal': {'at': TXT, 'opened': TXT, 'pid': NUM + TXT, 'market': TXT, 'entry': NUM, 'exit': NUM, 'pnl': NUM, 'pct': NUM, 'why': TXT, 'via': TXT, 'holdMin': NUM, 'conf': NUM, 'mode': TXT, 'maxPct': NUM, 'gone': NUM + (bool,)},
    'us': {'id': TXT, 'd': TXT, 't': NUM, 'wal': TXT, 'sym': TXT, 'side': TXT, 'why': TXT, 'px': NUM, 'qty': NUM, 'usd': NUM, 'cost': NUM, 'pnl': NUM, 'netPct': NUM, 'live': (bool,)},
    'kr': {'at': NUM, 'd': TXT, 'mode': TXT, 't': TXT, 'strat': TXT, 'ev': TXT, 'tag': TXT, 'side': TXT, 'qty': NUM, 'px': NUM, 'comm': NUM, 'tax': NUM, 'pnl': NUM, 'pnlPct': NUM, 'cid': TXT},
    'rej': {'id': TXT, 't': NUM, 'm': TXT, 'tag': TXT, 'net': NUM, 'win': NUM, 'px': NUM, 'md': TXT, 'set': TXT},  # 하준 급등 사냥 탈락 태그 ('샀다면' 결과)
    'pos': {'id': NUM + TXT, 'market': TXT, 'entry': NUM, 'openedAt': NUM, 'mode': TXT, 'via': TXT, 'conf': NUM},
}
REJ = {'top10': 'hunt_top10', 'wick': 'hunt_wick', 'btc': 'hunt_btc', 'few': 'hunt_few30', 'twice': 'hunt_twice'}  # 10분 고점 · 윗꼬리 · BTC 역풍 · 60초 30건 · 2번 연속


def _read(path, cap=CAP):
    """보통 파일만 · 링크 안 따라감 · 크기 한도."""
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as f:
        s = os.fstat(f.fileno())
        if not stat.S_ISREG(s.st_mode) or s.st_size > cap:
            raise OSError('보통 파일이 아니거나 너무 큼')
        return f.read(cap + 1).decode('utf-8')


def _pick(rows, kind, last=2000):
    spec, out = FIELDS[kind], []
    for r in (rows if isinstance(rows, list) else [])[-last:]:
        if isinstance(r, dict):
            out.append({k: (r[k][:60] if isinstance(r[k], str) else r[k]) for k, t in spec.items() if isinstance(r.get(k), t)})
    return out


def _write(path, obj, uid=None, gid=None):
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix='.feed-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False)
            if uid is not None:
                os.fchown(f.fileno(), uid, gid)
            os.fchmod(f.fileno(), 0o400)
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


def read_mirror(mirror=MIRROR):
    """거울 → 정한 칸만. 거울이 없으면 None."""
    try:
        meta = json.loads(_read(os.path.join(mirror, 'meta.json')))
    except (OSError, ValueError):
        return None

    def get(k):
        v = (meta.get('keys') or {}).get(k)
        f = v.get('file') if isinstance(v, dict) and not v.get('del') else None
        if not isinstance(f, str) or '/' in f or f.startswith('.'):
            return None
        try:
            return json.loads(_read(os.path.join(mirror, 'v', f)))
        except (OSError, ValueError):
            return None
    d = lambda x: x if isinstance(x, dict) else {}  # noqa: E731
    st, se, at = d(get('state')), d(get('settings')), [v.get('at') for v in (meta.get('keys') or {}).values() if isinstance(v, dict) and isinstance(v.get('at'), NUM)]
    return {'asof': max(at) if at else None, 'has_journal': 'journal' in (meta.get('keys') or {}), 'journal': _pick(get('journal'), 'journal'), 'pos': _pick(st.get('positions'), 'pos'),
            'rej': _pick(d(get('huntSt')).get('trows'), 'rej'),
            'us': _pick(d(get('stockLive')).get('trades'), 'us'), 'kr': _pick(d(get('stockKr')).get('journal'), 'kr'),
            'settings': {k: se[k] for k in ('minConfidence', 'timeStopMin') if isinstance(se.get(k), NUM) and not isinstance(se.get(k), bool)}}


def feed(out_dir, mirror=MIRROR, secrets=SECRETS, uid=None, gid=None):
    """root 단계. out_dir/app.json · out_dir/tg.json 만 씀. 돌려줌: 무엇이 있었는지 (값은 안 찍음)."""
    m = read_mirror(mirror)
    if m is not None:
        _write(os.path.join(out_dir, 'app.json'), m, uid, gid)
    tg = False
    try:
        j = json.loads(_read(secrets, 1 << 20))
        if isinstance(j.get('tgToken'), str) and j['tgToken'] and j.get('tgChat'):
            _write(os.path.join(out_dir, 'tg.json'), {'token': j['tgToken'], 'chat': str(j['tgChat'])}, uid, gid)
            tg = True
    except (OSError, ValueError, AttributeError):
        pass
    return {'app': m is not None, 'tg': tg}


def _iso(ms):
    return dt.datetime.fromtimestamp(ms / 1000, KST).isoformat(timespec='seconds')


def run(db, obj):
    """app.json 내용 → trade_log. 돌려줌: 새로 넣은 수 {crypto, us, kr}."""
    from analyzer import param_advisor as pa
    n = {'crypto': 0, 'us': 0, 'kr': 0}
    T, mode = [], lambda x: 'live' if x == 'live' else 'dry'
    sym = lambda m: str(m or '?').split('-')[-1]  # noqa: E731
    for r in obj.get('journal') or []:
        if r.get('gone') or not r.get('at') or not isinstance(r.get('pct'), NUM):
            continue
        k = f"{r.get('pid', '')}-{r['at']}"
        T.append({'id': 'j' + k, 'ts': r['at'], 'symbol': sym(r.get('market')), 'event': 'exit', 'side': 'SELL', 'reason_tag': r.get('why') or 'unknown', 'strategy': r.get('via') or 'meeting', 'fill_px': r.get('exit'),
                  'pnl': r.get('pnl'), 'pnl_pct': r['pct'], 'mfe_pct': r.get('maxPct'), 'mode': mode(r.get('mode')), **{a: r[b] for a, b in (('conf', 'conf'), ('hold_min', 'holdMin')) if b in r}})
        if r.get('opened'):
            T.append({'id': f"e{r.get('pid') or r['opened']}", 'ts': r['opened'], 'symbol': sym(r.get('market')), 'event': 'entry', 'side': 'BUY', 'reason_tag': r.get('via') or 'meeting', 'strategy': r.get('via') or 'meeting', 'fill_px': r.get('entry'), 'mode': mode(r.get('mode'))})
    for p in obj.get('pos') or []:
        if p.get('openedAt'):
            T.append({'id': f"e{p.get('id') or _iso(p['openedAt'])}", 'ts': _iso(p['openedAt']), 'symbol': sym(p.get('market')), 'event': 'entry', 'side': 'BUY', 'reason_tag': p.get('via') or 'meeting', 'strategy': p.get('via') or 'meeting', 'fill_px': p.get('entry'), 'mode': mode(p.get('mode'))})
    if obj.get('has_journal'):
        s = obj.get('settings') or {}
        x = {'trades': T, 'settings': {**({'conf_min': s['minConfidence']} if 'minConfidence' in s else {}), **({'time_stop_min': s['timeStopMin']} if s.get('timeStopMin') else {})}}
        if obj.get('asof'):
            x['asof'] = _iso(obj['asof'])
        n['crypto'] = pa.import_crypto(db, x)[0]

    def put(market, bot, cid, **kw):
        if db.c.execute('SELECT 1 FROM trade_log WHERE bot=? AND client_order_id=?', (bot, cid)).fetchone():
            return
        try:
            db.log_trade(market=market, bot=bot, client_order_id=cid, **kw)
            n[market] += 1
        except Exception:
            db.c.rollback()
    for r in obj.get('rej') or []:  # 산 것이 아님: event='skip' · 봇 이름도 따로 (crypto 성적·거래 수에 안 섞임)
        if r.get('tag') not in REJ or not r.get('id') or not r.get('t') or not isinstance(r.get('net'), NUM):
            continue
        ts = _iso(r['t'])
        put('crypto', 'app_hunt', r['id'], ts=ts, trade_date=ts[:10], mode=mode(r.get('md')), symbol=sym(r.get('m')), currency='KRW', event='skip', strategy='hunt', reason_tag=REJ[r['tag']],
            signal_px=r.get('px'), pnl_pct=r['net'], note=json.dumps({'if_bought': 1, 'set': r.get('set') or r['tag']}, ensure_ascii=False))
    for r in obj.get('us') or []:
        if r.get('live') is not True or not r.get('id') or r.get('side') not in ('buy', 'sell'):
            continue
        sell = r['side'] == 'sell'
        put('us', 'app_us', f"{r['id']}-{r.get('t', 0)}"[:90], ts=_iso(r.get('t') or 0), trade_date=r.get('d') or '', mode='live', symbol=r.get('sym') or '?', currency='USD', side='SELL' if sell else 'BUY', event='exit' if sell else 'entry',
            strategy='v1_' + str(r.get('wal') or ''), reason_tag=r.get('why') or 'unknown', qty=r.get('qty') or 0, fill_px=r.get('px'), fee=r.get('cost') or 0, pnl=r.get('pnl') if sell else None, pnl_pct=r.get('netPct') if sell else None)
    for r in obj.get('kr') or []:
        if r.get('mode') != 'live' or r.get('ev') not in ('entry', 'exit') or not r.get('at'):
            continue
        sell = r['ev'] == 'exit'
        put('kr', 'app_kr', f"{r.get('cid') or r.get('t')}-{r['at']}"[:90], ts=_iso(r['at']), trade_date=r.get('d') or _iso(r['at'])[:10], mode='live', symbol=r.get('t') or '?', currency='KRW', side='SELL' if sell else 'BUY', event=r['ev'],
            strategy=r.get('strat'), reason_tag=r.get('tag') or 'unknown', qty=r.get('qty') or 0, fill_px=r.get('px'), fee=(r.get('comm') or 0) + (r.get('tax') or 0), pnl=r.get('pnl') if sell else None, pnl_pct=r.get('pnlPct') if sell else None)
    return n


if __name__ == '__main__':  # root 단계 전용: python3 -I app_import.py feed <폴더> <사용자>
    if len(sys.argv) != 4 or sys.argv[1] != 'feed':
        print('쓰는 법: app_import.py feed <폴더> <사용자>')
        sys.exit(2)
    import pwd
    u = pwd.getpwnam(sys.argv[3])
    r = feed(sys.argv[2], uid=u.pw_uid, gid=u.pw_gid)
    print('서버 기록', '있음' if r['app'] else '없음', '· 텔레그램', '있음' if r['tg'] else '없음')
