#!/usr/bin/env python3
"""Generate PWA/native/store assets and responsive hero images.

Source hero photo: user-preferred brighter chopped-firewood image (see docs/asset-sources.md).
Run from project root: npm run assets
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
RESOURCES = ROOT / "resources"
STORE = ROOT / "store-assets"
for folder in [PUBLIC / "icons", PUBLIC / "assets", RESOURCES, STORE]:
    folder.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def font(size: int, bold: bool = True):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


def rounded(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def draw_icon(size: int) -> Image.Image:
    scale = size / 1024
    img = Image.new("RGB", (size, size), "#fff7ed")
    draw = ImageDraw.Draw(img, "RGBA")
    # Warm gradient-like bands.
    for y in range(size):
        ratio = y / max(size - 1, 1)
        r = int(249 - 95 * ratio)
        g = int(115 - 55 * ratio)
        b = int(22 + 8 * ratio)
        draw.line([(0, y), (size, y)], fill=(r, g, b))
    # Sun/cream disc behind flame.
    draw.ellipse([235*scale, 150*scale, 789*scale, 704*scale], fill=(255, 247, 237, 235))
    # Flame layers.
    draw.polygon([
        (512*scale, 205*scale), (610*scale, 390*scale), (690*scale, 500*scale),
        (650*scale, 665*scale), (512*scale, 725*scale), (375*scale, 665*scale),
        (335*scale, 500*scale), (430*scale, 390*scale), (455*scale, 505*scale),
        (512*scale, 420*scale),
    ], fill="#ea580c")
    draw.polygon([
        (512*scale, 430*scale), (590*scale, 555*scale), (560*scale, 675*scale),
        (512*scale, 700*scale), (462*scale, 675*scale), (435*scale, 555*scale),
    ], fill="#facc15")
    # Logs.
    for x1, y1, x2, y2, angle_fill in [
        (285, 690, 735, 770, "#7c2d12"),
        (330, 760, 700, 835, "#9a3412"),
    ]:
        rounded(draw, [x1*scale, y1*scale, x2*scale, y2*scale], int(42*scale), angle_fill)
        draw.ellipse([(x1+8)*scale, (y1+8)*scale, (x1+72)*scale, (y2-8)*scale], fill="#fed7aa")
        draw.ellipse([(x1+28)*scale, (y1+24)*scale, (x1+54)*scale, (y2-24)*scale], outline="#9a3412", width=max(2, int(5*scale)))
    return img


def save_icon_assets():
    icon = draw_icon(1024)
    icon.save(RESOURCES / "icon.png")
    icon.save(STORE / "app-icon-1024.png")
    for size in [512, 192, 180]:
        icon.resize((size, size), Image.LANCZOS).save(PUBLIC / "icons" / f"icon-{size}.png", optimize=True)
    # Android adaptive icon layers (Capacitor/Android Studio can use these as source).
    foreground = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    foreground.alpha_composite(icon.convert("RGBA").resize((820, 820), Image.LANCZOS), (102, 102))
    foreground.save(RESOURCES / "icon-foreground.png")
    Image.new("RGB", (1024, 1024), "#fff7ed").save(RESOURCES / "icon-background.png")


def save_splash():
    width, height = 2732, 2732
    img = Image.new("RGB", (width, height), "#fff7ed")
    draw = ImageDraw.Draw(img)
    icon = draw_icon(760)
    img.paste(icon, ((width - 760)//2, 760))
    title = "Laxman Firewood"
    subtitle = "Dry firewood • Hyderabad"
    for text, y, fnt, fill in [
        (title, 1640, font(118), "#431407"),
        (subtitle, 1805, font(62, False), "#7c2d12"),
    ]:
        box = draw.textbbox((0, 0), text, font=fnt)
        draw.text(((width - (box[2]-box[0]))//2, y), text, font=fnt, fill=fill)
    img.save(RESOURCES / "splash.png", optimize=True)
    img.resize((1024, 1024), Image.LANCZOS).save(STORE / "splash-preview.png", optimize=True)


def brighten_hero(img: Image.Image) -> Image.Image:
    img = img.convert("RGB")
    img = ImageEnhance.Brightness(img).enhance(1.04)
    img = ImageEnhance.Color(img).enhance(1.05)
    img = ImageEnhance.Contrast(img).enhance(0.96)
    return img


def save_hero_assets():
    source = RESOURCES / "firewood-hero-source.webp"
    if not source.exists():
        raise FileNotFoundError(f"Missing {source}")
    hero = brighten_hero(Image.open(source))
    for width in [1600, 1125, 900, 640]:
        height = round(hero.height * width / hero.width)
        resized = hero.resize((width, height), Image.LANCZOS)
        resized.save(PUBLIC / "assets" / f"firewood-hero-{width}.webp", "WEBP", quality=70, method=6)
    hero.resize((1600, round(hero.height * 1600 / hero.width)), Image.LANCZOS).save(PUBLIC / "assets" / "firewood-hero-1600.jpg", "JPEG", quality=78, optimize=True, progressive=True)

    # Google Play feature graphic 1024x500.
    feature = hero.resize((1024, round(hero.height * 1024 / hero.width)), Image.LANCZOS)
    top = max(0, (feature.height - 500)//2)
    feature = feature.crop((0, top, 1024, top + 500)).convert("RGBA")
    overlay = Image.new("RGBA", feature.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for x in range(1024):
        alpha = int(205 * max(0, 1 - x / 850))
        od.line([(x, 0), (x, 500)], fill=(67, 20, 7, alpha))
    feature.alpha_composite(overlay)
    draw = ImageDraw.Draw(feature)
    draw.text((56, 128), "Laxman Firewood", font=font(72), fill="white")
    draw.text((58, 225), "Dry firewood delivered", font=font(42, False), fill="#ffedd5")
    draw.text((58, 282), "across Hyderabad", font=font(42, False), fill="#ffedd5")
    feature.convert("RGB").save(STORE / "google-play-feature-graphic-1024x500.png", optimize=True)




def cover_resize(img: Image.Image, width: int, height: int) -> Image.Image:
    scale = max(width / img.width, height / img.height)
    resized = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    left = (resized.width - width) // 2
    top = (resized.height - height) // 2
    return resized.crop((left, top, left + width, top + height))


def install_native_assets():
    """Copy generated icon/splash into Capacitor projects when present."""
    icon = Image.open(RESOURCES / "icon.png").convert("RGB")
    foreground = Image.open(RESOURCES / "icon-foreground.png").convert("RGBA")
    splash = Image.open(RESOURCES / "splash.png").convert("RGB")

    android_res = ROOT / "android/app/src/main/res"
    if android_res.exists():
        for path in android_res.glob("mipmap-*/ic_launcher*.png"):
            with Image.open(path) as existing:
                size = existing.size
            source = foreground if "foreground" in path.name else icon
            source.resize(size, Image.LANCZOS).save(path, optimize=True)
        for path in android_res.glob("drawable*/splash.png"):
            with Image.open(path) as existing:
                size = existing.size
            cover_resize(splash, size[0], size[1]).save(path, optimize=True)

    ios_assets = ROOT / "ios/App/App/Assets.xcassets"
    if ios_assets.exists():
        app_icon = ios_assets / "AppIcon.appiconset/AppIcon-512@2x.png"
        if app_icon.exists():
            icon.resize((1024, 1024), Image.LANCZOS).save(app_icon, optimize=True)
        for path in (ios_assets / "Splash.imageset").glob("*.png"):
            splash.resize((2732, 2732), Image.LANCZOS).save(path, optimize=True)


if __name__ == "__main__":
    save_icon_assets()
    save_splash()
    save_hero_assets()
    install_native_assets()
    print("Assets generated in public/icons, public/assets, resources, and store-assets.")
