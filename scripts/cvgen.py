"""Builds the CV as a PDF, one file per language, from scripts/cv/cv.json.

    python scripts/cvgen.py                  every language listed in cv.json
    python scripts/cvgen.py --lang fr        only French
    python scripts/cvgen.py --lang en fr     (also "en,fr" or "en, fr")

Default output: src/assets/cv_<lang>.pdf (the files the contact page links to).
Works the same on Linux, macOS and Windows: every path is built with pathlib, relative to this file.
Needs Python 3.10+ and reportlab (pip install reportlab).
"""
import argparse
import json
import sys
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT  = SCRIPT_DIR.parent
DATA_FILE  = SCRIPT_DIR / "cv" / "cv.json"
OUT_DEFAULT = str(REPO_ROOT / "src" / "assets" / "cv_{lang}.pdf")

# ── Palette ────────────────────────────────────────────────────────────────
SIDEBAR_BG    = colors.HexColor("#2C3E50")   # dark blue-grey
ACCENT        = colors.HexColor("#5D8AA8")   # muted steel blue
WHITE         = colors.white
LIGHT_TEXT    = colors.HexColor("#BDC3C7")
BODY_TEXT     = colors.HexColor("#2C2C2C")
RULE_COLOR    = colors.HexColor("#E0E0E0")
SIDEBAR_RULE  = colors.HexColor("#3D5166")

# ── Layout ──────────────────────────────────────────────────────────────────
W, H       = A4                              # 595.27 x 841.89 pt
SIDE_W     = 175                             # sidebar width in pts
MARGIN_S   = 20                              # sidebar inner margin
MARGIN_R   = 28                              # right panel margin
TOP_PAD    = 30
PHOTO_DPI  = 300                             # photo resolution kept in the PDF (300 = sharp when printed)

# ── Fonts ────────────────────────────────────────────────────────────────────
# Using built-in Helvetica family — always available
FONT_BOLD  = "Helvetica-Bold"
FONT_REG   = "Helvetica"
FONT_OBL   = "Helvetica-Oblique"

# ─────────────────────────────────────────────────────────────────────────────
# Data: scripts/cv/cv.json, translated to one language
# ─────────────────────────────────────────────────────────────────────────────
def load_data(path):
    # utf-8 explicitly: Windows would otherwise read the file as cp1252 and garble é, —, ·
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    langs = data.get("langs")
    if not isinstance(langs, list) or not langs:
        sys.exit(f'{path}: "langs" must list the languages, e.g. ["en", "fr"]')
    return data


def localize(value, lang, langs, missing, where="cv"):
    """Returns `value` with every { "en": ..., "fr": ... } object replaced by its `lang` text.
    A missing translation falls back to the first language of `langs` and is recorded in `missing`."""
    if isinstance(value, dict):
        if value and set(value) <= set(langs):              # a translated text
            if lang in value:
                return value[lang]
            missing.append(where)
            return value.get(langs[0], next(iter(value.values())))
        return {k: localize(v, lang, langs, missing, f"{where}.{k}") for k, v in value.items() if not k.startswith("_")}
    if isinstance(value, list):
        return [localize(v, lang, langs, missing, f"{where}[{i}]") for i, v in enumerate(value)]
    return value


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────
def draw_wrapped_text(c, text, x, y, max_width, font, size, color, line_height=None):
    """Draw left-aligned wrapped text; returns final y position."""
    if line_height is None:
        line_height = size * 1.4
    c.setFont(font, size)
    c.setFillColor(color)
    words = text.split()
    line = ""
    for word in words:
        test = (line + " " + word).strip()
        if c.stringWidth(test, font, size) <= max_width:
            line = test
        else:
            c.drawString(x, y, line)
            y -= line_height
            line = word
    if line:
        c.drawString(x, y, line)
        y -= line_height
    return y


def load_photo(path, size_pt):
    """The photo ready for the PDF: turned upright (a JPEG's EXIF rotation tag is applied, otherwise a
    portrait shot can come out sideways), shrunk to what the circle needs and stored as JPEG.
    Without that, a phone photo makes the PDF several MB (the circle is under 3 cm wide)."""
    from io import BytesIO
    from PIL import Image, ImageOps   # Pillow is installed with reportlab

    target = round(size_pt / 72 * PHOTO_DPI)   # pixels of the circle's shorter side
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
    ratio = target / min(im.size)
    if ratio < 1:
        im = im.resize((round(im.width * ratio), round(im.height * ratio)), Image.LANCZOS)
    buf = BytesIO()
    im.save(buf, "JPEG", quality=88, optimize=True)
    buf.seek(0)
    return ImageReader(buf)


