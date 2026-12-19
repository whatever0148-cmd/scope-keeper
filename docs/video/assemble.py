"""Builds the Scope Keeper demo video from recorded clips, the voiceover and the cards.

Usage:
  python3 assemble.py [--in DIR] [--out final.mp4] [--no-burn]

DIR (default: ./recordings) may hold:
  shot01.mov ... shot14.mov   screen recordings, one per shot in shots.json (.mov or .mp4)
  vo01.m4a ... vo17.m4a       one voice file per line  (.m4a, .wav, .mp3 or .aiff)
  or vo.m4a                   the whole voiceover in one take, with a pause of at
                              least 0.8 s between lines; it is split at the 16 longest pauses.

Anything missing is filled in: a missing clip becomes its slate from cards/slates,
a missing voice line becomes silence timed at 147 words a minute. So with an
empty folder this renders the timing animatic.

Each shot lasts as long as its voice line plus 0.5 s, or the clip, whichever is
longer; a short clip holds its last frame. Captions (captions.srt) are written
from the script and the real voice timings, and burned in unless --no-burn.
Needs ffmpeg and ffprobe on PATH, and Python 3.8+. No other installs.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
WPS = 147 / 60.0


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("ffmpeg failed:\n" + " ".join(cmd) + "\n" + r.stderr[-2000:])
    return r


def duration(path):
    if shutil.which("ffprobe"):
        r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path])
        return float(r.stdout.strip())
    # no ffprobe: read "Duration: hh:mm:ss.xx" from ffmpeg's own banner
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    if not m:
        sys.exit("could not read the duration of " + path)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def find(d, stem, exts):
    for e in exts:
        p = os.path.join(d, stem + e)
        if os.path.exists(p):
            return p
    return None


def split_whole_take(path, n, tmp):
    """Split one voice take into n parts at the n-1 longest silences."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=noise=-35dB:d=0.6", "-f", "null", "-"],
                       capture_output=True, text=True)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    gaps = sorted(zip(starts, ends), key=lambda g: g[0] - g[1])  # longest first
    total = duration(path)
    inner = [g for g in gaps if g[0] > 0.3 and g[1] < total - 0.3]
    if len(inner) < n - 1:
        sys.exit(f"Found only {len(inner)} pauses in {path}; need {n - 1}. Leave a clear 1 s pause between lines, or record vo01..vo{n:02d} separately.")
    cuts = sorted(inner[: n - 1])
    bounds, prev = [], 0.0
    for s, e in cuts:
        bounds.append((prev, s + 0.15)); prev = max(e - 0.15, s + 0.15)
    bounds.append((prev, total))
    parts = []
    for i, (a, b) in enumerate(bounds, 1):
        out = os.path.join(tmp, f"vo{i:02d}.wav")
        run(["ffmpeg", "-y", "-v", "error", "-i", path, "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-ar", "48000", "-ac", "1", out])
        parts.append(out)
    return parts


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def chunks(text, max_words=9):
    words = text.split(); out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= max_words or (w[-1] in ".?!" and len(cur) >= 4):
            out.append(" ".join(cur)); cur = []
    if cur:
        out.append(" ".join(cur))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="indir", default=os.path.join(HERE, "recordings"))
    ap.add_argument("--out", default=os.path.join(HERE, "scope-keeper-demo.mp4"))
    ap.add_argument("--no-burn", action="store_true")
    a = ap.parse_args()
    shots = json.load(open(os.path.join(HERE, "shots.json")))
    cards = os.path.join(HERE, "cards")
    os.makedirs(a.indir, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="sk-video-")
    try:
        whole = find(a.indir, "vo", [".m4a", ".wav", ".mp3", ".aiff"])
        voices = split_whole_take(whole, len(shots), tmp) if whole else [None] * len(shots)
        if not whole:
            voices = [find(a.indir, f"vo{s['shot']:02d}", [".m4a", ".wav", ".mp3", ".aiff"]) for s in shots]
        segs, srt, t, report = [], [], 0.0, []
        for s, vo in zip(shots, voices):
            n = s["shot"]
            vdur = duration(vo) if vo else len(s["line"].split()) / WPS
            clip = find(a.indir, f"shot{n:02d}", [".mov", ".mp4", ".MOV", ".MP4"]) if s["source"] == "clip" else None
            if s["source"].startswith("card:"):
                still = os.path.join(cards, s["source"].split(":", 1)[1]); seg_d = vdur + 0.8
            elif clip:
                still = None; seg_d = max(vdur + 0.5, duration(clip))
            else:
                still = os.path.join(cards, "slates", f"shot{n:02d}.png"); seg_d = vdur + 0.5
            report.append(f"shot {n:02d}: {'clip' if clip else ('card' if s['source'].startswith('card') else 'SLATE (no clip yet)')}, voice {'yes' if vo else 'none'}, {seg_d:.1f} s")
            out = os.path.join(tmp, f"seg{n:02d}.mp4")
            vf = f"scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0B1930,fps={FPS},format=yuv420p"
            cmd = ["ffmpeg", "-y", "-v", "error"]
            if still:
                cmd += ["-loop", "1", "-t", f"{seg_d:.3f}", "-i", still]
            else:
                cmd += ["-i", clip]
                vf += f",tpad=stop_mode=clone:stop_duration={max(0.0, seg_d - duration(clip)) + 0.1:.3f}"
            if vo:
                cmd += ["-i", vo]
            else:
                cmd += ["-f", "lavfi", "-t", f"{seg_d:.3f}", "-i", "anullsrc=r=48000:cl=mono"]
            if n == 3:  # stat badge over the client comment
                cmd += ["-loop", "1", "-t", f"{seg_d:.3f}", "-i", os.path.join(cards, "stat.png")]
                fc = f"[0:v]{vf}[b];[2:v]format=rgba,fade=in:st={seg_d * 0.45:.2f}:d=0.4:alpha=1[o];[b][o]overlay=0:0[v]"
                cmd += ["-filter_complex", fc, "-map", "[v]", "-map", "1:a"]
            else:
                cmd += ["-vf", vf, "-map", "0:v", "-map", "1:a"]
            cmd += ["-af", f"apad,atrim=0:{seg_d:.3f},aresample=48000", "-ac", "1", "-t", f"{seg_d:.3f}",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "160k", out]
            run(cmd)
            segs.append(out)
            pieces = chunks(s["line"]); words = sum(len(p.split()) for p in pieces); ct = t + 0.1
            for p in pieces:
                d = vdur * len(p.split()) / words
                srt.append((ct, ct + d, p)); ct += d
            t += seg_d
        lst = os.path.join(tmp, "list.txt")
        open(lst, "w").write("".join(f"file '{p}'\n" for p in segs))
        srt_path = os.path.join(HERE, "captions.srt")
        with open(srt_path, "w") as f:
            for i, (s0, s1, txt) in enumerate(srt, 1):
                f.write(f"{i}\n{srt_time(s0)} --> {srt_time(s1)}\n{txt}\n\n")
        joined = os.path.join(tmp, "joined.mp4")
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined])
        if a.no_burn:
            shutil.copy(joined, a.out)
        else:
            shutil.copy(srt_path, os.path.join(tmp, "c.srt"))
            style = "FontName=Inter,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,Outline=6,Shadow=0,MarginV=40"
            r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", joined, "-vf", f"subtitles=c.srt:force_style='{style}'",
                                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "copy", a.out], cwd=tmp, capture_output=True, text=True)
            if r.returncode != 0:
                sys.exit("caption burn failed:\n" + r.stderr[-2000:])
        print("\n".join(report))
        print(f"total {t:.1f} s ({int(t // 60)}:{int(t % 60):02d}) -> {a.out}\ncaptions -> {srt_path}")
        if t >= 300:
            print("WARNING: 5:00 or longer. Codegeist's limit is under 5 minutes.")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
