#!/bin/sh
# Reads each line of voiceover.txt with the Mac's built-in voice into recordings/voNN.aiff.
# Usage: sh make_voice.sh [voice name]   (default: the best English voice installed)
# Delete recordings/vo*.aiff and record your own vo.m4a to use your own voice instead.
cd "$(dirname "$0")" || exit 1
mkdir -p recordings
V="$1"
if [ -z "$V" ]; then
  for c in "Evan (Premium)" "Evan (Enhanced)" "Nathan (Premium)" "Nathan (Enhanced)" "Tom (Enhanced)" "Alex" "Daniel (Enhanced)" "Daniel" "Samantha"; do
    if say -v '?' | grep -qE "^$c( |\\()"; then V="$c"; break; fi
  done
fi
[ -z "$V" ] && V="Samantha"
echo "voice: $V"
python3 - "$V" <<'PY'
import re, subprocess, sys
voice = sys.argv[1]
lines = [l for l in open("voiceover.txt").read().split("\n") if l.strip()]
for l in lines:
    m = re.match(r"(\d+)\.\s*(.*)", l)
    if not m:
        continue
    n, text = int(m.group(1)), m.group(2).replace("$35", "35 dollars")
    subprocess.run(["say", "-v", voice, "-r", "165", "-o", f"recordings/vo{n:02d}.aiff", text], check=True)
    print(f"vo{n:02d}.aiff")
PY
