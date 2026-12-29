#!/usr/bin/env python3
"""유휴 시간 분석기 (16:30~19:50 KST) · 3개 시장 기록을 보고 **제안만** 적음.

- 읽는 것: trades.db 의 trade_log (+ us_equity · kv) · config/settings_kr.json · settings_us.json (읽기만)
- 쓰는 것: config/proposal.json **하나뿐**. settings_*.json 은 절대 안 고침 (코드가 막고 시험이 지킴).
- 제안은 제안일 뿐: 아무것도 자동으로 적용하지 않음. 사람이 보고 직접 고침.

구간과 최소 표본
- kr     : 최근 30~60 거래일 · 칸마다 청산 20건 이상  → K 값 · 20일선 필터 ON/OFF · 스윙 익절/손절 폭
- us     : 월 1회 · 최근 6~12개월                      → 200일선 휩쏘 횟수 · 80/70 수익 잠금 효율
- crypto : 최근 7~14일 · 청산 50건 이상 또는 48시간 매수 0건 → 신뢰도 문턱 · 손절 폭 · 타임스탑 · AI 비용 대비 수익
표본이 모자라면 status='insufficient_data' 이고 제안 값은 없음. 코인 자료가 없으면 'no_data' (지어내지 않음).

쓰는 법 (krbot/ 에서):
  python3 -m analyzer.param_advisor                       # 분석 → config/proposal.json
  python3 -m analyzer.param_advisor --no-bars             # 야후 일봉 없이 (K 후보는 자료 부족으로 나옴)
  python3 -m analyzer.param_advisor --import-crypto 내보낸파일.json   # 코인 기록 넣기 (아래 import_crypto 설명)
"""
import argparse
import datetime as dt
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core.db import DB  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
PROPOSAL = os.path.join(ROOT, 'config', 'proposal.json')
KR = {'win_days': 60, 'min_days': 30, 'min_trades': 20, 'k_candidates': (0.3, 0.4, 0.5, 0.6, 0.7, 0.8), 'k_min_gain_pct': 1.0, 'group_min': 5}
US = {'win_days': 365, 'min_days': 180, 'whipsaw_days': 14, 'whipsaw_min': 4, 'min_locks': 3, 'lock_gap_pct': 10.0}
CR = {'win_days': 14, 'min_days': 7, 'min_trades': 50, 'no_buy_hours': 48, 'zero_min': 10, 'fresh_hours': 30, 'conf_candidates': tuple(range(50, 95, 5))}
PENDING, NODATA, KEEP = 'pending_approval', 'insufficient_data', 'no_change'


# ── 작은 도구 ──
def kst_time(x):
    """ISO 글 → 한국 시각. 시간대가 없으면 한국 시각으로 봄 · 'Z'(UTC)는 한국 시각으로 바꿈."""
    d = dt.datetime.fromisoformat(str(x).strip().replace('Z', '+00:00'))
    return d.replace(tzinfo=KST) if d.tzinfo is None else d.astimezone(KST)


