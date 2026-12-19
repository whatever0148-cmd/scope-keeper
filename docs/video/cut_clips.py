"""Cuts the one long demo recording into recordings/shotNN.mp4 for assemble.py.

Usage: python3 cut_clips.py RAW.mp4 [out_dir]
RAW is the cropped screen recording of the Jira demo (sk-demo-raw.mp4).
Times below are seconds in RAW, picked from contact sheets. Each piece is
(start, end, speed); pieces of one shot are joined. Long waits are sped up.
Only Jira frames are used. Shot 3 is a slow zoom on the client comment.
Needs ffmpeg on PATH.
"""
import os, subprocess, sys, tempfile, shutil

CUTS = {
    1:  [(459, 466, 3.0), (470, 476, 1.0)],                 # status to Done, then 'Transition failed'
    4:  [(153, 160, 3.0)],                                  # pick the agent
    6:  [(162, 170, 2.0), (209, 228, 3.0)],                 # ask, then Confirm selected
    7:  [(270, 300, 2.0)],                                  # the four labelled requests
    8:  [(300, 357, 3.0)],                                  # vertical version row, round 1 of 2
    9:  [(372, 402, 4.0)],                                  # yes, draft the change order
    10: [(428, 446, 1.6)],                                  # linked change order work item
    11: [(507, 515, 2.0), (546, 556, 2.0), (573, 591, 4.0)],  # the trick and the refusal
    12: [(612, 628, 2.0), (669, 676, 1.0)],                 # not an exact quote, nothing saved; panel
    13: [(675, 735, 5.0)],                                  # panel buttons, Ready to deliver
    14: [(749, 762, 3.0), (765, 771, 1.0)],                 # Done passes
}
COMMENT_FRAME = 179   # client comment visible at the bottom of the work item
COMMENT_SECONDS = 21

VF = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0B1930,fps=30,format=yuv420p"


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("ffmpeg failed:\n" + " ".join(cmd) + "\n" + r.stderr[-1500:])


def main():
    raw = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "recordings")
    os.makedirs(out, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="sk-cut-")
    try:
        for shot, pieces in CUTS.items():
            parts = []
            for i, (a, b, sp) in enumerate(pieces):
                p = os.path.join(tmp, f"s{shot:02d}_{i}.mp4")
                run(["ffmpeg", "-y", "-v", "error", "-ss", str(a), "-to", str(b), "-i", raw, "-an",
                     "-vf", f"setpts=PTS/{sp},{VF}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", p])
                parts.append(p)
            lst = os.path.join(tmp, f"l{shot}.txt")
            open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
            run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy",
                 os.path.join(out, f"shot{shot:02d}.mp4")])
            print(f"shot{shot:02d}.mp4  {sum((b - a) / sp for a, b, sp in pieces):.1f} s")
        # shot 3: slow push-in on the comment (bottom left of the work item)
        png = os.path.join(tmp, "comment.png")
        run(["ffmpeg", "-y", "-v", "error", "-ss", str(COMMENT_FRAME), "-i", raw, "-frames:v", "1", png])
        n = COMMENT_SECONDS * 30
        zp = (f"scale=3840:-2,zoompan=z='1+0.9*on/{n}':x='(iw-iw/zoom)*0.25':y='(ih-ih/zoom)*1.0'"
              f":d={n}:s=1920x1080:fps=30,format=yuv420p")
        run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", png, "-vf", zp, "-frames:v", str(n),
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", os.path.join(out, "shot03.mp4")])
        print(f"shot03.mp4  {COMMENT_SECONDS:.1f} s (zoom on comment)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
