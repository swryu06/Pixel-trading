"""로그·대시보드로 나가는 글에서 비밀값 모양의 문자열을 지운다.

Munder Difflin (MIT, Copyright (c) 2026 Chaitanya Giri)의 src/shared/redactSecrets.ts 를
파이썬으로 옮긴 것이다. 정규식 순서와 동작은 원본과 같다.
원본에는 없던 토스 client_id/secret 처럼 정해진 모양이 없는 값은 register() 로 등록해 지운다.
"""
import re

_PEM = re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----")
_JWT = re.compile(r"\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}")
_PREFIX = re.compile(
    r"(?:sk-(?:ant-)?[A-Za-z0-9_-]{16,}|xox[bpaors]-[A-Za-z0-9-]{10,}|xapp-[A-Za-z0-9-]{10,}"
    r"|gh[posru]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,})")
_BEARER = re.compile(r"\b(bearer)\s+[A-Za-z0-9._~+/=-]{8,}", re.I)
_KV = re.compile(
    r"\b((?:[a-z0-9]+[_-])*(?:api[_-]?key|secret[_-]?access[_-]?key|secret|token|password|passwd|pwd"
    r"|access[_-]?token|refresh[_-]?token|client[_-]?secret|signing[_-]?secret|webhook[_-]?secret"
    r"|auth[_-]?token|bot[_-]?token|private[_-]?key))[\"']?(\s*[:=]\s*)([\"']?)[^\s\"',}]{6,}\3", re.I)
_TAIL = re.compile(r"(?<![A-Za-z0-9_-])(?:sk-(?:ant-)?|xox[bpaors]-|xapp-|gh[posru]_|github_pat_|AKIA|AIza|eyJ)[A-Za-z0-9_-]{4,}$")

_known = set()


def register(*values):
    """설정에 들어 있는 비밀값을 그대로 등록해 두면, 모양과 상관없이 지운다."""
    for v in values:
        if v and len(v) >= 6:
            _known.add(v)


def redact(text):
    if not isinstance(text, str) or not text:
        return text if isinstance(text, str) else ""
    s = text
    for v in _known:
        s = s.replace(v, "[redacted]")
    s = _PEM.sub("[redacted]", s)
    s = _JWT.sub("[redacted]", s)
    s = _PREFIX.sub("[redacted]", s)
    s = _BEARER.sub(r"\1 [redacted]", s)
    s = _KV.sub(lambda m: f"{m.group(1)}=[redacted]", s)
    s = _TAIL.sub("[redacted]", s)
    return s
