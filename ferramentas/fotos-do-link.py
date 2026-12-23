"""Creates the picture shown when a product link is shared: assets/links/<photo>.jpg (1200 x 630).

Run it after adding a product or changing its photo: python3 ferramentas/fotos-do-link.py
Existing pictures are kept while newer than the product photo; --todas makes them all again. Needs Pillow.
"""
import json
import os
import sys
from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ASSETS = os.path.join(ROOT, 'assets')
WIDTH, HEIGHT, BAND = 1200, 630, 104


def on_white(path):
    photo = Image.open(path).convert('RGBA')
    sheet = Image.new('RGBA', photo.size, 'white')
    return Image.alpha_composite(sheet, photo).convert('RGB')


def only_product(photo):
    """Crops to the product, erasing lines and dots left on the white by the border of the original picture."""
    difference = ImageChops.difference(photo, Image.new('RGB', photo.size, 'white')).convert('L')
    marks = difference.point(lambda value: 255 if value > 14 else 0)
    solid = marks.resize((photo.width // 10, photo.height // 10), Image.BOX).point(lambda value: 255 if value > 110 else 0)
    solid = ImageChops.multiply(solid, solid.filter(ImageFilter.BoxBlur(1)).point(lambda value: 255 if value > 70 else 0))
    near = solid.filter(ImageFilter.MaxFilter(9)).resize(photo.size, Image.NEAREST)
    photo.paste('white', mask=ImageChops.subtract(marks, near).filter(ImageFilter.MaxFilter(5)))
    box = ImageChops.multiply(marks, near).getbbox()
    return photo.crop(box) if box else photo


def main():
    with open(os.path.join(ROOT, 'app.js'), encoding='utf8') as source:
        products = [json.loads(line.strip().rstrip(',')) for line in source if line.startswith('  {"id":"')]
    logo = Image.open(os.path.join(ASSETS, 'logo.webp')).convert('RGBA')
    logo = logo.crop(logo.getchannel('A').getbbox())
    logo.thumbnail((420, BAND - 22), Image.LANCZOS)
    os.makedirs(os.path.join(ASSETS, 'links'), exist_ok=True)
    made = 0
    for name in dict.fromkeys(product['image'] for product in products):
        origin, target = os.path.join(ASSETS, name + '.webp'), os.path.join(ASSETS, 'links', name + '.jpg')
        if '--todas' not in sys.argv and os.path.exists(target) and os.path.getmtime(target) >= os.path.getmtime(origin):
            continue
        photo = only_product(on_white(origin))
        scale = min((WIDTH - 120) / photo.width, (HEIGHT - BAND - 56) / photo.height)
        photo = photo.resize((round(photo.width * scale), round(photo.height * scale)), Image.LANCZOS)
        card = Image.new('RGB', (WIDTH, HEIGHT), 'white')
        card.paste(photo, ((WIDTH - photo.width) // 2, (HEIGHT - BAND - photo.height) // 2))
        card.paste('#f5cb19', (0, HEIGHT - BAND, WIDTH, HEIGHT))
        card.paste(logo, ((WIDTH - logo.width) // 2, HEIGHT - BAND + (BAND - logo.height) // 2), logo)
        card.save(target, quality=82, optimize=True, progressive=True)
        made += 1
    print(f'{made} fotos criadas em assets/links')


main()
