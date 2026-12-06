#!/usr/bin/env python3
"""قص متعدد المشاهد: كل مشهد بيتحسب لوحده (نفس إخراج النبرة والتمثيل)، وبعدين المشاهد بتتلحم
على تايم لاين واحد: فاصل 0.45 ثانية بين المشاهد، البد بيكمل عبر اللحامات من غير ما يبدأ من الأول،
وماستر واحد على القص كله (مش ماستر لكل مشهد).

    python3 cut.py --scene scenes/mamlka-scene1-edge.json --lines-dir /tmp/edge/s1c \
                   --scene scenes/mamlka-scene2-edge.json --lines-dir /tmp/edge/s2c \
                   --out-voice /downloads/mamlka/cut-voice.ogg --out-mix /downloads/mamlka/cut-mix.ogg
"""
import argparse
import json
import os
import sys
import tempfile

import mix as M


def concat(paths, gap, work, tag):
    parts = []
    for i, p in enumerate(paths):
        parts.append(p)
        if i < len(paths) - 1 and gap > 0:
            g = os.path.join(work, f"gap_{tag}_{i}.wav")
            M.silence(g, gap)
            parts.append(g)
    lst = os.path.join(work, f"cut_{tag}.txt")
    with open(lst, "w", encoding="utf-8") as f:
        for p in parts:
            f.write(f"file '{p}'\n")
    out = os.path.join(work, f"cut_{tag}.wav")
    M.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-ac", "1", "-ar", "48000", out])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scene", action="append", required=True, help="خطة مشهد، بالترتيب")
    ap.add_argument("--lines-dir", action="append", required=True, help="مجلد سطور المشهد، بنفس الترتيب")
    ap.add_argument("--out-voice", required=True)
    ap.add_argument("--out-mix", required=True)
    ap.add_argument("--gap", type=float, default=0.45, help="فاصل بين المشاهد (زي خط بداية التاريخ)")
    ap.add_argument("--lufs", type=float, default=-16.0)
    ap.add_argument("--tp", type=float, default=-2.0)
    ap.add_argument("--lra", type=float, default=9.0)
    a = ap.parse_args()

    if len(a.scene) != len(a.lines_dir):
        raise SystemExit("عدد الخطط لازم يساوي عدد مجلدات السطور")

    work = tempfile.mkdtemp(prefix="cut-")
    dialogues, offsets = [], []
    total = 0.0
    windows = []

    for idx, (plan_path, lines_dir) in enumerate(zip(a.scene, a.lines_dir)):
        plan = json.load(open(plan_path, encoding="utf-8"))
        sw = os.path.join(work, f"s{idx}")
        os.makedirs(sw, exist_ok=True)
        dlg, dur, starts = M.build_dialogue(lines_dir, plan, sw)
        dialogues.append(dlg)
        offsets.append(total)
        print(f"مشهد {idx + 1}: {dur:.1f}ث يبدأ عند {total:.2f}ث")

        # الموتيف في كل مشهد: بيدخل عند أول نبرة تحذير وبيسكت عند أول تحدٍّ بعده
        win_in = win_out = None
        for ln in plan["lines"]:
            tone = (ln.get("tone") or "").lower()
            st = starts.get(ln["file"])
            if st is None:
                continue
            if win_in is None and tone == "warning":
                win_in = total + st
            elif win_in is not None and win_out is None and tone == "defiance":
                win_out = total + st
        if win_in is not None:
            windows.append((win_in, win_out if win_out is not None else total))
        total += dur
        if idx < len(a.scene) - 1:
            total += a.gap

    dialogue = concat(dialogues, a.gap, work, "dialogue")
    print(f"حوار القص: {M.duration(dialogue):.1f}ث")

    M.master(dialogue, a.out_voice, a.lufs, a.tp, a.lra)
    vi, vt = M.lufs(a.out_voice)
    print(f"صوت بس: {a.out_voice} · {vi} LUFS · peak {vt} dBFS · {M.duration(a.out_voice):.1f}s")

    cues = {}
    bed = M.make_bed("crystal-dawn", M.duration(dialogue), work, cues)
    if windows:
        # نفس الموتيف في كل مشهد: مسموع جوه النافذة وساكت براها
        expr = "*".join(f"not(between(t,{a:.2f},{b:.2f}))" for a, b in windows)
        gated = os.path.join(work, "bed_gated.wav")
        M.run(["ffmpeg", "-y", "-i", bed, "-af", f"volume=enable='{expr}':volume=0",
               "-ac", "1", "-ar", "48000", gated])
        bed = gated
    cues = {"windows": [[round(a, 2), round(b, 2)] for a, b in windows]}
    mixed = os.path.join(work, "mixed.wav")
    graph = ("[0:a]asplit=2[voice][key];"
             "[1:a]volume=0.9[bedraw];"
             "[bedraw][key]sidechaincompress=threshold=0.02:ratio=9:attack=12:release=320:makeup=1[bedduck];"
             "[voice][bedduck]amix=inputs=2:normalize=0:duration=first[mix]")
    M.run(["ffmpeg", "-y", "-i", dialogue, "-i", bed, "-filter_complex", graph, "-map", "[mix]",
           "-ac", "1", "-ar", "48000", mixed])
    M.master(mixed, a.out_mix, a.lufs, a.tp, a.lra)
    mi, mt = M.lufs(a.out_mix)
    print(f"قص كامل: {a.out_mix} · {mi} LUFS · peak {mt} dBFS · {M.duration(a.out_mix):.1f}s · "
          f"موتيف {cues}")


if __name__ == "__main__":
    main()