def pct(vals, p):
    v = sorted(vals)
    if not v:
        return None
    i = (len(v) - 1) * p / 100
    lo, hi = int(i), min(int(i) + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (i - lo)


def avg(vals):
    return sum(vals) / len(vals) if vals else None


def r2(x):
    return None if x is None else round(x, 2)


def half(x):
    return round(x * 2) / 2


def item(market, target, param, current, proposed, evidence, n, need, why='', block=''):
    """제안 한 줄. 표본이 모자라면 (또는 block 사유가 있으면) 제안 값 없음."""
    if block or n < need:
        return {'market': market, 'target': target, 'param': param, 'current_value': current, 'proposed_value': None, 'evidence': evidence,
                'sample_size': n, 'min_sample': need, 'status': NODATA, 'why': block or f'표본 {n} < 최소 {need}'}
    st = PENDING if proposed is not None and proposed != current else KEEP
    return {'market': market, 'target': target, 'param': param, 'current_value': current, 'proposed_value': proposed if st == PENDING else None,
            'evidence': evidence, 'sample_size': n, 'min_sample': need, 'status': st, 'why': why or ('바꿀 근거가 약함' if st == KEEP else '')}


def rows_of(db, market):
    """trade_log 줄 (같은 재생을 두 번 돌려 겹친 줄은 한 번만)."""
    q = '''SELECT * FROM trade_log WHERE market=? AND id IN
           (SELECT MIN(id) FROM trade_log WHERE market=? GROUP BY bot, ts, symbol, event, reason_tag, side, CASE WHEN market='crypto' THEN client_order_id END) ORDER BY ts, id'''
    return [dict(r) for r in db.c.execute(q, (market, market))]


# ── 국내 ──
def sim_breakout(bars, k, cost_pct):
    """일봉으로 A 돌파 흉내: 목표가 = 시가 + 전일 범위 × K · 고가가 닿으면 목표가에 사서 종가에 팖. bars = [(d,o,h,l,c)]."""
    n, tot, win = 0, 0.0, 0
    for i in range(1, len(bars)):
        rng = bars[i - 1][2] - bars[i - 1][3]
        _, o, h, _, c = bars[i]
        tgt = o + rng * k
        if rng > 0 and h >= tgt and tgt > 0:
            r = (c / tgt - 1) * 100 - cost_pct
            n, tot, win = n + 1, tot + r, win + (r > 0)
    return {'k': k, 'trades': n, 'total_pct': r2(tot), 'win_pct': r2(win / n * 100) if n else None}


def kr_section(db, cfg, bars=None):
    rows = [r for r in rows_of(db, 'kr') if r['bot'] == 'kr_bot']
    days = sorted({r['trade_date'] for r in rows})[-KR['win_days']:]
    rows = [r for r in rows if r['trade_date'] in set(days)]
    exits = [r for r in rows if r['event'] == 'exit']
    enough_days = len(days) >= KR['min_days']
    need = KR['min_trades']
    why_days = '' if enough_days else f"거래일 {len(days)} < 최소 {KR['min_days']}"
    c = cfg['costs']
    items = []
    for s in cfg['sleeves']:
        t, st = s['ticker'], s['strategy']
        ex = [r for r in exits if r['symbol'] == t]
        n = len(ex)
        pn = [r['pnl_pct'] for r in ex if r['pnl_pct'] is not None]
        base = {'trades': n, 'avg_pnl_pct': r2(avg(pn)), 'win_pct': r2(sum(1 for x in pn if x > 0) / len(pn) * 100) if pn else None}
        if st['type'] == 'breakout':
            b = (bars or {}).get(t)
            if not b:
                items.append(item('kr', t, 'k', st['k'], None, dict(base, bars='없음'), n, need, block=why_days or '일봉 없음 (K 후보 계산 못 함)'))
            else:
                b = b[-(KR['win_days'] + 1):]
                cost = 2 * (c['fee_side_pct'] + c['slippage_side_pct']) + float(s.get('sell_tax_pct', 0))
                sims = [sim_breakout(b, k, cost) for k in sorted(set(KR['k_candidates']) | {st['k']})]
                cur = next(x for x in sims if x['k'] == st['k'])
                ok = [x for x in sims if x['trades'] >= 10]
                best = max(ok, key=lambda x: x['total_pct']) if ok else cur
                prop = best['k'] if best['total_pct'] - cur['total_pct'] >= KR['k_min_gain_pct'] else None
                items.append(item('kr', t, 'k', st['k'], prop, dict(base, sim_days=len(b) - 1, candidates=sims), n, need, block=why_days))
            ab = [r['pnl_pct'] for r in ex if r['is_above_20ma'] == 1 and r['pnl_pct'] is not None]
            be = [r['pnl_pct'] for r in ex if r['is_above_20ma'] == 0 and r['pnl_pct'] is not None]
            ev = dict(base, above_20ma={'n': len(ab), 'avg_pnl_pct': r2(avg(ab))}, below_20ma={'n': len(be), 'avg_pnl_pct': r2(avg(be))})
            cur_f, prop, why = bool(st.get('ma20_filter')), None, ''
            if min(len(ab), len(be)) < KR['group_min']:
                why = f"20일선 위/아래 중 한쪽이 {KR['group_min']}건 미만 → 비교 못 함"
            elif not cur_f and avg(be) < 0 and avg(ab) > avg(be) + 0.2:
                prop = True
            items.append(item('kr', t, 'ma20_filter', cur_f, prop, ev, n, need, why, block=why_days))
        else:
            mf = [r['mfe_pct'] for r in ex if r['mfe_pct'] is not None]
            winners = [abs(r['mae_pct']) for r in ex if r['mae_pct'] is not None and (r['pnl_pct'] or 0) > 0]
            tp, sl = float(st['take_profit_pct']), float(st['stop_loss_pct'])
            ev = dict(base, mfe_avg=r2(avg(mf)), mfe_p75=r2(pct(mf, 75)), reached_tp_pct=r2(sum(1 for x in mf if x >= tp) / len(mf) * 100) if mf else None,
                      winners=len(winners), winners_mae_p90=r2(pct(winners, 90)),
                      stop_hits=sum(1 for r in ex if r['reason_tag'] == 'stop_loss'), take_hits=sum(1 for r in ex if r['reason_tag'] == 'take_profit'))
            ptp = min(20.0, max(3.0, half(pct(mf, 75)))) if mf else None
            psl = min(10.0, max(2.0, half(pct(winners, 90) * 1.1))) if winners else None
            items.append(item('kr', t, 'take_profit_pct', tp, ptp if ptp is not None and abs(ptp - tp) >= 0.5 else None, ev, n, need, block=why_days))
            items.append(item('kr', t, 'stop_loss_pct', sl, psl if psl is not None and abs(psl - sl) >= 0.5 else None, ev, n, need, block=why_days))
    real = [r for r in rows_of(db, 'kr') if r['bot'] == 'app_kr' and r['mode'] == 'live' and r['event'] == 'exit']  # 서버 앱의 실전 (참고만 · 같은 전략이라 표본에 겹쳐 세지 않음)
    return {'real': {'trades': len(real), 'pnl_krw': r2(sum(r['pnl'] or 0 for r in real))},
            'window': f"최근 {len(days)}거래일 (최소 {KR['min_days']} · 최대 {KR['win_days']})", 'from': days[0] if days else None, 'to': days[-1] if days else None,
            'trades': len(exits), 'min_trades': KR['min_trades'], 'items': items}


# ── 미국 (월 1회) ──
def us_section(db, cfg, today):
    allr = [r for r in rows_of(db, 'us') if str(r['strategy'] or '').startswith('v1_')]
    v = cfg.get('v1') or {}
    out = {'checked_month': today[:7], 'window': f"최근 6~12개월 (월 1회 점검)", 'source': None, 'items': []}
    span = lambda rs: (dt.date.fromisoformat(rs[-1]['trade_date']) - dt.date.fromisoformat(rs[0]['trade_date'])).days if rs else 0  # noqa: E731
    live = [r for r in allr if r['bot'] == 'us_v1']
    rep = [r for r in allr if r['bot'] == 'us_v1_replay']

    def run_days(b, rs):  # 지켜본 기간 = 자산을 적은 첫날~끝날 (거래 사이 간격이 아님)
        a, z = db.c.execute('SELECT MIN(day), MAX(day) FROM us_equity WHERE bot=?', (b,)).fetchone()
        return (dt.date.fromisoformat(z) - dt.date.fromisoformat(a)).days if a else span(rs)
    rows, bot = (live, 'us_v1') if run_days('us_v1', live) >= US['min_days'] or not rep else (rep, 'us_v1_replay')
    days = min(run_days(bot, rows), US['win_days'])
    if rows:
        cut = (dt.date.fromisoformat(rows[-1]['trade_date']) - dt.timedelta(days=US['win_days'])).isoformat()
        rows = [r for r in rows if r['trade_date'] >= cut]
    out.update(source=bot if rows else None, span_days=days, trades=len(rows))
    enough = days >= US['min_days']
    why = '' if enough else f"기록 {days}일 < 최소 {US['min_days']}일 (6개월)"
    # 200일선 휩쏘: 사서 14일 안에 이탈로 다시 판 것
    start, trips, whips = {}, 0, []
    for r in rows:
        s = r['symbol']
        if r['event'] == 'entry' and r['reason_tag'] == 'ma200_above_entry' and s not in start:
            start[s] = r['trade_date']
        elif r['event'] == 'exit' and r['reason_tag'] == 'ma200_break':
            trips += 1
            d0 = start.pop(s, None)
            if d0 and (dt.date.fromisoformat(r['trade_date']) - dt.date.fromisoformat(d0)).days <= US['whipsaw_days']:
                whips.append(r)
    wp = sum(r['pnl'] or 0 for r in whips)
    ev = {'ma200_exits': trips, 'whipsaws': len(whips), 'whipsaw_pnl_usd': r2(wp), 'whipsaw_rule': f"매수 뒤 {US['whipsaw_days']}일 안에 이탈 매도"}
    cur = float(v.get('buffer_pct', 0))
    prop = 1.0 if len(whips) >= US['whipsaw_min'] and wp < 0 and cur < 1.0 else None
    out['items'].append(item('us', 'v1', 'buffer_pct', cur, prop, ev, days, US['min_days'], block=why))
    # 80/70 수익 잠금: 줄여 판 레버리지가 그 뒤 VOO 보다 더 올랐나
    locks = [r for r in rows if r['event'] == 'exit' and r['reason_tag'] == 'lock_80_70']
    eq = {r['day']: json.loads(r['px'] or '{}') for r in db.c.execute('SELECT day, px FROM us_equity WHERE bot=? ORDER BY day', (bot,))} if rows else {}
    last = eq[max(eq)] if eq else {}
    diffs, usd = [], 0.0
    for r in locks:
        voo0, voo1, p1 = (eq.get(r['trade_date']) or {}).get('VOO'), last.get('VOO'), last.get(r['symbol'])
        usd += (r['qty'] or 0) * (r['fill_px'] or 0)
        if voo0 and voo1 and p1 and r['fill_px']:
            diffs.append((p1 / r['fill_px'] - 1) * 100 - (voo1 / voo0 - 1) * 100)
    ev = {'locks': len(locks), 'usd_moved': r2(usd), 'lev_minus_voo_after_pct': r2(avg(diffs)), 'meaning': '+ 면 줄인 레버리지가 VOO 보다 더 올랐음 (잠금이 손해) · − 면 잠금이 이득'}
    cur = float(v.get('lock_at', 0.8))
    prop = 0.85 if diffs and avg(diffs) > US['lock_gap_pct'] and cur < 0.85 else None
    out['items'].append(item('us', 'v1', 'lock_at', cur, prop, ev, len(locks), US['min_locks'], block=why))
    return out


# ── 코인 ──
def import_crypto(db, obj):
    """코인 기록 JSON 을 trade_log (market='crypto') 로 넣음. 같은 id 는 한 번만. 돌려줌: (넣은 수, 건너뛴 수).

    모양: {"settings": {"conf_min": 70, "stop_pct": 2.0, "time_stop_min": 120},      ← 지금 쓰는 값 (없어도 됨)
           "trades": [{"id": "t1", "ts": "2026-12-29T10:00:00+09:00", "symbol": "BTC", "event": "entry"|"exit"|"skip",
                       "side": "BUY"|"SELL", "reason_tag": "ai_buy", "qty": 0.01, "signal_px": 1, "fill_px": 1, "fee": 0,
                       "pnl": 0, "pnl_pct": 0, "mfe_pct": 0, "mae_pct": 0, "mode": "live"|"dry",
                       "conf": 72, "hold_min": 35, "ai_cost": 12.5}]}                 ← conf·hold_min·ai_cost(원) 는 note 에 JSON 으로
    키·토큰·계좌번호는 넣지 말 것.
    """
    ok = bad = 0
    if isinstance(obj.get('settings'), dict):
        db.kv_set('crypto_settings', {k: obj['settings'][k] for k in ('conf_min', 'stop_pct', 'time_stop_min') if isinstance(obj['settings'].get(k), (int, float))})
    for t in obj.get('trades') or []:
        try:
            cid = 'cx-' + str(t['id'])[:60]
            if db.c.execute("SELECT 1 FROM trade_log WHERE market='crypto' AND client_order_id=?", (cid,)).fetchone():
                bad += 1
                continue
            ts = kst_time(t['ts']).isoformat(timespec='seconds')
            note = json.dumps({k: t[k] for k in ('conf', 'hold_min', 'ai_cost') if isinstance(t.get(k), (int, float))})
            db.log_trade(ts=ts, trade_date=ts[:10], market='crypto', bot='crypto', mode=t.get('mode', 'live'), symbol=str(t['symbol'])[:20], currency='KRW',
                         side=t.get('side'), event=t['event'], strategy=t.get('strategy'), reason_tag=str(t.get('reason_tag') or 'unknown')[:40],
                         qty=t.get('qty') or 0, signal_px=t.get('signal_px'), fill_px=t.get('fill_px'), fee=t.get('fee') or 0, mfe_pct=t.get('mfe_pct'),
                         mae_pct=t.get('mae_pct'), pnl=t.get('pnl'), pnl_pct=t.get('pnl_pct'), client_order_id=cid, note=note)
            ok += 1
        except Exception:
            db.c.rollback()
            bad += 1
    db.kv_set('crypto_import_at', dt.datetime.now(KST).isoformat(timespec='seconds') if not obj.get('asof') else kst_time(obj['asof']).isoformat(timespec='seconds'))
    return ok, bad


def crypto_section(db, now):
    allr = rows_of(db, 'crypto')
    if not allr:
        return {'status': 'no_data', 'why': '코인 기록 없음 (--import-crypto 로 넣어야 함)', 'items': []}
    cut = (now - dt.timedelta(days=CR['win_days'])).isoformat()
    ts = lambda r: kst_time(r['ts'])  # noqa: E731
    rows = [r for r in allr if ts(r) >= kst_time(cut)]
    for r in rows:
        try:
            r['x'] = json.loads(r['note'] or '{}')
        except ValueError:
            r['x'] = {}
    exits = [r for r in rows if r['event'] == 'exit' and r['pnl_pct'] is not None]
    buys48 = sum(1 for r in allr if r['event'] == 'entry' and r['side'] == 'BUY' and ts(r) >= now - dt.timedelta(hours=CR['no_buy_hours']))
    asof = db.kv_get('crypto_import_at')
    fresh = bool(asof) and dt.timedelta(minutes=-10) <= now - kst_time(asof) <= dt.timedelta(hours=CR['fresh_hours'])
    seen = (now - ts(allr[0])).days if allr else 0  # 첫 기록부터 지난 날
    block = '' if fresh else f"코인 기록이 {CR['fresh_hours']}시간 넘게 안 들어옴 → 낡은 자료로는 제안 안 함"
    block = block or ('' if seen >= CR['min_days'] else f"코인 기록 {seen}일 < 최소 {CR['min_days']}일")
    zero = buys48 == 0 and fresh
    n, need = len(exits), CR['min_trades']
    cur = db.kv_get('crypto_settings', {}) or {}
    out = {'window': f"최근 {CR['min_days']}~{CR['win_days']}일", 'trades': n, 'min_trades': need, 'buys_48h': buys48,
           'trigger': 'no_buys_48h' if zero else ('trades' if n >= need else None), 'items': []}
    # 신뢰도 문턱
    cf = [r for r in exits if isinstance(r['x'].get('conf'), (int, float))]
    cands = []
    for th in CR['conf_candidates']:
        sub = [r['pnl_pct'] for r in cf if r['x']['conf'] >= th]
        cands.append({'conf_min': th, 'trades': len(sub), 'avg_pnl_pct': r2(avg(sub)), 'sum_pnl_pct': r2(sum(sub))})
    cc = cur.get('conf_min')
    ok = [x for x in cands if x['trades'] >= max(10, len(cf) // 5)]
    best = max(ok, key=lambda x: x['sum_pnl_pct'])['conf_min'] if ok else None
    if zero and isinstance(cc, (int, float)):
        out['items'].append(item('crypto', 'entry', 'confidence_threshold', cc, max(50, cc - 5), {'buys_48h': 0, 'with_conf': len(cf), 'candidates': cands}, len(cf), CR['zero_min'], '48시간 매수 0건 → 문턱을 조금 낮춰 보기', block=block))
    else:
        out['items'].append(item('crypto', 'entry', 'confidence_threshold', cc, best, {'buys_48h': buys48, 'with_conf': len(cf), 'candidates': cands}, len(cf), need,
                                 block=block or ('48시간 매수 0건이지만 지금 문턱 값을 모름 (settings 없이 넣음)' if zero else '')))
    # 손절 폭 · 타임스탑 (이긴 거래가 견딘 깊이·시간)
    win = [r for r in exits if r['pnl_pct'] > 0]
    wm = [abs(r['mae_pct']) for r in win if r['mae_pct'] is not None]
    ps = round(pct(wm, 90) * 1.1, 1) if wm else None
    cs = cur.get('stop_pct')
    out['items'].append(item('crypto', 'exit', 'stop_pct', cs, ps if ps is not None and (cs is None or abs(ps - cs) >= 0.2) else None,
                             {'winners': len(win), 'winners_mae_p90': r2(pct(wm, 90)), 'stop_hits': sum(1 for r in exits if 'stop' in r['reason_tag'])}, n, need, block=block or ('' if len(wm) >= 10 else f'이긴 거래의 최저점 기록 {len(wm)}건 < 10건')))
    wh = [r['x']['hold_min'] for r in win if isinstance(r['x'].get('hold_min'), (int, float))]
    pt = int(round(pct(wh, 90) / 5) * 5) if wh else None
    ct = cur.get('time_stop_min')
    out['items'].append(item('crypto', 'exit', 'time_stop_min', ct, pt if pt and (ct is None or abs(pt - ct) >= 5) else None,
                             {'winners_with_hold': len(wh), 'winners_hold_p90_min': r2(pct(wh, 90)), 'time_stop_hits': sum(1 for r in exits if 'time' in r['reason_tag'])}, n, need, block=block or ('' if len(wh) >= 10 else f'이긴 거래의 보유 시간 기록 {len(wh)}건 < 10건')))
    # AI 비용 대비 수익
    cost = sum(r['x'].get('ai_cost') or 0 for r in rows)
    pnl = sum(r['pnl'] or 0 for r in exits)
    ratio = r2(cost / pnl) if pnl > 0 else None
    bad = cost > 0 and (pnl <= 0 or cost >= 0.5 * pnl)
    out['items'].append(item('crypto', 'cost', 'ai_cost_vs_profit', ratio, 'reduce_ai_calls' if bad else None,
                             {'ai_cost_krw': r2(cost), 'pnl_krw': r2(pnl), 'net_krw': r2(pnl - cost)}, n, need, 'AI 비용이 번 돈의 절반을 넘음' if bad else '',
                             block=block or ('' if any('ai_cost' in r['x'] for r in rows) else 'AI 비용 기록 없음')))
    return out


# ── 쓰기 (proposal.json 만) ──
def write_proposal(obj, path=PROPOSAL):
    ap = os.path.abspath(path)
    if os.path.basename(ap) != 'proposal.json':
        raise ValueError('분석기는 proposal.json 에만 씁니다 (settings_*.json 은 절대 안 고침)')
    os.makedirs(os.path.dirname(ap), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(ap), prefix='.proposal-')  # 이름을 못 맞추는 새 파일 (링크를 따라가 설정을 덮는 일 없음)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, ap)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise
    return ap


def read_json(path):
    with open(path, encoding='utf-8') as f:  # 읽기만
        return json.load(f)


def build(db, now=None, bars=None, cfg_dir=None, prev=None, force=False):
    """제안 묶음을 만듦 (파일은 안 씀)."""
    now = now or dt.datetime.now(KST)
    cfg_dir = cfg_dir or os.path.join(ROOT, 'config')
    kr_cfg, us_cfg = read_json(os.path.join(cfg_dir, 'settings_kr.json')), read_json(os.path.join(cfg_dir, 'settings_us.json'))
    today = now.date().isoformat()
    old_us = ((prev or {}).get('sections') or {}).get('us')
    keep = old_us and old_us.get('checked_month') == today[:7] and not force and all(i.get('status') != NODATA for i in old_us.get('items') or [{}])
    us = old_us if keep else us_section(db, us_cfg, today)  # 월 1회 (자료가 모자랐던 달은 다시 봄)
    sec = {'kr': kr_section(db, kr_cfg, bars), 'us': us, 'crypto': crypto_section(db, now)}
    pend = [i for s in sec.values() for i in s.get('items', []) if i['status'] == PENDING]
    return {'generated_at': now.isoformat(timespec='seconds'), 'note': '제안일 뿐입니다. 자동으로 적용되지 않습니다. 사람이 보고 settings 를 직접 고칩니다.',
            'pending_count': len(pend), 'sections': sec}


def run(db, out=PROPOSAL, now=None, bars=None, cfg_dir=None, force=False):
    prev = None
    try:
        prev = read_json(out)
    except (OSError, ValueError):
        pass
    obj = build(db, now, bars, cfg_dir, prev, force)
    write_proposal(obj, out)
    return obj


def yahoo_bars(cfg_dir=None):
    from bots.kr_bot import YahooFeed
    cfg = read_json(os.path.join(cfg_dir or os.path.join(ROOT, 'config'), 'settings_kr.json'))
    feed, out = YahooFeed(), {}
    for s in cfg['sleeves']:
        if s['strategy']['type'] == 'breakout':
            try:
                out[s['ticker']] = feed.daily(s['ticker'], '9999-12-31')
            except Exception as e:
                print(f"{s['ticker']} 일봉 못 받음: {type(e).__name__}")
    return out


def summary(obj):
    lines = [f"제안 {obj['pending_count']}건 (승인 대기) · {obj['generated_at'][:16]}"]
    for m, s in obj['sections'].items():
        if s.get('status') == 'no_data':
            lines.append(f'[{m}] 자료 없음')
            continue
        for i in s['items']:
            tail = f"{i['current_value']} → {i['proposed_value']}" if i['status'] == PENDING else ('자료 부족' if i['status'] == NODATA else '그대로')
            lines.append(f"[{m}] {i['target']} {i['param']}: {tail} (표본 {i['sample_size']})")
    return '\n'.join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser(description='분석 → config/proposal.json 만 씀 (settings 는 안 고침)')
    ap.add_argument('--db', default=os.path.join(ROOT, 'db', 'trades.db'))
    ap.add_argument('--out', default=PROPOSAL)
    ap.add_argument('--no-bars', action='store_true', help='야후 일봉을 받지 않음')
    ap.add_argument('--force', action='store_true', help='미국 월 1회 점검을 지금 다시')
    ap.add_argument('--import-crypto', metavar='FILE', help='코인 기록 JSON 넣기')
    a = ap.parse_args(argv)
    db = DB(a.db)
    if a.import_crypto:
        ok, bad = import_crypto(db, read_json(a.import_crypto))
        print(f'코인 기록 {ok}건 넣음 · {bad}건 건너뜀')
    obj = run(db, a.out, bars=None if a.no_bars else yahoo_bars(), force=a.force)
    print(summary(obj))
    print('→', a.out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
