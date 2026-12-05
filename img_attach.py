#!/usr/bin/env python3
"""حط الصورة اللي اتولدت جنب الشوت جوه حزمة الإنتاج.

    python3 img_attach.py out/الحزمة.json --part 1 --scene 1 --shot 1.1 --file out/stills/1.1-first.png --which first
"""
import argparse, json, os, shutil

ap = argparse.ArgumentParser()
ap.add_argument("package")
ap.add_argument("--part", type=int, default=1)
ap.add_argument("--shot", required=True, help="shot_id مثل 1.1")
ap.add_argument("--file", required=True, help="مسار الصورة المولودة")
ap.add_argument("--which", choices=["first", "last", "image"], default="first")
ap.add_argument("--out-dir", default=None, help="مجلد الصور جنب الحزمة (افتراضي: stills)")
a = ap.parse_args()

pkg = json.load(open(a.package, encoding="utf-8"))
part = next((p for p in pkg["parts"] if p["part"] == a.part), None)
if not part:
    raise SystemExit("مفيش الجزء ده")
hit = None
for sc in part["scenes"]:
    for sh in sc["shots"]:
        if sh["shot_id"] == a.shot:
            hit = (sc, sh)
if not hit:
    raise SystemExit("مفيش الشوت ده")
sc, sh = hit
out_dir = a.out_dir or os.path.join(os.path.dirname(os.path.abspath(a.package)), "stills")
os.makedirs(out_dir, exist_ok=True)
target = os.path.join(out_dir, os.path.basename(a.file))
if os.path.abspath(a.file) != os.path.abspath(target):
    shutil.copy2(a.file, target)
if a.which == "first":
    sh["first_frame"]["image"] = target
    sh["first_frame"]["status"] = "done"
elif a.which == "last":
    sh["last_frame"]["image"] = target
    sh["last_frame"]["status"] = "done"
sh["image"] = target
json.dump(pkg, open(a.package, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"اتربطت الصورة بالشوت {sh['shot_id']}: {target}")
print("البرومبت اللي اتولدت منه:")
print(sh["first_frame"]["prompt"])
