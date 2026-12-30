"""Build ART-B integer portrait outputs and scene overlays from checked-in originals."""
from pathlib import Path
from random import Random
import numpy as np
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / 'prototype/assets'
# Crack origin on masonry, and paper/debris resting point in each composition.
anchors = {
    'C': ((30, 5), (160, 133)), 'G': ((192, 14), (117, 136)),
    'H1': ((131, 6), (81, 126)), 'H2': ((171, 1), (138, 134)),
    'H3': ((107, 15), (149, 126)), 'H4': ((220, 56), (121, 126)),
    'HP': ((169, 4), (163, 87)), 'R': ((52, 54), (153, 131)),
    'W': ((72, 36), (113, 127)), 'Z1': ((48, 44), (165, 128)),
    'Z2': ((76, 9), (185, 119)), 'Z3': ((175, 14), (131, 128)),
    'Z4': ((53, 45), (111, 127)),
}


def variant(base, place, kind):
    (cx, cy), (x, y) = anchors[place]
    rng = Random(place + kind)
    rgb = np.asarray(base, dtype=float)
    light = rgb.mean(axis=2, keepdims=True)
    if kind == 'power-out':
        # Suppress the warm light pools, leave a thin band of cold ambient light.
        rgb = (.45 * rgb + .55 * light) * [.33, .41, .54] + [3, 5, 8]
    elif kind == 'wet':
        rgb = (.38 * rgb + .62 * light) * [.72, .86, .98] + [2, 5, 8]
    elif kind == 'damaged':
        rgb = (.55 * rgb + .45 * light) * [.88, .8, .73]
    elif kind == 'traces':
        rgb *= [.95, .96, .92]
    else:
        # Work on highlights so the seasonal light preserves the shadow palette.
        tint = {'spring': [9, 22, 3], 'summer': [25, 13, -10], 'winter': [-7, 14, 38]}[kind]
        rgb += np.clip((light - 25) / 115, 0, 1) * tint
    image = Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))
    pen = ImageDraw.Draw(image)
    if kind == 'damaged':
        for direction in (-1, 1):
            a, b = cx, cy
            for step in range(10):
                end = a + rng.randint(-4, 7) * direction, b + rng.randint(2, 6)
                pen.line((a + 1, b, end[0] + 1, end[1]), '#927968')
                pen.line((a, b, *end), '#201b1d')
                if step in (3, 7):
                    pen.line((a, b, a - 7 * direction, b + 4), '#292124')
                a, b = end
        for _ in range(39):
            a, b = x + rng.randint(-41, 42), y + rng.randint(-5, 6)
            w = rng.randint(1, 6)
            pen.polygon([(a, b), (a + w, b), (a + w - 1, b - w // 2)], rng.choice(['#393032', '#836d5c', '#ab9482']))
            pen.line((a - 1, b + 1, a + w, b + 1), '#241f20')
    elif kind == 'wet':
        # Broken, horizontal reflections only, including on indoor surfaces.
        for _ in range(55):
            a, b = x + rng.randint(-55, 55), y + rng.randint(-6, 7)
            pen.line((a, b, a + rng.randint(1, 9), b), rng.choice(['#596679', '#788495', '#333f4d']))
    elif kind == 'traces':
        for offset in (11, -6, 1):
            a, b = x + offset, y + rng.randint(-5, 4)
            pen.polygon([(a-8, b+1), (a+2, b-3), (a+8, b+2), (a-2, b+5)], '#302727')
            pen.polygon([(a-7, b), (a+2, b-4), (a+8, b+1), (a-2, b+4)], '#b49d80')
            for row in range(2):
                pen.line((a-3+row*2, b+row, a+1+row*2, b+row-2), '#705d51')
    return image.quantize(64, dither=Image.Dither.NONE)


if __name__ == '__main__':
    for size in (256, 384):
        folder = ASSETS / f'people-{size}'
        folder.mkdir(exist_ok=True)
        for name in ['P'] + [f'N{i:02}' for i in range(1, 9)]:
            base = Image.open(ASSETS / 'people' / f'{name}.png')
            assert base.size == (128, 128)
            scaled = base.resize((size, size), Image.Resampling.NEAREST)
            scaled.save(folder / f'{name}.png')
    for place in anchors:
        base = Image.open(ASSETS / 'places' / f'{place}.png').convert('RGB')
        assert base.size == (256, 144)
        for kind in ('damaged', 'power-out', 'wet', 'traces', 'spring', 'summer', 'winter'):
            variant(base, place, kind).save(ASSETS / 'places-variants' / f'{place}-{kind}.png')
