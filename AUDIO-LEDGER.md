# سجل صوت مملكة الكريستال

كل الأصوات بصوت بداية التاريخ: edge-tts / ar-EG-ShakirNeural (الرجالة) و ar-EG-SalmaNeural (نور).
ماستر -16 LUFS، ذروة -1.5 dBTP، فاصل 0.45 ثانية بين المشاهد.

| الملف | المدة | LUFS | الذروة |
|---|---|---|---|
| mamlka-cut-s1-2-mix.ogg | 91.6s | -16.0 | -1.4 dBFS |
| mamlka-cut-s1-2-voice.ogg | 91.6s | -16.0 | -1.5 dBFS |
| mamlka-cut-s1-3-mix.ogg | 140.3s | -16.1 | -1.5 dBFS |
| mamlka-cut-s1-3-voice.ogg | 140.3s | -16.0 | -1.5 dBFS |
| mamlka-cut-s1-4-mix.ogg | 186.4s | -16.1 | -1.5 dBFS |
| mamlka-cut-s1-4-voice.ogg | 186.4s | -16.0 | -1.5 dBFS |
| mamlka-cut-s1-5-mix.ogg | 233.6s | -16.1 | -1.5 dBFS |
| mamlka-cut-s1-5-voice.ogg | 233.6s | -16.1 | -1.5 dBFS |
| mamlka-cut-s1-6-mix.ogg | 278.1s | -16.1 | -1.5 dBFS |
| mamlka-cut-s1-6-voice.ogg | 278.1s | -16.1 | -1.5 dBFS |
| mamlka-scene1-edge-female-mix.ogg | 41.6s | -16.1 | -1.5 dBFS |
| mamlka-scene1-edge-female-voice.ogg | 41.6s | -16.1 | -1.5 dBFS |
| mamlka-scene1-edge-mix.ogg | 41.0s | -16.1 | -1.6 dBFS |
| mamlka-scene1-edge-voice.ogg | 41.0s | -16.1 | -1.5 dBFS |
| mamlka-scene1-mix.ogg | 59.7s | -16.6 | -0.5 dBFS |
| mamlka-scene1-v2-mix.ogg | 63.1s | -16.3 | -0.7 dBFS |
| mamlka-scene1-v2-voice.ogg | 63.1s | -16.2 | -0.6 dBFS |
| mamlka-scene1-voice.ogg | 59.7s | -16.4 | -0.9 dBFS |
| mamlka-scene2-mix.ogg | 50.1s | -16.0 | -1.2 dBFS |
| mamlka-scene2-onemale-mix.ogg | 47.6s | -16.0 | -1.1 dBFS |
| mamlka-scene2-onemale-voice.ogg | 47.6s | -16.0 | -1.2 dBFS |
| mamlka-scene2-voice.ogg | 50.1s | -16.0 | -1.3 dBFS |
| mamlka-scene3-mix.ogg | 48.3s | -16.1 | -1.5 dBFS |
| mamlka-scene3-voice.ogg | 48.3s | -16.0 | -1.5 dBFS |
| mamlka-scene4-mix.ogg | 45.6s | -16.1 | -1.6 dBFS |
| mamlka-scene4-voice.ogg | 45.6s | -16.1 | -1.7 dBFS |
| mamlka-scene5-mix.ogg | 46.8s | -16.1 | -1.4 dBFS |
| mamlka-scene5-voice.ogg | 46.8s | -16.1 | -1.3 dBFS |
| mamlka-scene6-mix.ogg | 44.0s | -16.1 | -1.7 dBFS |
| mamlka-scene6-voice.ogg | 44.0s | -16.1 | -1.7 dBFS |

## إعادة القص بأمر واحد

```bash
cd /downloads/screenplay-engine && python3 cut.py --scene scenes/mamlka-scene1-edge.json --lines-dir /tmp/edge/s1c --scene scenes/mamlka-scene2-edge.json --lines-dir /tmp/edge/s2c --scene scenes/mamlka-scene3-edge.json --lines-dir /tmp/edge/s3 --scene scenes/mamlka-scene4-edge.json --lines-dir /tmp/edge/s4 --scene scenes/mamlka-scene5-edge.json --lines-dir /tmp/edge/s5 --scene scenes/mamlka-scene6-edge.json --lines-dir /tmp/edge/s6 --out-voice /downloads/mamlka/mamlka-cut-s1-6-voice.ogg --out-mix /downloads/mamlka/mamlka-cut-s1-6-mix.ogg --tp -2.0 --lra 9
```

## إعادة رندر مشهد

```bash
python3 render_edge.py --plan scenes/mamlka-sceneN-edge.json --out-dir /tmp/edge/sN   # ثم mix.py أو cut.py
```

سطور كل مشهد محفوظة في /tmp/edge/s1c s1f s2c s2d s3 s4 s5 s6 — إعادة أي ميكس أو قص مش محتاجة تصنيع صوت جديد.
