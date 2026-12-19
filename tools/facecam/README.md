# Face-cam demo videos (Museum Relay, Bijli Desk)

Screen demo full frame, Ahmed's camera in a round bubble bottom left, his own voice, captions.

1. Ahmed records himself reading the lines (QuickTime > File > New Movie Recording), a 1 s pause after each line:
   museumrelay.json -> ~/Desktop/museumrelay-cam.mov, bijli.json -> ~/Desktop/bijli-cam.mov
2. Screen clips per line go in a folder as shot01.mp4 ... shot07.mp4 (cut from a screen recording of the demo).
3. `python3 facecam.py museumrelay.json ~/Desktop/museumrelay-cam.mov <clips> ~/Desktop/museumrelay-demo.mp4`

Each line's screen clip is fitted to how long he took to say it. Under 2:00 is checked.
