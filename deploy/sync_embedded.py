"""pixel-setup.sh 를 고친 뒤 실행: Lightsail 시작 스크립트와 Oracle cloud-init 에 들어 있는 사본을 똑같이 맞춘다.
python3 deploy/sync_embedded.py"""
from pathlib import Path

D = Path(__file__).resolve().parent
setup = (D / "pixel-setup.sh").read_text(encoding="utf-8").rstrip("\n").split("\n")
assert "PIXELSETUP_EOF" not in "\n".join(setup)

ls = D / "lightsail-launch.sh"
L = ls.read_text(encoding="utf-8").split("\n")
a = next(i for i, l in enumerate(L) if "<<'PIXELSETUP_EOF'" in l)
b = next(i for i, l in enumerate(L) if l == "PIXELSETUP_EOF")
ls.write_text("\n".join(L[:a + 1] + setup + L[b:]), encoding="utf-8")

oc = D / "oracle-cloud-init.yaml"
L = oc.read_text(encoding="utf-8").split("\n")
a = next(i for i, l in enumerate(L) if l.strip() == "content: |" and "pixel-setup" in L[i - 2])
b = next(i for i in range(a + 1, len(L)) if L[i] and not L[i].startswith(" "))
oc.write_text("\n".join(L[:a + 1] + [("      " + l) if l else "" for l in setup] + L[b:]), encoding="utf-8")
print("동기화 완료")
