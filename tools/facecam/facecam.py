"""Builds a demo video: the screen demo full frame, the speaker's camera in a round
bubble in the bottom-left corner, the speaker's own voice, and captions from the script.

Usage: python3 facecam.py SCRIPT.json CAM.mov SCREEN_DIR OUT.mp4 [--no-burn]

SCRIPT.json: {"lines": ["first line", "second line", ...]}  (what the speaker reads, in order)
CAM.mov:     one QuickTime movie recording (camera + mic) of the whole script, with a pause
             of about 1 s between lines. It is split at the longest pauses.
SCREEN_DIR:  shot01.mp4 ... shotNN.mp4, one screen clip per line. A clip longer than its
             line is sped up (up to 4x, then trimmed); a shorter one holds its last frame.
             A missing clip shows the previous frame.
Needs ffmpeg on PATH (ffprobe not needed).
"""
import json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
VF = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0B1930,fps=30,format=yuv420p"


def run(cmd, cwd=None):
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=cwd)
    if r.returncode != 0:
        sys.exit("ffmpeg failed:\n" + " ".join(cmd) + "\n" + r.stderr[-1500:])
    return r


def duration(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    if not m:
        sys.exit("could not read the duration of " + path)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def line_bounds(cam, n):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", cam, "-vn", "-af", "silencedetect=noise=-35dB:d=0.6", "-f", "null", "-"],
                       capture_output=True, text=True)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    total = duration(cam)
    gaps = list(zip(starts, ends))
    lead = gaps[0][1] - 0.2 if gaps and gaps[0][0] < 0.3 else 0.0          # silence before line 1
    tail = gaps[-1][0] + 0.4 if gaps and gaps[-1][1] > total - 0.3 else total  # silence after the last line
    inner = sorted([g for g in gaps if g[0] > lead + 0.3 and g[1] < tail - 0.3], key=lambda g: g[0] - g[1])
    if len(inner) < n - 1:
        sys.exit(f"Found only {len(inner)} pauses between lines in {cam}; need {n - 1}. Record again with a clear 1 s pause after each line.")
    cuts = sorted(inner[: n - 1])
    marks = [max(0.0, lead)] + [(s + e) / 2 for s, e in cuts] + [tail]
    return marks


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def chunks(text, max_words=9):
    out, cur = [], []
    for w in text.split():
        cur.append(w)
        if len(cur) >= max_words or (w[-1] in ".?!:" and len(cur) >= 4):
            out.append(" ".join(cur)); cur = []
    if cur:
        out.append(" ".join(cur))
    return out


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    burn = "--no-burn" not in sys.argv
    script, cam, sdir, out = [os.path.abspath(x) for x in a]
    lines = json.load(open(script))["lines"]
    n = len(lines)
    marks = line_bounds(cam, n)
    tmp = tempfile.mkdtemp(prefix="facecam-")
    try:
        segs, srt, prev_png = [], [], None
        for i in range(n):
            d = marks[i + 1] - marks[i]
            clip = os.path.join(sdir, f"shot{i + 1:02d}.mp4")
            seg = os.path.join(tmp, f"seg{i:02d}.mp4")
            if os.path.exists(clip):
                cd = duration(clip)
                speed = min(4.0, cd / d) if cd > d else 1.0
                hold = max(0.0, d - cd / speed) + 0.1
                vf = f"setpts=PTS/{speed:.4f},{VF},tpad=stop_mode=clone:stop_duration={hold:.3f}"
                run(["ffmpeg", "-y", "-v", "error", "-i", clip, "-an", "-vf", vf, "-t", f"{d:.3f}", "-c:v", "libx264",
                     "-preset", "veryfast", "-crf", "20", seg])
            else:
                src = prev_png or os.path.join(HERE, "blank.png")
                if not os.path.exists(src):
                    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=0x0B1930:s=1920x1080", "-frames:v", "1", src])
                run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", src, "-vf", VF, "-t", f"{d:.3f}", "-c:v", "libx264",
                     "-preset", "veryfast", "-crf", "20", seg])
            prev_png = os.path.join(tmp, f"last{i:02d}.png")
            run(["ffmpeg", "-y", "-v", "error", "-sseof", "-0.2", "-i", seg, "-frames:v", "1", prev_png])
            segs.append(seg)
            pieces = chunks(lines[i]); words = sum(len(p.split()) for p in pieces)
            t = marks[i] - marks[0] + 0.15; speak = d - 0.6
            for p in pieces:
                dd = speak * len(p.split()) / words
                srt.append((t, t + dd, p)); t += dd
        lst = os.path.join(tmp, "list.txt")
        open(lst, "w").write("".join(f"file '{p}'\n" for p in segs))
        screen = os.path.join(tmp, "screen.mp4")
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", screen])
        with open(os.path.join(tmp, "c.srt"), "w") as f:
            for k, (s0, s1, txt) in enumerate(srt, 1):
                f.write(f"{k}\n{srt_time(s0)} --> {srt_time(s1)}\n{txt}\n\n")
        shutil.copy(os.path.join(tmp, "c.srt"), os.path.splitext(out)[0] + ".srt")
        total = marks[-1] - marks[0]
        S = 360
        fc = (f"[1:v]trim=start={marks[0]:.3f}:duration={total:.3f},setpts=PTS-STARTPTS,"
              f"crop='min(iw,ih)':'min(iw,ih)',scale={S}:{S},fps=30,format=rgba[c];"
              f"[2:v]format=gray,scale={S}:{S}[m];[c][m]alphamerge[cm];"
              f"[0:v][3:v]overlay=34:H-{S}-46[b];[b][cm]overlay=40:H-{S}-40[v0]")
        if burn:
            style = "FontName=Inter,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,Outline=6,Shadow=0,MarginV=40,MarginL=60"
            fc += f";[v0]subtitles=c.srt:force_style='{style}'[v]"
        else:
            fc += ";[v0]null[v]"
        run(["ffmpeg", "-y", "-v", "error", "-i", screen, "-i", cam, "-loop", "1", "-i", os.path.join(HERE, "mask.png"),
             "-loop", "1", "-i", os.path.join(HERE, "ring.png"), "-filter_complex", fc, "-map", "[v]", "-map", "1:a",
             "-af", f"atrim=start={marks[0]:.3f}:duration={total:.3f},asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5",
             "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "160k",
             "-ar", "48000", os.path.abspath(out)], cwd=tmp)
        print("\n".join(f"line {i + 1}: {marks[i + 1] - marks[i]:.1f} s" for i in range(n)))
        print(f"total {total:.1f} s ({int(total // 60)}:{int(total % 60):02d}) -> {out}")
        if total >= 120:
            print("WARNING: 2:00 or longer. Open Agentic Web asks for under 2 minutes.")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
