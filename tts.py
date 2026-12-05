#!/usr/bin/env python3
"""توليد صوت المشهد من حزمة الإنتاج: سطر بسطر، بمتكمله، وبالتوقيت المكتوب في السيناريو.

edge-tts مجاني ومحتاجش مفتاح. الصوت المصري: ar-EG-ShakirNeural (راجل) و ar-EG-SalmaNeural (ست).

    python3 tts.py out/production-package.json --part 1 --scene 1 --out out/voice
    python3 tts.py out/production-package.json --part 1 --all-scenes --out out/voice
"""
import argparse, asyncio, json, os, subprocess, sys

def dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "default=noprint_wrappers=1:nokey=1", path],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0

def speak(text, out, voice, rate, pitch="+0Hz", tries=4):
    import edge_tts, time
    async def go():
        await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out)
    last = None
    for i in range(tries):
        try:
            asyncio.run(go())
            if os.path.getsize(out) > 1000:
                return
            last = "ملف فاضي"
        except Exception as e:
            last = e
        time.sleep(1.2 * (i + 1))
    raise RuntimeError(f"edge-tts فشل بعد {tries} محاولات: {last}")

def fit(src, dst, target):
    """حط السطر في طوله المكتوب: صمت في الآخر لو أقصر، وسيبه لو أطول (مع تسجيل الفرق)."""
    actual = dur(src)
    length = target if actual <= target else actual
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
                    "-af", "apad", "-t", f"{length:.3f}", "-ar", "44100", "-ac", "1", dst],
                   check=True)
    return actual, length

def render_scene(scene, out_dir, voice, rate, part_no):
    os.makedirs(out_dir, exist_ok=True)
    lines = scene.get("voice_script", {}).get("lines", [])
    if not lines:
        print("مفيش سطور صوت في المشهد ده")
        return None
    files, timeline, cursor = [], [], 0.0
    for i, ln in enumerate(lines, 1):
        mp3 = os.path.join(out_dir, ln["file"].replace(".wav", ".mp3"))
        wav = os.path.join(out_dir, ln["file"])
        vc = ln.get("voice") or {}
        line_voice = vc.get("voice") or voice
        line_rate = vc.get("rate") or rate
        line_pitch = vc.get("pitch") or "+0Hz"
        speak(ln["text"], mp3, line_voice, line_rate, line_pitch)
        import time as _t
        _t.sleep(1.5)
        actual, length = fit(mp3, wav, float(ln["duration_sec"]))
        files.append(wav)
        timeline.append({
            "n": i, "speaker": ln["speaker"], "text": ln["text"],
            "script_start": ln["start_sec"], "script_duration": ln["duration_sec"],
            "actual_speech": round(actual, 2), "placed_at": round(cursor, 2),
            "voice": vc.get("voice") or voice, "rate": vc.get("rate") or rate, "pitch": vc.get("pitch") or "+0Hz", "gender": vc.get("gender"),
            "placed_duration": round(length, 2),
            "drift": round(actual - float(ln["duration_sec"]), 2)
        })
        cursor += length
    listfile = os.path.join(out_dir, f"part{part_no}-scene{scene['scene']}-concat.txt")
    with open(listfile, "w", encoding="utf-8") as fh:
        for p in files:
            fh.write(f"file '{os.path.abspath(p)}'\n")
    joined = os.path.join(out_dir, f"part{part_no}-scene{scene['scene']}.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                    "-i", listfile, "-ar", "44100", "-ac", "1", joined], check=True)
    total = dur(joined)
    script_total = float(scene.get("voice_script", {}).get("total_sec", 0))
    report = {
        "part": part_no, "scene": scene["scene"], "slug": scene.get("slug"),
        "voice": voice, "rate": rate,
        "lines": timeline,
        "script_total_sec": script_total,
        "audio_total_sec": round(total, 2),
        "delta_sec": round(total - script_total, 2),
        "files": [os.path.basename(x) for x in files],
        "joined": os.path.basename(joined)
    }
    with open(os.path.join(out_dir, f"part{part_no}-scene{scene['scene']}-timeline.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)
    print(f"مشهد {scene['scene']}: {len(lines)} سطر · مكتوب {script_total}ث · صوت فعلي {total:.2f}ث · فرق {total - script_total:+.2f}ث")
    print(f"   {joined}")
    return report

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("package", help="ملف حزمة الإنتاج .json")
    ap.add_argument("--part", type=int, default=1)
    ap.add_argument("--scene", type=int)
    ap.add_argument("--all-scenes", action="store_true")
    ap.add_argument("--out", default="out/voice")
    ap.add_argument("--voice", default="ar-EG-ShakirNeural")
    ap.add_argument("--rate", default="+0%")
    ap.add_argument("--write-timing", action="store_true", help="اكتب التوقيت الحقيقي من الصوت جوه نسخة جديدة من الحزمة")
    a = ap.parse_args()
    pkg = json.load(open(a.package, encoding="utf-8"))
    part = next((p for p in pkg["parts"] if p["part"] == a.part), None)
    if not part:
        sys.exit(f"مفيش جزء رقم {a.part}")
    scenes = part["scenes"] if a.all_scenes else [s for s in part["scenes"] if s["scene"] == a.scene]
    if not scenes or scenes == [None]:
        sys.exit("حدد --scene أو --all-scenes")
    reports = []
    for sc in scenes:
        r = render_scene(sc, a.out, a.voice, a.rate, a.part)
        if r:
            reports.append(r)
    if a.write_timing and reports:
        by_scene = {r["scene"]: r for r in reports}
        for part in pkg["parts"]:
            for sc in part["scenes"]:
                r = by_scene.get(sc["scene"])
                if not r or part["part"] != a.part:
                    continue
                for ln, tl in zip(sc["voice_script"]["lines"], r["lines"]):
                    ln["start_sec"] = tl["placed_at"]
                    ln["duration_sec"] = tl["placed_duration"]
                sc["voice_script"]["total_sec"] = r["audio_total_sec"]
                sc["voice_script"]["timing_model"] = "measured from edge-tts audio"
        out_pkg = a.package.replace(".json", "-timed.json")
        json.dump(pkg, open(out_pkg, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print("حزمة بالتوقيت الحقيقي:", out_pkg)

if __name__ == "__main__":
    main()
