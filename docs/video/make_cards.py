"""Draws the Scope Keeper video cards (1920x1080 PNG) and placeholder slates.

Usage: python3 make_cards.py [out_dir]
Needs Pillow. Uses the Inter font if it is installed, otherwise Pillow's default.
"""
import json, os, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "cards")
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(OUT, "slates"), exist_ok=True)

W, H = 1920, 1080
BG = (11, 25, 48)
PANEL = (22, 44, 80)
INK = (240, 244, 250)
MUTED = (160, 176, 200)
ACCENT = (255, 196, 61)
GREEN = (80, 200, 140)
RED = (240, 100, 100)

FONT_DIRS = ["/usr/share/fonts/opentype/inter", "/Library/Fonts", os.path.expanduser("~/Library/Fonts")]


def font(weight, size):
    for d in FONT_DIRS:
        p = os.path.join(d, f"Inter-{weight}.otf")
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default(size)


def canvas():
    img = Image.new("RGB", (W, H), BG)
    return img, ImageDraw.Draw(img)


def center(d, y, text, f, fill=INK):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)


def box(d, x, y, w, h, title, sub="", fill=PANEL, outline=None):
    d.rounded_rectangle([x, y, x + w, y + h], radius=18, fill=fill, outline=outline, width=3)
    ft, fs = font("SemiBold", 30), font("Regular", 23)
    d.text((x + 24, y + 20), title, font=ft, fill=INK)
    yy = y + 64
    for line in sub.split("\n"):
        if line:
            d.text((x + 24, yy), line, font=fs, fill=MUTED)
            yy += 32


def arrow(d, x1, y1, x2, y2, color=MUTED):
    d.line([x1, y1, x2, y2], fill=color, width=4)
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    for s in (2.6, -2.6):
        d.line([x2, y2, x2 + 18 * math.cos(a + s), y2 + 18 * math.sin(a + s)], fill=color, width=4)


def title_card():
    img, d = canvas()
    center(d, 330, "Scope Keeper", font("Bold", 150))
    center(d, 540, "A Rovo agent on Forge that checks client feedback", font("Regular", 46), MUTED)
    center(d, 605, "against the signed brief, right inside Jira.", font("Regular", 46), MUTED)
    center(d, 760, "by Ahmed  |  Codegeist 2026", font("Medium", 34), ACCENT)
    img.save(os.path.join(OUT, "title.png"))


def stat_overlay():
    # Transparent top-right badge, laid over the client-comment clip.
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([1010, 60, 1860, 230], radius=22, fill=(11, 25, 48, 255), outline=ACCENT, width=3)
    d.text((1045, 85), "52% of projects had scope creep", font=font("Bold", 46), fill=ACCENT)
    d.text((1045, 160), "PMI, Pulse of the Profession 2018", font=font("Regular", 30), fill=MUTED)
    img.save(os.path.join(OUT, "stat.png"))


def architecture_card():
    img, d = canvas()
    d.text((90, 60), "How it's built: 100% on Forge, Jira only", font=font("Bold", 56), fill=INK)
    d.text((90, 140), "The model reads. Code checks the facts.", font=font("Medium", 34), fill=ACCENT)
    box(d, 90, 260, 430, 170, "Team member", "asks in Rovo:\n\"Check the latest comment\"")
    box(d, 640, 230, 560, 230, "Rovo agent: Scope Keeper", "5 actions: get brief, get comment,\nrecord requests, draft change\norder, round status", outline=ACCENT)
    arrow(d, 520, 345, 635, 345)
    box(d, 1320, 230, 510, 230, "Quote checker (code)", "every quote must be in the brief\nor nothing is saved", outline=GREEN)
    arrow(d, 1200, 345, 1315, 345)
    box(d, 640, 560, 560, 170, "Forge storage (KVS)", "brief, rounds, prices, requests")
    arrow(d, 920, 460, 920, 555)
    box(d, 1320, 560, 510, 170, "Jira work items", "comments in, linked\nchange orders out")
    arrow(d, 1150, 460, 1400, 555)
    box(d, 90, 560, 430, 170, "Panel + settings", "UI Kit work item panel,\nproject settings page")
    arrow(d, 520, 645, 635, 645)
    box(d, 640, 830, 560, 150, "Workflow validator", "blocks delivery until every\nextra is priced or dropped", outline=RED)
    arrow(d, 920, 730, 920, 825)
    d.text((1320, 845), "Scopes: read:jira-work, write:jira-work,", font=font("Regular", 26), fill=MUTED)
    d.text((1320, 880), "storage:app. No calls outside Atlassian.", font=font("Regular", 26), fill=MUTED)
    img.save(os.path.join(OUT, "architecture.png"))


def next_card():
    img, d = canvas()
    d.text((160, 220), "Today", font=font("Bold", 64), fill=INK)
    for i, t in enumerate(["The brief is pasted into project settings by hand", "English only"]):
        d.text((160, 330 + i * 70), "-  " + t, font=font("Regular", 44), fill=MUTED)
    d.text((160, 560), "Next", font=font("Bold", 64), fill=ACCENT)
    for i, t in enumerate(["Import the brief from a Confluence page", "Send change orders straight to the client"]):
        d.text((160, 670 + i * 70), "-  " + t, font=font("Regular", 44), fill=INK)
    img.save(os.path.join(OUT, "next.png"))


