# Genera las imagenes de la Chrome Web Store. Contenido de ejemplo neutro (Wikipedia).
from PIL import Image, ImageDraw, ImageFont

M  = "/System/Library/Fonts/Menlo.ttc"
def f(sz, bold=False): return ImageFont.truetype(M, sz, index=1 if bold else 0)

PAPER=(252,252,250); INK=(22,23,26); SOFT=(107,111,118); RULE=(229,228,223)
MARK=(47,111,78); MARKS=(234,242,237); WHITE=(255,255,255)

def card(d, box, r=10, fill=WHITE, outline=RULE):
    d.rounded_rectangle(box, r, fill=fill, outline=outline, width=1)

def chip(d, x, y, text, fs=13):
    fo = f(fs); w = d.textlength(text, fo)
    d.rounded_rectangle((x, y, x+w+22, y+26), 13, fill=MARKS)
    d.text((x+11, y+5), text, font=fo, fill=MARK)
    return x+w+22

def lines(d, x, y, items, fo, fill, lh):
    for t in items:
        d.text((x, y), t, font=fo, fill=fill); y += lh
    return y

# ---------- popup (compartido por ambos screenshots) ----------
BODY = [
    "# Markdown",
    "",
    "Fuente: https://es.wikipedia.org/wiki/Markdown",
    "",
    "---",
    "",
    "Markdown es un lenguaje de marcado ligero creado por",
    "John Gruber en 2004 para escribir usando texto plano.",
    "",
    "| Sintaxis      | Resultado  |",
    "| ---           | ---        |",
    "| # Titulo      | Encabezado |",
    "| **negrita**   | negrita    |",
    "| - item        | lista      |",
    "| ![alt](f.png) | imagen     |",
]

def popup(d, x, y, w, h, body, chips=True, btns=True):
    card(d, (x, y, x+w, y+h), 12)
    d.text((x+14, y+15), "EXTRACT TO MD", font=f(12, True), fill=INK)
    sc = "ALCANCE"; d.text((x+w-200, y+15), sc, font=f(11), fill=SOFT)
    d.text((x+w-200+d.textlength(sc, f(11))+8, y+14), "Auto", font=f(12), fill=INK)
    d.text((x+w-16, y+15), "▾", font=f(10), fill=SOFT, anchor="ra")
    d.text((x+14, y+41), "es.wikipedia.org · 4.985 caracteres · 6 bloques desplegados",
           font=f(12), fill=SOFT)
    ty = y+70
    if chips:
        cx = x+14
        for t in ["11 títulos", "13 viñetas", "3 tablas", "2 imágenes"]:
            cx = chip(d, cx, ty, t) + 8
        ty += 42
    ta = (x+14, ty, x+w-14, y+h-56 if btns else y+h-14)
    card(d, ta, 6, fill=(255,255,255), outline=RULE)
    lines(d, ta[0]+14, ta[1]+16, body, f(13), INK, 20)
    d.rounded_rectangle((ta[2]-10, ta[1]+6, ta[2]-5, ta[1]+90), 3, fill=(200,200,196))
    if not btns: return
    by = y+h-40
    d.rounded_rectangle((x+14, by, x+14+74, by+28), 6, fill=INK)
    d.text((x+14+37, by+7), "Copiar", font=f(13), fill=WHITE, anchor="ma")
    bx = x+14+74+10
    for t in ["Guardar .md", "Guardar .zip"]:
        w2 = d.textlength(t, f(13)) + 26
        d.rounded_rectangle((bx, by, bx+w2, by+28), 6, fill=WHITE, outline=RULE)
        d.text((bx+w2/2, by+7), t, font=f(13), fill=INK, anchor="ma")
        bx += w2+10
    d.text((x+w-14, by+7), "markdown-wikipedia.md", font=f(12), fill=SOFT, anchor="ra")

# ---------- screenshot 1 ----------
im = Image.new("RGB", (1280, 800), PAPER); d = ImageDraw.Draw(im)
d.text((82, 152), "La página entera,", font=f(38, True), fill=INK)
d.text((82, 202), "en Markdown limpio", font=f(38, True), fill=MARK)
lines(d, 82, 300, ["Un clic y ya está: títulos, listas",
                   "anidadas, tablas reales y las imágenes.",
                   "Editable antes de copiarlo."], f(19), SOFT, 33)
d.text((82, 440), "Ctrl+Shift+M", font=f(19, True), fill=INK)
d.text((82, 472), "atajo + Enter = copiado", font=f(16), fill=SOFT)
popup(d, 620, 135, 580, 525, BODY)
im.save("/Users/xstaked/Desktop/projects/extract-to-md/store/screenshot-1-popup.png")

# ---------- screenshot 2 ----------
im = Image.new("RGB", (1280, 800), PAPER); d = ImageDraw.Draw(im)
d.text((82, 120), "¿Trajo las tablas?", font=f(38, True), fill=INK)
d.text((82, 172), "Lo ves al instante", font=f(38, True), fill=MARK)
lines(d, 82, 262, ["El recuento de estructura dice qué",
                   "entró en el Markdown. Si algo quedó",
                   "en cero, lo sabés antes de usarlo."], f(19), SOFT, 32)
cx = 82
for t in ["23 títulos", "23 viñetas", "3 tablas"]:
    cx = chip(d, cx, 405, t, 17) + 12
chip(d, 82, 453, "24 imágenes", 17)
d.text((82, 540), "Alcance", font=f(17), fill=INK)
d.text((190, 540), "Auto · Página completa · Selección", font=f(17), fill=SOFT)
d.text((82, 574), "Salida", font=f(17), fill=INK)
d.text((190, 574), "Copiar · .md · .zip con /images", font=f(17), fill=SOFT)
popup(d, 640, 145, 600, 210, BODY[:3], btns=False)
card(d, (640, 430, 1240, 725), 12)
d.text((664, 450), "markdown-wikipedia.zip", font=f(17, True), fill=INK)
lines(d, 664, 505, ["├── markdown-wikipedia.md", "└── images/"], f(15), SOFT, 28)
lines(d, 706, 561, ["├── img-001.png", "├── img-002.png", "└── img-003.png"],
      f(15), SOFT, 28)
d.text((664, 675), "rutas ya reescritas a relativas", font=f(15), fill=MARK)
im.save("/Users/xstaked/Desktop/projects/extract-to-md/store/screenshot-2-estructura.png")

# ---------- marquee ----------
im = Image.new("RGB", (1400, 560), PAPER); d = ImageDraw.Draw(im)
ic = Image.open("/Users/xstaked/Desktop/projects/extract-to-md/icons/icon128.png").convert("RGBA")
ic = ic.resize((150, 150), Image.LANCZOS); im.paste(ic, (110, 205), ic)
d.text((302, 210), "Extract to MD", font=f(46, True), fill=INK)
d.text((302, 290), "Cualquier página a Markdown:", font=f(22), fill=SOFT)
d.text((302, 326), "texto, tablas e imágenes.", font=f(22), fill=MARK)
card(d, (840, 80, 1320, 480), 14)
y = 100
for t, c in [("# Markdown", MARK), ("", INK),
             ("## Sintaxis básica", MARK), ("", INK),
             ("- **negrita** y _cursiva_", INK), ("", INK),
             ("| Elemento | Marca |", SOFT), ("| --- | --- |", SOFT),
             ("| Encabezado | # |", SOFT), ("| Cita | > |", SOFT)]:
    d.text((864, y), t, font=f(15, t is MARK), fill=c); y += 27
im.save("/Users/xstaked/Desktop/projects/extract-to-md/store/marquee-1400x560.png")
print("ok")
