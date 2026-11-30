from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
# from reportlab.lib.enums import TA_LEFT, TA_CENTER
# import textwrap
# import io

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

# ── Fonts ────────────────────────────────────────────────────────────────────
# Using built-in Helvetica family — always available
FONT_BOLD  = "Helvetica-Bold"
FONT_REG   = "Helvetica"
FONT_OBL   = "Helvetica-Oblique"

# ─────────────────────────────────────────────────────────────────────────────
# DATA  — replace every value here to personalise the CV
# ─────────────────────────────────────────────────────────────────────────────
DATA = {
    "name":       "Edgar Jacquemoud",
    "role":       "Software Developer",
    "photo":      r"E:\Projects\python\cv\20261128_102052_squared.jpg",   # set to a file path string e.g. "photo.jpg" to add one
    # "photo": None,
    # Sidebar columns
    "contact": [
        ("✉",  "edgar.jacquemoud99@gmail.com", "mail"),
        ("✆",  "+33 6 21 54 48 35", None),
        ("⌂",  "Bordeaux, France", None),
        ("web ", "edgar.jacquemoud.com" , "link"),
        ("in", "linkedin.com/in/edgargamedev", "link"),
        ("gh", "github.com/Nyuu-s", "link"),
    ],
    "languages": [
        ("French",  "Native"),
        ("English", ""),
        ("Spanish", ""),
    ],
    "tech": [
        "C · C++ · Rust",
        "Cobol · zOS · AS400 · GS21",
        "Python · Javascript · Typescript",
        "PostgreSQL · Angular · React",
        "Java · Springboot 4",
        "OpenGL · Unreal Engine"
    ],
    "hobbies": [
        "Reverse engineering",
        "Video games",
        "Basketball",
        "Astronomy",
       
    ],

    # Right panel
    "experience": [
         {
            "title":   "AWS Bluage Mainframe Modernization ",
            "company": "AUBAY",
            "period":  "June 2023 - Present",
            "bullets": [
                "Contractor mission for AWS Blueage Mainframe Modernization",
                "Modernization of zOS/AS400 Cobol code to Java.",
                "Using Springboot4 for the backend and Angular for frontend."
            ],
        },       
        {
            "title":   "Internship Research & Developement",
            "company": "LIRMM, Laboratory of Montpellier",
            "period":  "Febuary/August 2022",
            "bullets": [
                "Research around the development of an accessible website producing CMS.",
                "Creation of a software to facilitate the development of the future CMS by listing accessibility criteria",
                "Creation of an accessibility criteria database from WCAG website, ranked by difficulty to implement and most probable matching HTML tag."
            ],
        },
        {
            "title":   " Territorial Technical Assistant",
            "company": "City Hall — Lyon city",
            "period":  "August 2021",
            "bullets": [
                "Night Watchman at the City Hall"
            ],
        },
         {
            "title":   "Developement Internship",
            "company": "Solutik",
            "period":  "January/Febuary 2019",
            "bullets": [
                "Migration of an application from Angularjs to Vuejs"
            ],
        },       
        {
            "title":   "Web developement intership",
            "company": "Novius",
            "period":  "May/June 2018",
            "bullets": [
                "Formation to the Laravel PHP framework"
            ],
        },
    ],

    "education": [
        {
            "degree":  "Master degree IMAGINE - Imagery and video game",
            "school":  "Montpellier's University",
            "period":  "2020 – 2022",
            "detail":  "Specialisation: Signal processing & 3D Renderding",
        },
         {
            "degree":  "BSc Computer Science",
            "school":  "Université Rennes",
            "period":  "2019 – 2020",
            "detail":  "",
        },      
        {
            "degree":  "BSc Computer Science (HND equiv.)",
            "school":  "Université Rennes",
            "period":  "2017 – 2019",
            "detail":  "IT Services to Organizations",
        },
        {
            "degree":  "Baccalauréat Scientifique (A-Levels equiv.)",
            "school":  "Lycée Edouard Herriot, Lyon",
            "period":  "2016-2017",
            "detail":  "specialisation: IT",
        },
    ],

    "philosophy": (
        "I believe great softwares are lean by design with minimal memory footprint and fast interactions with the end user. I favour explicit code over clever abstractions as much as possible for the maintainers. I really enjoy learning new things in scientific fields, particularly"
        "astronomy, physics, and of course programming."
    ),
}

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
def build(output_path, data):
    c = canvas.Canvas(output_path, pagesize=A4)
    c.setTitle(data["name"] + " — CV")

    # ── Sidebar background ──────────────────────────────────────────────────
    c.setFillColor(SIDEBAR_BG)
    c.rect(0, 0, SIDE_W, H, fill=1, stroke=0)

    # ── Photo placeholder (circle) ──────────────────────────────────────────
    photo_r   = 42
    photo_cx  = SIDE_W / 2
    photo_cy  = H - 62

    if data["photo"]:
        img = ImageReader(data["photo"])
        iw, ih = img.getSize()
        box = photo_r * 2

        is_square = abs(iw - ih) / max(iw, ih) < 0.02   # 2% tolerance

        c.saveState()
        p = c.beginPath()

        if is_square:
            # Circle, image fills the box
            p.circle(photo_cx, photo_cy, photo_r)
            dw = dh = box
        else:
            # Rounded rectangle, image fitted inside the box with its own aspect ratio
            scale = box / max(iw, ih)
            dw, dh = iw * scale, ih * scale
            corner = min(dw, dh) * 0.12                 # corner radius, tune to taste
            p.roundRect(photo_cx - dw / 2, photo_cy - dh / 2, dw, dh, corner)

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
        c.drawCentredString(photo_cx, photo_cy - 3, "Photo")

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
    sy = sidebar_section_header(c, "Contact", sy)

    for icon, value, kind in data["contact"]:
        c.setFont(FONT_BOLD, 7.5)
        c.setFillColor(ACCENT)
        c.drawString(MARGIN_S, sy, icon)
        c.setFont(FONT_REG, 7.5)
        c.setFillColor(LIGHT_TEXT)
        # Truncate if too long
        max_w = SIDE_W - MARGIN_S - 16
        while c.stringWidth(value, FONT_REG, 7.5) > max_w and len(value) > 4:
            value = value[:-2] + "…"
        c.drawString(MARGIN_S + 16, sy, value)
        #Make urls clickable
        url = value
        match kind:
            case "mail": url = f"mailto:{value}"
            case "link": url =  value if value.startswith("http") else f"https://{value}"
        if kind != None:
            w = c.stringWidth(value, FONT_REG, 7.5)
            c.linkURL(url, (MARGIN_S + 16, sy - 2, MARGIN_S+16+w, sy+8), relative=0)
           
        sy -= 13

    sy -= 5

    # ── Languages ───────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, "Languages", sy)
    for lang, level in data["languages"]:
        c.setFont(FONT_BOLD, 7.5)
        c.setFillColor(WHITE)
        c.drawString(MARGIN_S, sy, lang)
        c.setFont(FONT_REG, 7.5)
        c.setFillColor(LIGHT_TEXT)
        c.drawRightString(SIDE_W - MARGIN_S, sy, level)
        sy -= 13
    sy -= 5

    # ── Tech stack ──────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, "Tech Stack", sy)
    for item in data["tech"]:
        sy = draw_wrapped_text(c, item, MARGIN_S, sy,
                               SIDE_W - 2*MARGIN_S, FONT_REG, 7.5, LIGHT_TEXT,
                               line_height=12)
        sy -= 2
    sy -= 5

    # ── Hobbies ─────────────────────────────────────────────────────────────
    sy = sidebar_section_header(c, "Hobbies & Interests", sy)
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
    ry = section_header_right(c, "Professional Experience", ry)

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
            c.setFont(FONT_BOLD, 8)
            c.setFillColor(ACCENT)
            c.drawString(rx + 2, ry, "▸")
            ry = draw_wrapped_text(c, bullet, bullet_x, ry,
                                   rw - 10, FONT_REG, 8, BODY_TEXT,
                                   line_height=12)
        ry -= 8

    # ── Education ──────────────────────────────────────────────────────────
    ry = section_header_right(c, "Education", ry)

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

        c.setFont(FONT_REG, 8)
        c.setFillColor(colors.HexColor("#666666"))
        ry = draw_wrapped_text(c, edu["detail"], rx + 4, ry,
                               rw - 4, FONT_REG, 8,
                               colors.HexColor("#666666"), line_height=12)
        ry -= 8

    # ── Interests & Philosophy ──────────────────────────────────────────────
    ry = section_header_right(c, "Interests & Philosophy", ry)
    ry = draw_wrapped_text(c, data["philosophy"], rx, ry,
                           rw, FONT_REG, 8.5, BODY_TEXT, line_height=13)

    c.save()
    print(f"Saved → {output_path}")


build("E:\Projects\python\cv\CV_Template.pdf", DATA)
