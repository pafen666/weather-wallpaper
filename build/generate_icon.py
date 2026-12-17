"""生成天气壁纸应用图标（仅构建阶段需要，目标设备无需 Python）。"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
SIZE = 1024


def main() -> None:
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    for y in range(SIZE):
        t = y / (SIZE - 1)
        r = int(28 + (72 - 28) * t)
        g = int(86 + (156 - 86) * t)
        b = int(214 + (236 - 214) * t)
        draw.line([(0, y), (SIZE, y)], fill=(r, g, b, 255))

    import math

    cx, cy, radius = 430, 400, 150
    for i in range(12):
        rad = math.radians(i * 30)
        x1 = cx + math.cos(rad) * (radius + 35)
        y1 = cy + math.sin(rad) * (radius + 35)
        x2 = cx + math.cos(rad) * (radius + 95)
        y2 = cy + math.sin(rad) * (radius + 95)
        draw.line([(x1, y1), (x2, y2)], fill=(255, 214, 92, 255), width=34)
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=(255, 214, 92, 255))

    cloud = (248, 252, 255, 255)
    draw.ellipse([300, 500, 720, 800], fill=cloud)
    draw.ellipse([400, 420, 660, 700], fill=cloud)
    draw.ellipse([560, 470, 800, 730], fill=cloud)
    draw.rounded_rectangle([300, 620, 800, 800], radius=90, fill=cloud)

    drop = (170, 226, 255, 255)
    for x in (410, 530, 650):
        draw.rounded_rectangle([x, 820, x + 26, 920], radius=13, fill=drop)

    small = img.resize((256, 256), Image.LANCZOS)
    small.save(ROOT / "icon.png")
    small.save(
        ROOT / "icon.ico",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("generated:", ROOT / "icon.png", ROOT / "icon.ico")


if __name__ == "__main__":
    main()
