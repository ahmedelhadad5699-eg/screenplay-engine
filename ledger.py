#!/usr/bin/env python3
"""سجل الصوت في مكان واحد: كل ملف .ogg متسجل بمدة و LUFS وذروة، ومعه أمر إعادة القص كامل.

    python3 ledger.py --dir /downloads/mamlka --out /downloads/mamlka/MANIFEST.md
"""
import argparse
import glob
import os
import re
import subprocess

RECUT = (
    "cd /downloads/screenplay-engine && python3 cut.py "
    "--scene scenes/mamlka-scene1-edge.json --lines-dir /tmp/edge/s1c "
    "--scene scenes/mamlka-scene2-edge.json --lines-dir /tmp/edge/s2c "
    "--scene scenes/mamlka-scene3-edge.json --lines-dir /tmp/edge/s3 "
    "--scene scenes/mamlka-scene4-edge.json --lines-dir /tmp/edge/s4 "
    "--scene scenes/mamlka-scene5-edge.json --lines-dir /tmp/edge/s5 "
    "--scene scenes/mamlka-scene6-edge.json --lines-dir /tmp/edge/s6 "
    "--out-voice /downloads/mamlka/mamlka-cut-s1-6-voice.ogg "
    "--out-mix /downloads/mamlka/mamlka-cut-s1-6-mix.ogg --tp -2.0 --lra 9"
)

RERENDER = (
    "python3 render_edge.py --plan scenes/mamlka-sceneN-edge.json "
    "--out-dir /tmp/edge/sN   # ثم mix.py أو cut.py"
)


def probe(path):
    d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "default=nw=1:nk=1", path], capture_output=True, text=True).stdout
    dur = float(d.strip() or 0)
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path,
                          "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True)
    txt = (out.stdout or "") + (out.stderr or "")
    i = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", txt)
    p = re.findall(r"Peak:\s*(-?\d+\.\d+)\s*dBFS", txt)
    return dur, (i[-1] if i else "?"), (p[-1] if p else "?")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="/downloads/mamlka")
    ap.add_argument("--out", default="/downloads/mamlka/MANIFEST.md")
    a = ap.parse_args()

    files = sorted(glob.glob(os.path.join(a.dir, "*.ogg")))
    rows = []
    for f in files:
        dur, lufs, peak = probe(f)
        rows.append((os.path.basename(f), dur, lufs, peak))

    lines = ["# سجل صوت مملكة الكريستال", "",
             "كل الأصوات بصوت بداية التاريخ: edge-tts / ar-EG-ShakirNeural (الرجالة) و ar-EG-SalmaNeural (نور).",
             "ماستر -16 LUFS، ذروة -1.5 dBTP، فاصل 0.45 ثانية بين المشاهد.", "",
             "| الملف | المدة | LUFS | الذروة |", "|---|---|---|---|"]
    for name, dur, lufs, peak in rows:
        lines.append(f"| {name} | {dur:.1f}s | {lufs} | {peak} dBFS |")
    lines += ["", "## إعادة القص بأمر واحد", "", "```bash", RECUT, "```", "",
              "## إعادة رندر مشهد", "", "```bash", RERENDER, "```", "",
              "سطور كل مشهد محفوظة في /tmp/edge/s1c s1f s2c s2d s3 s4 s5 s6 — إعادة أي ميكس أو قص مش محتاجة تصنيع صوت جديد.", ""]
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