def draw_bullet(c, x, y, color):
    """Small right-pointing triangle (the ▸ glyph is not in Helvetica and printed as a black box)."""
    c.setFillColor(color)
    p = c.beginPath()
    p.moveTo(x, y + 0.5)
    p.lineTo(x, y + 6)
    p.lineTo(x + 4.5, y + 3.25)
    p.close()
    c.drawPath(p, fill=1, stroke=0)


def draw_home(c, x, y, color):
    """Small house (the ⌂ glyph is not in Helvetica and printed as a black box)."""
    c.setFillColor(color)
    p = c.beginPath()
    p.moveTo(x, y + 3.5)                # roof
    p.lineTo(x + 3.75, y + 7)
    p.lineTo(x + 7.5, y + 3.5)
    p.lineTo(x + 6.25, y + 3.5)         # walls
    p.lineTo(x + 6.25, y)
    p.lineTo(x + 1.25, y)
    p.lineTo(x + 1.25, y + 3.5)
    p.close()
    c.drawPath(p, fill=1, stroke=0)


def draw_mail(c, x, y, color):
    """Small envelope (✉ needs the ZapfDingbats font, which many PDF viewers don't have)."""
    c.setStrokeColor(color)
    c.setLineWidth(0.8)
    c.rect(x, y, 8, 5.5, fill=0, stroke=1)
    p = c.beginPath()
    p.moveTo(x, y + 5.5)
    p.lineTo(x + 4, y + 2.25)
    p.lineTo(x + 8, y + 5.5)
    c.drawPath(p, fill=0, stroke=1)


def draw_phone(c, x, y, color):
    """Small mobile phone (✆ needs the ZapfDingbats font, which many PDF viewers don't have)."""
    c.setStrokeColor(color)
    c.setFillColor(color)
    c.setLineWidth(0.8)
    c.roundRect(x + 1.5, y - 1, 4.5, 8, 0.9, fill=0, stroke=1)
    c.circle(x + 3.75, y + 0.2, 0.45, fill=1, stroke=0)


# contact icons drawn as shapes; any other "icon" value is printed as text ("web", "in", "gh"...)
ICONS = {"mail": draw_mail, "phone": draw_phone, "home": draw_home}


def section_header_right(c, text, y):
    """Draw a section header on the right panel with a rule."""
    c.setFont(FONT_BOLD, 9.5)
    c.setFillColor(ACCENT)
    c.drawString(SIDE_W + MARGIN_R, y, text.upper())
    rule_y = y - 4
    c.setStrokeColor(RULE_COLOR)
    c.setLineWidth(0.6)
    c.line(SIDE_W + MARGIN_R, rule_y, W - MARGIN_R, rule_y)
    return y - 18


def sidebar_section_header(c, text, y):
    """Draw a section header inside the sidebar."""
    c.setFont(FONT_BOLD, 8)
    c.setFillColor(ACCENT)
    c.drawString(MARGIN_S, y, text.upper())
    c.setStrokeColor(SIDEBAR_RULE)
    c.setLineWidth(0.5)
    c.line(MARGIN_S, y - 3, SIDE_W - MARGIN_S, y - 3)
    return y - 14


