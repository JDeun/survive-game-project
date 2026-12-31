"""Contact sheet of every shipped PNG, including density copies and place states."""
from io import BytesIO
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont

root = Path('prototype/assets')
files = [Path(row['path']) for row in json.loads(Path('assets-source/rebuild-record.json').read_text())
         if row['path'].endswith('.png')]
sheet = Image.new('RGB', (1736, 5000), '#191b22')
pen = ImageDraw.Draw(sheet)
def font(size):
    face=ImageFont.truetype(str(root/'font/NotoSansKR-VF.ttf'), size)
    face.set_variation_by_axes([500])
    return face
heading, caption = font(21), font(13)
seen = set()
top = 32
pen.text((28, top), f"'Til When?     /     ART-B     +     {len(files)} PNG", '#f2d9ae', font=font(32))
top += 70

def section(title, folders, cols, width, height):
    global top
    paths = [p for folder in folders for p in files if p.parent.name == folder]
    pen.line((28, top, 1708, top), '#615851')
    pen.text((28, top+9), f'{title}     /     {len(paths)}', '#e0ba92', font=heading)
    top += 52
    for i, path in enumerate(paths):
        assert path not in seen
        seen.add(path)
        x = 28 + int((i%cols+.5)*1680/cols)
        y = top + (i//cols)*(height+35)
        tile = Image.open(path).convert('RGBA').resize((width, height), Image.Resampling.NEAREST)
        sheet.paste(tile, (x-width//2, y), tile)
        label = path.stem.removeprefix('marker-').removeprefix('glyph-')
        if path.parent.name.startswith('people-'):
            label += ' / '+path.parent.name[-3:]
        pen.text((x, y+height+4), label, '#ccc5bd', font=caption, anchor='mt')
    top += ((len(paths)+cols-1)//cols)*(height+35)+14

section('인물과 공용 표식', ['people'], 12, 128, 128)
section('초상 확대본', ['people-256', 'people-384'], 18, 80, 80)
section('물품', ['items'], 13, 104, 104)
section('이동 수단', ['vehicles'], 6, 256, 128)
section('글리프와 시설 표식', ['glyphs', 'markers'], 12, 64, 64)
section('장소와 결말', ['places', 'endings'], 6, 256, 144)
section('장소별 빛과 상태', ['places-variants'], 10, 160, 90)
assert seen == set(root.rglob('*.png')) and len(seen) == 245 and top <= sheet.height
out = Path('docs/evidence/art-gallery.png')
data = BytesIO()
sheet.crop((0, 0, sheet.width, top)).save(data, format='PNG')
if '--verify' in sys.argv:
    assert out.read_bytes() == data.getvalue()
else:
    out.write_bytes(data.getvalue())
print(out, len(seen), 'PNGs')
