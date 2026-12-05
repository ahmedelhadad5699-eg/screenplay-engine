#!/usr/bin/env python3
"""ستاند-إن مؤقت للصوت (edge-tts) — بيتستخدم بس لحد ما مفتاح Gemini يوصل.
مش صوت المحرك النهائي. بياخد نفس خطة المشهد وبيطلع wav لكل سطر بنفس الأسماء،
عشان سلسلة الميكس تتجرب بالكامل قبل المفتاح.

    python3 standin_voice.py --plan plan.json --out-dir /tmp/lines
"""
import argparse, asyncio, json, os
import edge_tts

ap = argparse.ArgumentParser()
ap.add_argument("--plan", required=True)
ap.add_argument("--out-dir", required=True)
a = ap.parse_args()

plan = json.load(open(a.plan, encoding="utf-8"))
os.makedirs(a.out_dir, exist_ok=True)

async def main():
    n = 0
    for ln in plan["lines"]:
        if (ln.get("tone") or "").lower() == "pause":
            continue
        n += 1
        out = os.path.join(a.out_dir, ln["file"])
        kw = {"rate": ln.get("rate", "+0%"), "pitch": ln.get("pitch", "+0Hz")}
        for attempt in range(4):
            try:
                com = edge_tts.Communicate(ln["text"], ln.get("voice", "ar-EG-ShakirNeural"), **kw)
                await com.save(out)
                break
            except Exception as e:                      # noqa: BLE001
                print("retry", ln["file"], type(e).__name__, attempt + 1)
                await asyncio.sleep(2.5)
        print("standin", ln["file"], ln["speaker"], ln.get("voice"), kw, os.path.getsize(out), "bytes")

asyncio.run(main())
