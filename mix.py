#!/usr/bin/env python3
"""ميكس الصوت السينمائي: سطور منفصلة ← حوار مقصوص ومتوازن ← ماستر -16 LUFS + بد أرضية بتخفت تحت الكلام.

    python3 mix.py --lines-dir /tmp/lines --plan /tmp/plan.json \
        --out-voice /downloads/scene-voice.ogg --out-mix /downloads/scene-mix.ogg

plan.json:
{
  "bed": "crystal-dawn",
  "lines": [
    {"file": "01.wav", "speaker": "الراوي", "tone": "narration", "pause_after": 0.55},
    {"file": "02.wav", "speaker": "الحاج سليم", "tone": "warning", "pause_after": 0.35}
  ]
}
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile

FF = "ffmpeg"
FP = "ffprobe"

# إخراج كل نبرة: EQ + سرعة بسيطة (اتجاه تمثيل، مش فلتر عشوائي)
TONES = {
    "narration": "highpass=f=85,lowpass=f=11000,atempo=0.98",
    "whisper": "highpass=f=140,lowpass=f=8500,volume=1.25,atempo=0.96",
    "warning": "highpass=f=95,lowpass=f=10000,acompressor=threshold=0.12:ratio=3:attack=8:release=180",
    "grief": "highpass=f=90,lowpass=f=7000,atempo=0.95",
    "defiance": "highpass=f=100,lowpass=f=12000,acompressor=threshold=0.1:ratio=2.5:attack=5:release=120,atempo=1.03",
    "breath": "highpass=f=160,lowpass=f=9000,volume=1.15,atempo=0.97",
    "pause": None,
}


def run(args, capture=True):
    p = subprocess.run(args, capture_output=capture, text=True)
    if p.returncode != 0:
        sys.stderr.write((p.stderr or "")[-1200:] + "\n")
        raise SystemExit(f"ffmpeg فشل: {' '.join(args[:6])}…")
    return (p.stdout or "") + (p.stderr or "")


def duration(path):
    out = run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path])
    return float(out.strip())


def lufs(path):
    out = run([FF, "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"])
    i = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", out)
    tp = re.findall(r"Peak:\s*(-?\d+\.\d+)\s*dBFS", out)
    return (float(i[-1]) if i else None), (float(tp[-1]) if tp else None)


def trim_and_shape(src, dst, tone):
    """قص السكوت من الأول والآخر + نبرة السطر + توحيد مستوى السطر على -19 LUFS."""
    chain = ["silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04",
             "areverse",
             "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04",
             "areverse"]
    t = TONES.get(tone)
    if t:
        chain.append(t)
    tmp = dst + ".tmp.wav"
    run([FF, "-y", "-i", src, "-af", ",".join(chain), "-ac", "1", "-ar", "48000", tmp])
    l, _ = lufs(tmp)
    gain = 0.0
    if l is not None:
        gain = max(-12.0, min(12.0, -19.0 - l))
    run([FF, "-y", "-i", tmp, "-af", f"volume={gain:.1f}dB,alimiter=limit=0.9", "-ac", "1", "-ar", "48000", dst])
    os.remove(tmp)
    return duration(dst)


def silence(dst, sec, rate=48000):
    run([FF, "-y", "-f", "lavfi", "-i", f"anullsrc=r={rate}:cl=mono", "-t", f"{sec:.2f}", "-ac", "1", dst])


def build_dialogue(lines_dir, plan, work):
    parts, total = [], 0.0
    for idx, ln in enumerate(plan["lines"], 1):
        tone = (ln.get("tone") or "narration").lower()
        if tone == "pause":
            f = os.path.join(work, f"p{idx:02d}.wav")
            silence(f, float(ln.get("pause_after", 0.6)))
            parts.append(f)
            total += duration(f)
            continue
        src = os.path.join(lines_dir, ln["file"])
        if not os.path.exists(src):
            raise SystemExit(f"مفيش السطر: {src}")
        dst = os.path.join(work, f"l{idx:02d}.wav")
        d = trim_and_shape(src, dst, tone)
        parts.append(dst)
        total += d
        gap = float(ln.get("pause_after", 0.35))
        if gap > 0:
            g = os.path.join(work, f"g{idx:02d}.wav")
            silence(g, gap)
            parts.append(g)
            total += gap
    lst = os.path.join(work, "dialogue.txt")
    with open(lst, "w", encoding="utf-8") as f:
        for p in parts:
            f.write(f"file '{p}'\n")
    out = os.path.join(work, "dialogue.wav")
    run([FF, "-y", "-f", "concat", "-safe", "0", "-i", lst, "-ac", "1", "-ar", "48000", out])
    return out, total


def make_bed(kind, dur, work):
    """بد أرضية: مدينة كريستال عند الفجر — هوا، أجراس بعيدة، درون واطي."""
    d = dur + 1.2
    if kind == "none":
        return None
    wind = (f"anoisesrc=color=pink:amplitude=0.30:duration={d:.2f},"
            f"highpass=f=70,lowpass=f=650,tremolo=f=0.11:d=0.55,volume=0.30")
    drone = (f"sine=frequency=55:duration={d:.2f},tremolo=f=0.12:d=0.5,volume=0.16[dr1];"
             f"sine=frequency=82.5:duration={d:.2f},tremolo=f=0.15:d=0.4,volume=0.10[dr2];"
             f"[dr1][dr2]amix=inputs=2:normalize=0[drone]")
    bell_times = [1.2, 9.0, 18.5, 28.0, 39.0, 51.0]
    bells = []
    labels = []
    for i, t in enumerate(bell_times):
        if t > d - 2:
            continue
        bells.append(f"sine=frequency=1046:duration=2.6,afade=t=in:st=0:d=0.02,"
                     f"afade=t=out:st=0.4:d=2.2,volume=0.07,adelay={int(t*1000)}|{int(t*1000)}[b{i}]")
        labels.append(f"[b{i}]")
    graph = f"{wind}[wind];{drone};{';'.join(bells)};" if bells else f"{wind}[wind];{drone};"
    if bells:
        graph += f"[wind][drone]{''.join(labels)}amix=inputs={2+len(labels)}:normalize=0,"
    else:
        graph += "[wind][drone]amix=inputs=2:normalize=0,"
    graph += "volume=7dB,alimiter=limit=0.7[bed]"
    out = os.path.join(work, "bed.wav")
    run([FF, "-y", "-filter_complex", graph, "-map", "[bed]", "-t", f"{d:.2f}", "-ac", "1", "-ar", "48000", out])
    return out


def master(src, dst, lufs_target=-16.0, tp=-2.0):
    """ماستر باس-تين loudnorm (قياس ← تطبيق خطي) على -16 LUFS، ذروة -1.5 dBTP، بعدين أوبوس."""
    out = run([FF, "-hide_banner", "-i", src, "-af",
               f"loudnorm=I={lufs_target}:TP={tp}:LRA=11:print_format=json", "-f", "null", "-"])
    js = out[out.rindex("{"):out.rindex("}") + 1]
    m = json.loads(js)
    tmp = dst + ".m.wav"
    run([FF, "-y", "-i", src, "-af",
         (f"loudnorm=I={lufs_target}:TP={tp}:LRA=11:linear=true"
          f":measured_I={m['input_i']}:measured_TP={m['input_tp']}"
          f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
          f":offset={m['target_offset']}"),
         "-ac", "1", "-ar", "48000", tmp])
    run([FF, "-y", "-i", tmp, "-c:a", "libopus", "-b:a", "96k", "-ac", "1", "-ar", "48000", dst])
    os.remove(tmp)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lines-dir", required=True)
    ap.add_argument("--plan", required=True)
    ap.add_argument("--out-voice", required=True)
    ap.add_argument("--out-mix", required=True)
    ap.add_argument("--bed", default=None, help="نوع البد الأرضي (افتراضي من الخطة)")
    ap.add_argument("--lufs", type=float, default=-16.0)
    a = ap.parse_args()

    plan = json.load(open(a.plan, encoding="utf-8"))
    bed_kind = a.bed or plan.get("bed", "crystal-dawn")
    work = tempfile.mkdtemp(prefix="mix-")

    dialogue, speech = build_dialogue(a.lines_dir, plan, work)
    print(f"حوار: {speech:.1f} ثانية خام بعد القص")

    # 1) صوت بس
    master(dialogue, a.out_voice, a.lufs)
    vi, vt = lufs(a.out_voice)
    print(f"صوت بس: {a.out_voice} · {vi} LUFS · peak {vt} dBFS · {duration(a.out_voice):.1f}s")

    # 2) البد + الدك
    bed = make_bed(bed_kind, duration(dialogue), work)
    mixed = os.path.join(work, "mixed.wav")
    if bed:
        graph = ("[0:a]asplit=2[voice][key];"
                 f"[1:a]volume=0.9[bedraw];"
                 "[bedraw][key]sidechaincompress=threshold=0.02:ratio=9:attack=12:release=320:makeup=1[bedduck];"
                 "[voice][bedduck]amix=inputs=2:normalize=0:duration=first[mix]")
        run([FF, "-y", "-i", dialogue, "-i", bed, "-filter_complex", graph, "-map", "[mix]",
             "-ac", "1", "-ar", "48000", mixed])
    else:
        mixed = dialogue
    master(mixed, a.out_mix, a.lufs)
    mi, mt = lufs(a.out_mix)
    print(f"ميكس كامل: {a.out_mix} · {mi} LUFS · peak {mt} dBFS · {duration(a.out_mix):.1f}s · bed={bed_kind}")


if __name__ == "__main__":
    main()
