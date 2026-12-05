#!/usr/bin/env python3
"""تنفيذ مشهد بصوت «بداية التاريخ»: edge-tts / ar-EG-ShakirNeural بنفس إعدادات خط الإنتاج
(rate +0% · pitch +0Hz · volume default · نص عادي · استدعاء لكل سطر) والتمثيل بيتعمل بالإيقاع
لأن edge-tts مفيهاش style tags: كل سطر ممكن يتقسم أجزاء، كل جزء له سرعة/طبقة/صوت، وبينهم وقفة.

    python3 render_edge.py --plan scenes/mamlka-scene1-edge.json --out-dir /tmp/edge/lines \
        --out-voice out/voice.ogg --out-mix out/mix.ogg

plan.json:
{
  "bed": "crystal-dawn",
  "lines": [
    {"file": "01.wav", "speaker": "الراوي", "tone": "narration", "pause_after": 0.85,
     "parts": [{"text": "…", "rate": -2, "pitch": -2, "volume": 0, "gap": 0.22},
               {"text": "…", "rate": -6, "pitch": -3}]}
  ]
}
لو مفيش parts، السطر بيتقرا قطعة واحدة بإعدادات النبرة.
"""
import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile

import edge_tts

FF = "ffmpeg"

# صوت بداية التاريخ زي ما هو في الخط
VOICE = "ar-EG-ShakirNeural"
FALLBACKS = ["ar-EG-SalmaNeural", "ar-SA-HamedNeural"]

# إعدادات الخط الأساسية (متتغيرش): السرعة والطبقة زي ما بتروح للصوت
BASE_RATE = 0
BASE_PITCH = 0

# التمثيل بالإيقاع: فروق بسيطة فوق إعدادات الصوت الأساسية، لكل نبرة
ACT = {
    "narration": {"rate": -2, "pitch": -2, "volume": 0},
    "warning": {"rate": -6, "pitch": -4, "volume": 0},
    "defiance": {"rate": 4, "pitch": 2, "volume": 0},
    "whisper": {"rate": -6, "pitch": -3, "volume": -6},
    "grief": {"rate": -5, "pitch": -2, "volume": -3},
    "breath": {"rate": -4, "pitch": -2, "volume": -3},
    "pause": None,
}


def run(args):
    p = subprocess.run(args, capture_output=True, text=True)
    if p.returncode != 0:
        sys.stderr.write((p.stderr or "")[-1500:] + "\n")
        raise SystemExit("ffmpeg فشل: " + " ".join(args[:8]))
    return (p.stdout or "") + (p.stderr or "")


def duration(path):
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
               "-of", "default=nw=1:nk=1", path])
    return float(out.strip())


def pct(v):
    return f"{v:+d}%"


def hz(v):
    return f"{v:+d}Hz"


async def say(text, voice, rate, pitch, volume, out_mp3):
    """صوت واحد بس، من غير أي تبديل صامت: لو الصوت المطلوب فشل بنعيد عليه هو نفسه.
    (خط بداية التاريخ عنده بدائل، لكن البديل الصامت بيكسر كاست المشهد، فمش بنستخدمه هنا.)"""
    last = None
    for attempt in range(5):
        try:
            c = edge_tts.Communicate(text, voice, rate=pct(rate), pitch=hz(pitch), volume=pct(volume))
            await c.save(out_mp3)
            if os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 800:
                return voice
            last = RuntimeError("ملف فاضي من " + voice)
        except Exception as e:  # noqa: BLE001
            last = e
        await asyncio.sleep(2 + attempt)
    raise SystemExit(f"edge-tts فشل على الصوت {voice} بعد 5 محاولات، ومش هنبدله بصوت تاني: {last}")


def to_wav(src, dst):
    run([FF, "-y", "-loglevel", "error", "-i", src, "-ar", "48000", "-ac", "1", dst])


def trim(src, dst):
    """قص السكوت من الأول والآخر زي خط بداية التاريخ."""
    run([FF, "-y", "-loglevel", "error", "-i", src, "-af",
         "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,"
         "areverse,"
         "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,"
         "areverse", "-ar", "48000", "-ac", "1", dst])


def silence(dst, sec):
    run([FF, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
         "anullsrc=r=48000:cl=mono", "-t", f"{sec:.2f}", "-ac", "1", dst])


def build_line(ln, out_dir, work):
    """يرندر سطر واحد (بأجزائه) ويرجع ملف wav مقصوص وملحوم. لو الملف موجود بيتخطى."""
    final = os.path.join(out_dir, ln["file"])
    if os.path.exists(final) and os.path.getsize(final) > 1000:
        return final, (ln.get("tone") or "narration").lower(), ln.get("parts") or [{"text": ln["text"]}]
    voice = ln.get("voice") or VOICE
    tone = (ln.get("tone") or "narration").lower()
    act = ACT.get(tone) or ACT["narration"]
    parts = ln.get("parts")
    if not parts:
        parts = [{"text": ln["text"]}]
    pieces = []
    for i, pt in enumerate(parts):
        rate = BASE_RATE + int(pt.get("rate", act["rate"]))
        pitch = BASE_PITCH + int(pt.get("pitch", act["pitch"]))
        volume = int(pt.get("volume", act["volume"]))
        mp3 = os.path.join(work, f"{ln['file']}.p{i}.mp3")
        raw = os.path.join(work, f"{ln['file']}.p{i}.raw.wav")
        cut = os.path.join(work, f"{ln['file']}.p{i}.wav")
        asyncio.run(say(pt["text"], voice, rate, pitch, volume, mp3))
        to_wav(mp3, raw)
        trim(raw, cut)
        if i > 0:
            gap = float(pt.get("gap", 0.18))
            if gap > 0:
                g = os.path.join(work, f"{ln['file']}.g{i}.wav")
                silence(g, gap)
                pieces.append(g)
        pieces.append(cut)
    lst = os.path.join(work, ln["file"] + ".txt")
    with open(lst, "w", encoding="utf-8") as f:
        for p in pieces:
            f.write(f"file '{p}'\n")
    out = os.path.join(out_dir, ln["file"])
    run([FF, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
         "-ar", "48000", "-ac", "1", out])
    return out, tone, parts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plan", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--out-voice", default=None)
    ap.add_argument("--out-mix", default=None)
    ap.add_argument("--tp", type=float, default=-1.5)
    ap.add_argument("--lra", type=float, default=9.0)
    a = ap.parse_args()

    plan = json.load(open(a.plan, encoding="utf-8"))
    os.makedirs(a.out_dir, exist_ok=True)
    work = tempfile.mkdtemp(prefix="edge-")
    rows = []
    for ln in plan["lines"]:
        if (ln.get("tone") or "").lower() == "pause":
            continue
        out, tone, parts = build_line(ln, a.out_dir, work)
        d = duration(out)
        rows.append(f"{ln['file']} · {ln.get('speaker')} · {ln.get('voice') or VOICE} · [{tone}] · "
                    f"{len(parts)} أجزاء · {d:.2f}ث")
        print(rows[-1])
    with open(os.path.join(a.out_dir, "cast.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(rows))

    if a.out_voice and a.out_mix:
        run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mix.py"),
             "--lines-dir", a.out_dir, "--plan", a.plan,
             "--out-voice", a.out_voice, "--out-mix", a.out_mix,
             "--tp", str(a.tp), "--lra", str(a.lra)])


if __name__ == "__main__":
    main()
