"""텔레그램 알림 (표준 라이브러리만). 토큰은 환경변수로만 받고 로그·DB 에 절대 남기지 않음.

  KRBOT_TG_TOKEN  봇 토큰      KRBOT_TG_CHAT  받을 대화 id
  KRBOT_TG_FILE   (서버) 위 두 값이 든 JSON 파일 {token, chat} · 환경변수가 없을 때만 봄
둘 중 하나라도 없으면 화면에만 찍음 (오류 아님). 채팅에 토큰을 붙여 넣지 말 것 — 서버에서만 설정.
"""
import datetime as dt
import json
import os
import urllib.parse
import urllib.request

KST = dt.timezone(dt.timedelta(hours=9))


def send(text, opener=None, env=None):
    """돌려줌: 'sent' | 'log' (토큰 없음) | 'fail'."""
    env = os.environ if env is None else env
    text = str(text)[:3500]
    tok, chat = env.get('KRBOT_TG_TOKEN'), env.get('KRBOT_TG_CHAT')
    if not (tok and chat) and env.get('KRBOT_TG_FILE'):
        try:
            with open(env['KRBOT_TG_FILE'], encoding='utf-8') as f:
                j = json.load(f)
            tok, chat = j.get('token'), j.get('chat')
        except (OSError, ValueError, AttributeError):
            tok = chat = None
    stamp = dt.datetime.now(KST).strftime('%m-%d %H:%M:%S')
    if not tok or not chat:
        print(stamp, '🔔', text, flush=True)
        return 'log'
    req = urllib.request.Request(f'https://api.telegram.org/bot{tok}/sendMessage', data=urllib.parse.urlencode({'chat_id': chat, 'text': text}).encode(), method='POST')
    try:
        with (opener or urllib.request.urlopen)(req, timeout=10) as r:
            ok = bool(json.loads(r.read().decode('utf-8') or '{}').get('ok'))
    except Exception as e:  # 토큰이 든 주소가 예외 글에 섞이지 않게 종류만
        print(stamp, '🔔 (텔레그램 실패:', type(e).__name__ + ')', text, flush=True)
        return 'fail'
    return 'sent' if ok else 'fail'