def end_card():
    img, d = canvas()
    center(d, 360, "Scope Keeper", font("Bold", 140))
    center(d, 545, "Stop doing free work.", font("Medium", 64), ACCENT)
    center(d, 720, "github.com/whatever0148-cmd/scope-keeper", font("Regular", 38), MUTED)
    center(d, 780, "Built on Atlassian Forge and Rovo", font("Regular", 34), MUTED)
    img.save(os.path.join(OUT, "end.png"))


def settings_card():
    """The brief, rounds and price list exactly as saved in Space settings > Apps > Scope Keeper."""
    img, d = canvas()
    d.text((120, 70), "Space settings  >  Apps  >  Scope Keeper", font=font("Medium", 34), fill=MUTED)
    d.text((120, 125), "The signed brief", font=font("Bold", 60), fill=INK)
    d.rounded_rectangle([120, 230, 1180, 700], radius=18, fill=PANEL)
    brief = ("Deliverable: one 30 second promo video in 16:9 for the Lumo desk lamp launch. Includes script, "
             "AI-generated visuals, licensed stock music in an upbeat electronic style, on-screen text in English "
             "and one English voiceover. Two revision rounds are included. Revisions cover colour, timing, text "
             "corrections and swapping music within the agreed style. Not included: other aspect ratios, cutdowns, "
             "extra languages, additional scenes beyond the approved storyboard, or raw project files.")
    y = 260
    for line in textwrap.wrap(brief, 58):
        d.text((150, y), line, font=font("Regular", 31), fill=INK)
        y += 46
    x2 = 1240
    d.rounded_rectangle([x2, 230, 1800, 400], radius=18, fill=PANEL)
    d.text((x2 + 30, 250), "Revision rounds included", font=font("Medium", 30), fill=MUTED)
    d.text((x2 + 30, 300), "2", font=font("Bold", 64), fill=ACCENT)
    d.rounded_rectangle([x2, 430, 1800, 980], radius=18, fill=PANEL)
    d.text((x2 + 30, 450), "Price list (USD)", font=font("Medium", 30), fill=MUTED)
    prices = [("extra revision round", 40), ("15 second cutdown", 30), ("vertical 9:16 version", 35),
              ("extra language voiceover", 60), ("additional scene", 45)]
    for i, (k, v) in enumerate(prices):
        yy = 520 + i * 84
        d.text((x2 + 30, yy), k, font=font("Regular", 32), fill=INK)
        t = f"${v}"
        d.text((1770 - d.textlength(t, font=font("SemiBold", 32)), yy), t, font=font("SemiBold", 32),
               fill=ACCENT if v == 35 else INK)
    img.save(os.path.join(OUT, "settings.png"))


def comment_card():
    """The client's comment on the work item, word for word, with its four asks marked."""
    img, d = canvas()
    d.text((140, 270), "Client comment on '30s launch promo video'", font=font("Medium", 34), fill=MUTED)
    parts = [("Looks great! Three things: ", None), ("the lamp looks too yellow, can you cool down the colour grade?", GREEN),
             (" Also ", None), ("please fix the typo in the tagline, it says \"brigther\".", GREEN),
             (" And ", None), ("we need a vertical version for social.", RED),
             (" Oh, and ", None), ("could the voice sound a bit warmer?", ACCENT)]
    f = font("Regular", 46)
    x0, x, y, maxx, lh = 140, 140, 380, 1780, 72
    d.rounded_rectangle([110, 350, 1810, 700], radius=22, fill=PANEL)
    for text, col in parts:
        for w in text.split(" "):
            if not w:
                continue
            ww = d.textlength(w + " ", font=f)
            if x + ww > maxx:
                x, y = x0, y + lh
            if col:
                d.rectangle([x - 4, y + 54, x + ww - 10, y + 60], fill=col)
            d.text((x, y), w, font=f, fill=INK)
            x += ww
    keys = [("Colour fix", GREEN), ("Typo fix", GREEN), ("Vertical version", RED), ("Warmer voice", ACCENT)]
    xx = 140
    for k, c in keys:
        tw = d.textlength(k, font=font("SemiBold", 36))
        d.rounded_rectangle([xx, 740, xx + tw + 48, 810], radius=35, outline=c, width=4)
        d.text((xx + 24, 753), k, font=font("SemiBold", 36), fill=c)
        xx += tw + 90
    img.save(os.path.join(OUT, "comment.png"))


def slates():
    shots = json.load(open(os.path.join(HERE, "shots.json")))
    for s in shots:
        if not s["source"].startswith("clip"):
            continue
        img, d = canvas()
        d.text((90, 70), f"SCREEN CLIP {s['shot']:02d}  (record as shot{s['shot']:02d}.mov)", font=font("Bold", 44), fill=ACCENT)
        y = 170
        for line in textwrap.wrap(s["screen"], 62):
            d.text((90, y), line, font=font("Regular", 40), fill=INK)
            y += 56
        if s["edit"]:
            d.text((90, y + 20), "Edit: " + s["edit"], font=font("Regular", 34), fill=MUTED)
        img.save(os.path.join(OUT, "slates", f"shot{s['shot']:02d}.png"))


if __name__ == "__main__":
    title_card(); stat_overlay(); architecture_card(); next_card(); end_card(); settings_card(); comment_card(); slates()
    print("cards written to", OUT)
