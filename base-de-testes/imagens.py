from PIL import Image, ImageDraw, ImageFont
import os
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def grad(w, h, a, b):
    im = Image.new("RGB", (w, h)); px = im.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
        for x in range(w): px[x, y] = c
    return im
def hexa(s): return tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
def post(nome, w, h, a, b, titulo, sub, marca):
    im = grad(w, h, hexa(a), hexa(b)); d = ImageDraw.Draw(im)
    d.ellipse((w*0.55, -h*0.15, w*1.25, h*0.4), fill=tuple(min(255, c + 28) for c in hexa(a)))
    d.rounded_rectangle((70, h - 330, w - 70, h - 70), 40, fill=(255, 255, 255))
    f1 = ImageFont.truetype(F, 84); f2 = ImageFont.truetype(F, 40); f3 = ImageFont.truetype(F, 34)
    y = 150
    for linha in titulo.split("\n"):
        d.text((80, y), linha, font=f1, fill=(255, 255, 255)); y += 104
    d.text((110, h - 290), sub, font=f2, fill=hexa(b))
    d.text((110, h - 200), marca, font=f3, fill=(90, 90, 90))
    im.save(f"imagens/{nome}.jpg", quality=86)
def logo(nome, cor, letras):
    im = Image.new("RGB", (400, 400), hexa(cor)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(F, 170); l, t, r, b = d.textbbox((0, 0), letras, font=f)
    d.text(((400 - (r - l)) / 2 - l, (400 - (b - t)) / 2 - t), letras, font=f, fill=(255, 255, 255))
    im.save(f"imagens/{nome}.png")
logo("logo-docelar", "#C2410C", "DL"); logo("logo-forte", "#1D4ED8", "GF"); logo("logo-sorriso", "#0F766E", "CS")
post("bolo-1", 1080, 1350, "#F59E0B", "#C2410C", "Bolo de\naniversário\nda semana", "Chocolate e ginguba", "Pastelaria Doce Lar")
post("bolo-2", 1080, 1350, "#FB923C", "#9A3412", "Encomende\naté quinta", "Entregamos em Luanda", "Pastelaria Doce Lar")
post("bolo-3", 1080, 1350, "#FDBA74", "#C2410C", "Ligue\n923 456 789", "Aberto das 7h às 20h", "Pastelaria Doce Lar")
post("sabado", 1080, 1080, "#EA580C", "#7C2D12", "Sábado:\nleve 2,\npague 1", "Só nos pastéis de nata", "Pastelaria Doce Lar")
post("natal", 1080, 1350, "#B91C1C", "#7F1D1D", "Bolo-rei\njá por\nencomenda", "Natal na Doce Lar", "Pastelaria Doce Lar")
post("pao", 1080, 1080, "#D97706", "#92400E", "Pão quente\ntodos os\ndias às 6h", "Bom dia, Luanda", "Pastelaria Doce Lar")
post("treino", 1080, 1350, "#2563EB", "#1E3A8A", "Segunda\né dia de\npernas", "Plano da semana", "Ginásio Forte")
post("janeiro", 1080, 1350, "#3B82F6", "#1E40AF", "Janeiro\nsem\ninscrição", "Comece o ano em forma", "Ginásio Forte")
post("sorriso", 1080, 1080, "#14B8A6", "#115E59", "Limpeza\ndentária\ntodos os\n6 meses", "Marque a sua consulta", "Clínica Sorriso")