# ─────────────────────────────────────────────────────────────────────────────
# Build PDF
# ─────────────────────────────────────────────────────────────────────────────
def build(output_path, data, lang):
    L = data["labels"]
    c = canvas.Canvas(str(output_path), pagesize=A4)
    c.setTitle(data["name"] + " — CV")
    c.setAuthor(data["name"])
    c.setSubject(data["role"])

    # ── Sidebar background ──────────────────────────────────────────────────
    c.setFillColor(SIDEBAR_BG)
    c.rect(0, 0, SIDE_W, H, fill=1, stroke=0)

    # ── Photo placeholder (circle) ──────────────────────────────────────────
    photo_r   = 42
    photo_cx  = SIDE_W / 2
    photo_cy  = H - 62

    if data.get("photo"):
        box = photo_r * 2
        img = load_photo(data["photo"], box)
        iw, ih = img.getSize()

        # Always a circle: the image covers it (scaled so its shorter side fits, centered),
        # so a photo that isn't exactly square is cropped instead of changing the shape.
        scale = box / min(iw, ih)
        dw, dh = iw * scale, ih * scale

        c.saveState()
        p = c.beginPath()
        p.circle(photo_cx, photo_cy, photo_r)
        c.clipPath(p, stroke=0, fill=0)
        c.drawImage(img, photo_cx - dw / 2, photo_cy - dh / 2,
                    width=dw, height=dh, mask='auto')
        c.restoreState()
    else:
        # Placeholder circle
        c.setFillColor(SIDEBAR_RULE)
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.5)
        c.circle(photo_cx, photo_cy, photo_r, fill=1, stroke=1)
        c.setFont(FONT_REG, 8)
        c.setFillColor(LIGHT_TEXT)
        c.drawCentredString(photo_cx, photo_cy - 3, L["photo"])

    # ── Name + Role ─────────────────────────────────────────────────────────
    name_y = photo_cy - photo_r - 14
    c.setFont(FONT_BOLD, 13)
    c.setFillColor(WHITE)
    c.drawCentredString(photo_cx, name_y, data["name"])

    role_y = name_y - 15
    c.setFont(FONT_OBL, 8.5)
    c.setFillColor(ACCENT)
    c.drawCentredString(photo_cx, role_y, data["role"])

    # Thin rule under role
    c.setStrokeColor(SIDEBAR_RULE)
    c.setLineWidth(0.5)
    c.line(MARGIN_S, role_y - 8, SIDE_W - MARGIN_S, role_y - 8)

    # ── Contact ─────────────────────────────────────────────────────────────
    sy = role_y - 22
    sy = sidebar_section_header(c, L["contact"], sy)

    # the text column starts after the widest icon, so "web" doesn't run into its address
    icon_w = max([8] + [c.stringWidth(e["icon"], FONT_BOLD, 7.5) for e in data["contact"] if e["icon"] not in ICONS])
    tx = MARGIN_S + max(16, icon_w + 5)
    for entry in data["contact"]:
        icon, value, kind = entry["icon"], entry["text"], entry.get("kind")
        if icon in ICONS:
            ICONS[icon](c, MARGIN_S, sy - 0.5, ACCENT)
        else:
            c.setFont(FONT_BOLD, 7.5)
            c.setFillColor(ACCENT)
            c.drawString(MARGIN_S, sy, icon)
        c.setFont(FONT_REG, 7.5)
        c.setFillColor(LIGHT_TEXT)
        # Truncate if too long
        max_w = SIDE_W - MARGIN_S - (tx - MARGIN_S)
        while c.stringWidth(value, FONT_REG, 7.5) > max_w and len(value) > 4:
            value = value[:-2] + "…"
        c.drawString(tx, sy, value)
        #Make urls clickable
        url = entry["text"]  # the full text, even when the shown one was shortened
        match kind:
            case "mail": url = f"mailto:{url}"
            case "link": url = url if url.startswith("http") else f"https://{url}"
        if kind is not None:
            w = c.stringWidth(value, FONT_REG, 7.5)
            c.linkURL(url, (tx, sy - 2, tx + w, sy + 8), relative=0)
           
        sy -= 13

    sy -= 5

    # ── Languages ───────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, L["languages"], sy)
    for spoken in data["languages"]:
        name, level = spoken["name"], spoken.get("level", "")
        c.setFont(FONT_BOLD, 7.5)
        c.setFillColor(WHITE)
        c.drawString(MARGIN_S, sy, name)
        c.setFont(FONT_REG, 7.5)
        c.setFillColor(LIGHT_TEXT)
        c.drawRightString(SIDE_W - MARGIN_S, sy, level)
        sy -= 13
    sy -= 5

    # ── Tech stack ──────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, L["tech"], sy)
    for item in data["tech"]:
        sy = draw_wrapped_text(c, item, MARGIN_S, sy,
                               SIDE_W - 2*MARGIN_S, FONT_REG, 7.5, LIGHT_TEXT,
                               line_height=12)
        sy -= 2
    sy -= 5

    # ── Hobbies ─────────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, L["hobbies"], sy)
    for item in data["hobbies"]:
        c.setFont(FONT_REG, 7.5)
        c.setFillColor(LIGHT_TEXT)
        c.drawString(MARGIN_S, sy, "·  " + item)
        sy -= 13

    # ── RIGHT PANEL ─────────────────────────────────────────────────────────
    rx      = SIDE_W + MARGIN_R          # left edge of content
    rw      = W - rx - MARGIN_R         # usable width
    ry      = H - TOP_PAD               # starting y

    # Name banner on right
    # c.setFont(FONT_BOLD, 22)
    # c.setFillColor(SIDEBAR_BG)
    # c.drawString(rx, ry, data["name"])
    # ry -= 20
    # c.setFont(FONT_OBL, 10)
    # c.setFillColor(ACCENT)
    # c.drawString(rx, ry, data["role"])
    # ry -= 22

    # ── Professional Experience ─────────────────────────────────────────────
    ry = section_header_right(c, L["experience"], ry)

    for job in data["experience"]:
        # Title + period on same line
        c.setFont(FONT_BOLD, 9)
        c.setFillColor(BODY_TEXT)
        c.drawString(rx, ry, job["title"])
        c.setFont(FONT_REG, 8)
        c.setFillColor(colors.HexColor("#888888"))
        c.drawRightString(W - MARGIN_R, ry, job["period"])
        ry -= 12

        # Company
        c.setFont(FONT_OBL, 8)
        c.setFillColor(ACCENT)
        c.drawString(rx, ry, job["company"])
        ry -= 13

        # Bullets
        for bullet in job["bullets"]:
            bullet_x = rx + 10
            draw_bullet(c, rx + 2, ry, ACCENT)
            ry = draw_wrapped_text(c, bullet, bullet_x, ry,
                                   rw - 10, FONT_REG, 8, BODY_TEXT,
                                   line_height=12)
        ry -= 8

    # ── Education ──────────────────────────────────────────────────────────
    ry = section_header_right(c, L["education"], ry)

    for edu in data["education"]:
        c.setFont(FONT_BOLD, 9)
        c.setFillColor(BODY_TEXT)
        c.drawString(rx, ry, edu["degree"])
        c.setFont(FONT_REG, 8)
        c.setFillColor(colors.HexColor("#888888"))
        c.drawRightString(W - MARGIN_R, ry, edu["period"])
        ry -= 12

        c.setFont(FONT_OBL, 8)
        c.setFillColor(ACCENT)
        c.drawString(rx, ry, edu["school"])
        ry -= 12

        ry = draw_wrapped_text(c, edu.get("detail", ""), rx + 4, ry,
                               rw - 4, FONT_REG, 8,
                               colors.HexColor("#666666"), line_height=12)
        ry -= 8

    # ── Interests & Philosophy ──────────────────────────────────────────────
    ry = section_header_right(c, L["philosophy"], ry)
    ry = draw_wrapped_text(c, data["philosophy"], rx, ry,
                           rw, FONT_REG, 8.5, BODY_TEXT, line_height=13)

    c.save()


