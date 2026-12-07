"""과정 영상·트레일러의 한국어 내레이션 mp3를 만든다.

사용: python tools/make_voice.py   (video/ 폴더에서, 먼저 pip install edge-tts)
- 대본: src/narration.json (목소리 ko-KR-SunHiNeural)
- 결과: voice/<id>.mp3, voice/durations.json { "<id>": 초 }
- 말이 room(초)보다 길면 속도를 5%씩 올려 다시 만든다(최대 +10%). 그래도 길면 실패로 알린다.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "voice"
FFPROBE = next((ROOT / "node_modules" / "@remotion").glob("compositor-*/ffprobe*"), None)


def duration(path: Path) -> float:
    if FFPROBE is None:
        sys.exit("ffprobe가 없어요. 먼저 npm ci 를 실행하세요.")
    out = subprocess.run(
        [str(FFPROBE), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


async def make(item: dict, voice: str) -> tuple[float, str]:
    path = OUT / f"{item['id']}.mp3"
    for rate in range(0, 15, 5):
        await edge_tts.Communicate(item["text"], voice, rate=f"+{rate}%").save(str(path))
        d = duration(path)
        if d <= item["room"]:
            return d, f"+{rate}%"
    return d, "too long"


async def main() -> None:
    data = json.loads((ROOT / "src" / "narration.json").read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    durations, bad = {}, []
    for video in ("process", "trailer"):
        for item in data[video]:
            d, rate = await make(item, data["voice"])
            durations[item["id"]] = round(d, 2)
            print(f"{item['id']:24} {d:5.2f}s / room {item['room']:5.2f}s  rate {rate}")
            if rate == "too long":
                bad.append(item["id"])
    (OUT / "durations.json").write_text(json.dumps(durations, ensure_ascii=False, indent=2), encoding="utf-8")
    if bad:
        sys.exit(f"장면보다 긴 내레이션: {', '.join(bad)} — 대본을 줄이세요.")


asyncio.run(main())