# ─────────────────────────────────────────────────────────────────────────────
# Command line
# ─────────────────────────────────────────────────────────────────────────────
def parse_langs(values, known):
    """["en", "fr"], ["en,fr"], ["en,", "fr"] -> ["en", "fr"]"""
    langs = []
    for v in values or known:
        for part in v.split(","):
            part = part.strip().lower()
            if part and part not in langs:
                langs.append(part)
    unknown = [l for l in langs if l not in known]
    if unknown:
        sys.exit(f"Unknown language(s): {', '.join(unknown)}. cv.json has: {', '.join(known)} "
                 f"(add a language to \"langs\" in cv.json, then its translations).")
    return langs


def main():
    ap = argparse.ArgumentParser(description="Build the CV PDF in one or more languages.")
    ap.add_argument("--lang", nargs="+", metavar="LANG",
                    help='languages to build: "en fr", "en,fr" or "en, fr" (default: all of cv.json)')
    ap.add_argument("--data", default=str(DATA_FILE), help="CV data file (default: scripts/cv/cv.json)")
    ap.add_argument("--out", default=OUT_DEFAULT,
                    help="output path, {lang} is replaced by the language (default: src/assets/cv_{lang}.pdf)")
    ap.add_argument("--photo", help="photo file, overrides the one in cv.json")
    args = ap.parse_args()

    data_path = Path(args.data).resolve()
    raw = load_data(data_path)
    known = raw["langs"]
    langs = parse_langs(args.lang, known)
    if len(langs) > 1 and "{lang}" not in args.out:
        sys.exit("--out needs {lang} in it when building several languages, or every PDF lands in the same file.")

    # photo: --photo, else cv.json's, relative to cv.json; missing file -> placeholder circle instead of a crash
    photo = Path(args.photo).expanduser() if args.photo else (data_path.parent / raw["photo"] if raw.get("photo") else None)
    if photo and not photo.is_file():
        print(f"! Photo not found: {photo} (drawing the placeholder instead)")
        photo = None

    for lang in langs:
        missing = []
        data = localize({k: v for k, v in raw.items() if k not in ("langs", "photo")}, lang, known, missing)
        data["photo"] = photo
        out = Path(args.out.replace("{lang}", lang)).expanduser().resolve()
        out.parent.mkdir(parents=True, exist_ok=True)
        build(out, data, lang)
        print(f"[{lang}] saved -> {out}")
        if missing:
            print(f"  ! {len(missing)} text(s) not translated to '{lang}', used '{known[0]}':")
            for where in missing[:10]:
                print(f"      {where}")
            if len(missing) > 10:
                print(f"      ... and {len(missing) - 10} more")


if __name__ == "__main__":
    main()
