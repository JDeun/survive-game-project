"""Deterministic ART-B raster outputs and foley. Python 3.13, Pillow 12.3, NumPy 2.4.
Run from the repository root: python3 -B assets-source/rebuild.py [--verify].
"""
from array import array
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from random import Random
import subprocess
import sys
from tempfile import TemporaryDirectory
import wave
from PIL import Image, ImageDraw, ImageEnhance
import numpy as np
import artwork

ROOT = Path('prototype/assets')
SEED = 'til-art-b-v1'
VERIFY = '--verify' in sys.argv
rows = []
# Keep missing outputs in the rebuild, even if an entire directory was lost.
record = Path('assets-source/rebuild-record.json')
inventory = [row['path'] for row in json.loads(record.read_text())]
for file in inventory:
    path=Path(file)
    assert path.parent.parent==ROOT and '..' not in path.parts
    assert path.suffix=='.png' or path.match('audio/aud.action.*.wav')
def rng(path):
    return Random(SEED + '/' + str(path))

def write(path, data, recipe, inputs=(), seed=None):
    path = Path(path)
    if VERIFY:
        assert path.read_bytes() == data, path
    else:
        path.parent.mkdir(exist_ok=True,parents=True)
        path.write_bytes(data)
    rows.append(dict(path=str(path), sha256=sha256(data).hexdigest(), method=recipe,
                     seed=seed, inputs=list(map(str,inputs))))

def png(path, image, recipe, inputs=(), seed=None, size=None, colors=None):
    if size:
        assert recipe=='nearest-neighbor' and image.size==(128,128)
        image = image.resize(size, Image.Resampling.NEAREST)
    if colors: image = image.quantize(colors, dither=Image.Dither.NONE)
    data = BytesIO()
    image.save(data, format='PNG', compress_level=9)
    write(path, data.getvalue(), recipe, inputs, seed)

ink = '#24242b'
shadow = '#353038'
warm = '#b39b7b'
line = '#dfc69d'
blue = '#7d9195'
red = '#945949'
green = '#626c54'
steel = '#747b7a'
# Native 128-pixel busts. The profiles choose cut, brow, coat and collar.
profiles = {
    'P':   ('wave',  0, '#64483f', 'rib'),
    'N01': ('crop',  2, '#405068', 'zip'),
    'N02': ('bob',  -2, '#554951', 'scarf'),
    'N03': ('part',  1, '#755443', 'lapel'),
    'N04': ('bun',  -1, '#713d50', 'lapel'),
    'N05': ('grey',  3, '#715449', 'zip'),
    'N06': ('long', -3, '#99816b', 'hood'),
    'N07': ('curl', -1, '#416963', 'rib'),
    'N08': ('cap',   1, '#383c46', 'zip'),
}

def tone(color, delta):
    return '#%02x%02x%02x' % tuple(max(0,min(255,int(color[i:i+2],16)+delta)) for i in (1,3,5))

def portrait(path):
    name=path.stem
    anonymous=name.startswith('anon')
    cut,jaw,coat,collar=profiles.get(name,('crop',0,'#4b494c','rib'))
    image=Image.new('RGB',(128,128),'#443c3f')
    d=ImageDraw.Draw(image)
    def p(color,*coords,edge=None):d.polygon(coords,fill=color,outline=edge)
    def l(color,*coords,w=1):d.line(coords,fill=color,width=w)
    def oval(color,*coords,edge=None):d.ellipse(coords,fill=color,outline=edge)
    dark='#211e26'
    p('#51464a',0,0,95,0,68,46,0,97)
    p('#5c4e50',0,0,59,0,0,56)
    for i in range(15):
        x,y=(7+31*i)%124,(12+17*i)%103
        l('#504448',x,y,x+3,y)
    if anonymous:
        n=int(name[-1])
        p(dark,4,127,9,111,18,103,47,90,48,68,79,68,81,90,110,104,119,112,125,127)
        if n==3:
            p('#726662',23,104,27,54,35,33,50,19,70,16,91,27,100,49,104,97,91,109,65,115,edge=dark)
            p('#423c41',30,95,35,55,49,32,66,24,85,34,96,61,98,96,68,114)
        if n==2:
            d.rounded_rectangle((31,22,96,90),radius=25,fill=dark)
            p(dark,32,53,29,79,22,88,46,91,86,91,105,85,96,65,92,46)
        oval(dark,37,24,90,90)
        if n==1:p(dark,33,53,33,38,39,26,44,28,57,17,55,22,73,18,88,28,94,44,89,63)
        l('#746463',7,125,11,112,20,105,37,98,46,96)
        return image

    # Six skin bands, from the outline inside the jaw to the lit cheek.
    deep,low,shade,skin,light,hi=('#713b30','#805047','#a46b56','#c48b6e','#dda681','#f1c69b')
    hair,hairMid,glint=('#30282b','#403438','#594648') if cut!='grey' else ('#565157','#7d7471','#b4a49a')
    if cut in ('long','bob','bun'):
        oval(hair,28,10,101,87,edge=dark)
        if cut=='bun':oval(hair,83,33,108,63,edge=dark)
        else:
            end=117 if cut=='long' else 88
            p(hair,29,42,98,45,102,end-8,106,end,78,end+2,25,end-2,29,72,edge=dark)
            for i in range(3):l(hairMid,92+i*2,55,93+i*2,end-12,98+i*2,end-4)
    # Neck and far side of the collar sit behind the jaw.
    p(low,48,65,84,56,85,81,91,89,76,103,54,102,44,89,edge=dark)
    p(shade,50,79,77,77,66,92,69,98,54,94)
    p(deep,48,69,82,61,80,71,61,90,50,89)
    side=82+jaw
    p(low,34,36,46,22,73,19,88,38,side,66,side-5,74,61+jaw,85,49,85,40-jaw,77,
      35-jaw,65,33,53,edge=dark)
    p(skin,35,38,51,27,74,30,78,44,72,59,73,67,64+jaw,78,56,83,47,82,39-jaw,73,35-jaw,62)
    p(shade,66,34,82,38,81,64,73,73,59,82,65,72,65,66,71,57,68,51,61,46)
    p(light,36,39,48,29,64,31,60,40,54,44,47,43,37,43)
    p(light,36,54,45,55,48,62,43,66,39,65)
    p(light,55,56,69,53,66,61,58,65,54,61)
    p(hi,57,56,66,55,61,58,56,58)
    l(hi,39,39,43,37,49,37)
    # Temple and ear.
    oval(low,78,45,92,65,edge=dark)
    p(skin,80,52,84,47,89,48,90,53,86,61,81,63,79,60,85,56,86,52,83,52)
    l(deep,82,56,83,53,86,52,86,55,83,58)
    l(light,86,48,89,49,89,51)
    # Recessed eyes. Individual brows and sharply cut lid shadows.
    for x,y,w in [(36,48,10),(55,47,15)]:
        p(shade,x-1,y-3,x+w-2,y-5,x+w+2,y,x+w-1,y+5,x+1,y+5)
        p(hi,x,y+1,x+4,y-1,x+w-2,y,x+w-4,y+3,x+2,y+3)
        l(deep,x,y+1,x+3,y-1,x+w-4,y-1,x+w,y+1,w=2)
        d.rectangle((x+3,y,x+6,y+3),fill=dark)
        d.point((x+4,y),fill=hi)
        l(low,x+2,y+4,x+w-3,y+4)
        slope=2 if cut in ('crop','cap','grey') else 0
        l(hair,x-1,y-5,x+4,y-7,x+w-2,y-6+slope,x+w,y-5+slope,w=2)
    p(shade,50,46,52,52,50,60,54,63,50,65,45,62)
    l(hi,49,53,48,58,46,61,50,61)
    l(low,46,63,49,64,53,63,55,63)
    l(low,44,69,50,68,54,69,61,68)
    l(deep,44,70,51,70,56,70,60,69)
    l(light,48,72,55,72)
    l(shade,49,74,55,74)
    p(light,47,77,56,76,59,78,54,81,49,81)
    l(deep,39-jaw,74,44,81,49,84,59,84,70,77,w=2)
    if cut in ('grey','part'):
        l(low,60,64,63,67,64,71)
        l(shade,40,55,44,56)
    if cut=='part':
        for x,w in [(31,17),(53,21)]:
            d.rounded_rectangle((x,44,x+w,55),radius=3,outline=dark,width=2)
            l('#beaf9f',x+2,46,x+6,46)
        l(dark,48,47,53,47,74,46,84,46,w=2)
    # Ink silhouette with overlapping locks, then broken one-pixel highlights.
    p(hair,31,51,27,38,29,24,35,17,42,15,53,9,70,8,78,12,86,13,94,21,99,37,
      94,51,89,46,84,46,80,56,76,54,74,40,65,36,57,27,49,33,46,39,45,33,37,39,edge=dark)
    if cut in ('curl','grey'):
        for x,y,r in [(34,28,8),(45,20,10),(59,16,10),(73,17,9),(85,23,10),(92,33,7),(71,28,9),(51,25,7)]:
            oval(hair,x-r,y-r,x+r,y+r,edge=dark)
            d.arc((x-r+3,y-r+3,x+r-2,y+r),183,288,fill=glint,width=2)
    else:
        for x,y,dx in [(31,35,5),(35,30,9),(40,24,13),(47,22,14),(58,17,13),(68,16,11),(79,19,10),(86,23,9)]:
            l(hairMid,x,y+4,x+2,y,x+dx-3,y-4,x+dx,y-3,w=3)
            l(glint,x+2,y-1,x+5,y-3,x+dx-3,y-4)
        if cut in ('wave','bob','long'):
            for x,y in [(38,36),(51,31),(63,29),(72,33),(82,36),(88,39)]:
                p(hair,x-6,y-8,x+1,y-4,x+5,y+5,x+3,y+9,x,y+1,x-6,y-3)
                l(hairMid,x-6,y-7,x,y-3,x+3,y+2,w=2)
                l(dark,x-5,y-1,x,y+3,x+2,y+8)
        if cut=='crop':l(dark,33,36,42,28,58,24,75,31,w=3)
    if cut=='cap':
        p(dark,28,32,33,19,48,9,65,6,83,12,94,25,97,38,72,32,50,30,edge=dark)
        p('#3b3941',28,29,55,24,82,28,65,34,24,37,12,35,edge=dark)
        l('#63575a',35,22,47,13,65,9,54,15,49,24)
    # Shoulder, collar, cuffs and knitted seams.
    mid=tone(coat,-20); lit=tone(coat,19)
    p(mid,3,127,10,110,20,101,42,91,47,85,56,93,68,96,82,89,87,81,95,91,114,100,122,109,127,127,edge=dark)
    p(coat,6,127,13,110,24,101,43,94,60,101,77,98,96,92,111,102,103,109,96,127)
    p(lit,12,112,20,103,40,95,44,96,26,103)
    p(mid,21,127,28,110,27,122,39,111,32,127)
    l(dark,102,127,104,116,112,104)
    l(lit,77,111,85,105,93,104)
    if collar in ('zip','hood','scarf'):
        p(mid,31,96,38,80,48,85,57,91,72,90,89,76,98,91,84,104,57,110,edge=dark)
        l(lit,36,95,52,101,62,102,82,96,91,87,w=2)
        if collar=='hood':l(lit,40,98,44,120,43,125,45,126,w=2)
        if collar=='zip':
            l(dark,60,95,61,127,w=3)
            l('#beaf9f',61,100,62,106,w=2)
            l(mid,31,117,55,121,95,117,w=2)
    elif collar=='lapel':
        p(dark,43,89,57,99,71,98,85,86,64,126)
        p(lit,45,85,35,94,43,97,39,103,63,125,edge=dark)
        p(lit,87,83,97,91,90,96,94,101,65,125,edge=dark)
    else:
        l(dark,44,88,51,95,62,99,73,97,85,89,88,84,w=6)
        for x,y in [(45,87),(48,90),(51,93),(55,95),(59,96),(63,97),(67,96),(71,95),(75,93),(79,91),(83,88),(86,85)]:
            l(coat,x,y,x+1,y+4)
        for x in range(39,96,4):l(mid,x,118+x%7,x-1,127)
    if cut in ('bob','bun','curl'):
        image=image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    assert len(image.getcolors())<=32
    # V07 RGB selection on the face crop in this native 128px composition.
    pixels=[(r,g,b) for r,g,b in image.crop((26,20,102,98)).get_flattened_data()
            if r>110 and r-g>15 and g-b>5 and 35<=r-b<=140 and g<230]
    assert {skin,shade,deep,hi,light,low} <= {'#%02x%02x%02x'%pixel for pixel in pixels},path
    def luminance(pixel):
        def linear(v):
            n=v/255
            return n/12.92 if n<=0.04045 else ((n+0.055)/1.055)**2.4
        return sum(k*linear(v) for k,v in zip((0.2126,0.7152,0.0722),pixel))
    luminances=sorted(map(luminance,pixels))
    contrast=(luminances[int(len(pixels)*.99)]+.05)/(luminances[int(len(pixels)*.01)]+.05)
    assert contrast>=5,path
    print(name,'skin p1-p99',round(contrast,2))
    return image

item_colors = {'water':blue,'food':warm,'aid':red,'cell':'#afa060','blanket':steel,'dressing':'#cbc4ae',
    'scissors':steel,'coat':'#625345','radio':steel,'light':'#3e4544','flask':green,'gloves':red,
    'mat':green,'daypack':steel,'canned-food':steel,'foldable-water-container':blue,'duffle-bag':'#4a5769',
    'paper-record':warm,'produce':green,'cooked-food':warm,'pouch':'#a49458','snack':red,
    'hiking-backpack':red,'winter-parka':green,'refrigerated-food':blue}

def icon(name, kind):
    item=kind=='items'
    scale=1 if kind=='glyphs' else 2
    side=32*scale
    image=Image.new('RGBA',(side,side))
    d=ImageDraw.Draw(image)
    c=item_colors.get(name,warm) if item else line
    # Same design coordinates for related glyphs and objects, but rasterize
    # each path on its output grid, with a one-pixel contour and bevel.
    def at(coords):return tuple(n*scale for n in coords)
    def poly(points, color=c): d.polygon([at(p) for p in points],fill=color,outline=ink,width=scale)
    def rect(coords,color=c): d.rectangle(at(coords),fill=color,outline=ink,width=scale)
    def stroke(points,color=ink,w=2): d.line(at(points),fill=color,width=max(1,w*scale-(scale-1)))
    def ellipse(coords,color=c): d.ellipse(at(coords),fill=color,outline=ink,width=scale)
    if name in ('water','drink','thirst','flask','foldable-water-container'):
        poly([(12,6),(19,6),(19,9),(23,13),(23,27),(9,27),(9,13),(12,9)])
        rect((12,4,19,8),blue);stroke((11,16,21,16),line);stroke((12,18,12,24),line,1)
        if name=='thirst':stroke((7,28,25,28),blue,2)
        if name=='flask':ellipse((19,4,23,9),green)
        if name=='foldable-water-container':stroke((9,21,23,21))
    elif name in ('aid','health','injury'):
        rect((5,10,27,25));rect((12,6,20,10),steel if item else line)
        stroke((16,12,16,22),'#eee0c5',3);stroke((11,17,21,17),'#eee0c5',3)
        if name=='injury':stroke((7,23,25,12),red,2)
    elif name in ('cell','canned-food'):
        rect((10,9,22,25));ellipse((10,20,22,27));ellipse((10,6,22,12))
        if name=='cell':rect((14,4,18,7),line);stroke((12,19,20,19),ink)
        else:stroke((11,16,20,16),red,3)
    elif name in ('coat','winter-parka','wearing'):
        poly([(10,6),(13,5),(16,8),(19,5),(22,6),(28,16),(24,20),(21,16),(23,27),(9,27),(11,16),(8,20),(4,16)])
        stroke((16,9,16,27));stroke((12,20,14,20),line,1);stroke((18,20,20,20),line,1)
        if name=='winter-parka':stroke((12,6,16,9,20,6),line,2)
    elif name in ('daypack','hiking-backpack','duffle-bag','pouch','bag'):
        wide=name in ('duffle-bag','pouch')
        rect((6 if wide else 9,12 if wide else 8,26 if wide else 23,26))
        poly([(13,8),(13,5),(19,5),(19,8)],shadow)
        rect((10 if wide else 11,17,22 if wide else 21,23))
        stroke((12,18,20,18),line,1)
        if name=='hiking-backpack':stroke((11,10,11,26),line,2);stroke((22,10,22,26),line,2)
    elif name in ('mat','blanket','sleep'):
        poly([(4,16),(21,10),(28,14),(27,21),(9,26),(4,23)])
        if name=='sleep':ellipse((8,10,16,15),line)
        if name=='mat':ellipse((4,16,12,25));ellipse((6,18,10,23),ink)
        else:stroke((6,20,11,22,26,17),line,2)
    elif name in ('paper-record','dressing','save'):
        poly([(6,8),(22,5),(26,23),(10,27)])
        for y in (12,16,20):stroke((10,y,20,y-2),shadow,1)
        if name=='paper-record':stroke((17,25,26,11),line,2)
        if name=='dressing':stroke((13,19,21,16),red,3)
    elif name in ('cooked-food','eat','hunger'):
        ellipse((5,13,27,27),steel if item else line);ellipse((6,11,26,20),c)
        if name=='hunger':stroke((9,7,9,14),line,2);stroke((23,6,23,14),line,2)
        else:stroke((9,13,11,9,10,5),line,1);stroke((17,13,20,9,19,5),line,1)
    elif name=='produce':
        ellipse((4,9,21,25),green);stroke((9,12,17,21),line)
        poly([(16,11),(24,12),(25,16),(17,26),(15,25)],red)
        stroke((23,13,27,7),green)
    elif name in ('snack','food','refrigerated-food'):
        poly([(6,11),(23,7),(27,22),(10,27)])
        stroke((9,13,22,10),line,1);stroke((12,23,24,20),shadow)
        if name=='refrigerated-food':rect((18,8,24,25),blue);poly([(18,8),(20,4),(23,4),(24,8)],line)
        if name=='snack':poly([(18,8),(25,6),(25,11),(19,13)],warm)
    elif name in ('light','search'):
        if name=='search':
            ellipse((5,5,21,21),line);ellipse((8,8,18,18),ink);stroke((19,19,27,27),line,3)
        else:
            poly([(6,17),(18,13),(22,8),(26,10),(27,17),(21,20),(8,23)])
            stroke((22,10,25,17),line)
    elif name=='radio':
        rect((6,13,27,25));stroke((10,14,20,4),steel,1)
        stroke((9,16,23,16),line,1)
        for y in (19,21,23): stroke((9,y,15,y),ink,1)
        ellipse((19,19,24,24),blue)
    elif name in ('scissors','repair'):
        stroke((10,24,24,7),steel,2);stroke((21,24,8,7),steel,2)
        ellipse((5,20,12,26),shadow);ellipse((19,20,26,26),shadow)
    elif name=='gloves':
        poly([(3,14),(7,13),(7,8),(11,8),(12,16),(15,13),(17,17),(12,24),(6,26)])
        poly([(16,13),(20,13),(22,7),(26,8),(25,16),(28,16),(28,20),(23,26),(17,24)])
    else:
        symbols = {
            'move':[(5,16),(25,16),(17,8),(25,16),(17,24)],
            'talk':[(6,8),(26,8),(26,21),(15,21),(8,26),(9,21),(6,21),(6,8)],
            'trade':[(4,12),(27,12),(21,6),(27,12),(21,17),(5,21),(11,16),(5,21),(11,26)],
            'wait':[(8,5),(24,5),(22,10),(12,22),(8,27),(24,27),(20,21),(10,10),(8,5)],
            'hide':[(4,16),(10,11),(16,9),(24,11),(28,16),(24,21),(16,23),(9,21),(4,16),(28,5)],
            'fatigue':[(18,5),(8,18),(16,18),(13,28),(24,14),(16,14),(18,5)],
            'cold':[(16,4),(16,28),None,(5,10),(27,22),None,(27,10),(5,22)],
            'illness':[(4,17),(10,17),(14,7),(19,24),(22,16),(28,16)],
            'morale':[(5,17),(16,6),(27,17),(16,27),(5,17)],
            'danger':[(16,4),(28,26),(4,26),(16,4),None,(16,11),(16,18),None,(16,22),(16,23)],
            'hazard':[(16,4),(28,16),(16,28),(4,16),(16,4),None,(16,10),(16,19),None,(16,22),(16,23)],
            'unknown':[(10,10),(14,6),(20,6),(23,10),(21,14),(16,17),(16,20),None,(16,24),(16,26)],
            'residential':[(4,15),(16,5),(28,15),(24,15),(24,26),(8,26),(8,15),(4,15)],
            'public':[(4,11),(16,5),(28,11),(4,11),None,(8,13),(8,23),None,(16,13),(16,23),None,(24,13),(24,23),None,(5,25),(27,25)],
            'support':[(4,16),(16,7),(28,16),(16,25),(4,16),None,(12,16),(20,16),None,(16,12),(16,20)],
            'commercial':[(5,13),(8,7),(24,7),(27,13),(25,13),(25,26),(7,26),(7,13),(27,13)],
            'transport':[(7,8),(25,8),(28,14),(28,23),(4,23),(4,14),(7,8),None,(8,24),(8,27),None,(24,24),(24,27)],
            'blocked':[(6,6),(26,26),None,(26,6),(6,26)],
            'route':[(5,24),(10,11),(17,21),(26,7)],
            'fog':[(5,10),(22,10),None,(9,16),(27,16),None,(5,22),(21,22)],
        }
        points=symbols[{'shop':'commercial','home':'residential'}.get(name,name)]
        part=[]
        for point in [*points,None]:
            if point: part.extend(point)
            else:
                if part:stroke(part,ink,5);stroke(part,line,2)
                part=[]
    if scale==2:
        # Hard-edged material highlights and stepped shadows follow the
        # silhouette rather than interpolating an already rasterized glyph.
        pixels=image.load()
        base=image.copy()
        for y in range(1,side-1):
            for x in range(1,side-1):
                value=base.getpixel((x,y))
                if not value[3] or value[:3]==(36,36,43):continue
                def boundary(dx,dy):
                    return base.getpixel((x+dx,y+dy))!=value
                delta=30 if boundary(-1,0) or boundary(0,-1) else -32 if boundary(1,0) or boundary(0,1) else 0
                if delta and (not item or value[:3]==tuple(bytes.fromhex(c[1:]))):
                    pixels[x,y]=tuple(max(0,min(255,n+delta)) for n in value[:3])+(255,)
    return image

def vehicle(name):
    image=Image.new('RGBA',(128,64))
    d=ImageDraw.Draw(image)
    def poly(color,*points): d.polygon(points,fill=color,outline=ink)
    def box(color,*coords): d.rectangle(coords,fill=color,outline=ink)
    def line(color,*points,w=1): d.line(points,fill=color,width=w)
    def wheel(x,r):
        y=60-r
        d.ellipse((x-r,y-r,x+r,y+r),fill=ink,outline='#181922')
        d.ellipse((x-r+3,y-r+3,x+r-3,y+r-3),fill=steel,outline=shadow)
        d.ellipse((x-r+5,y-r+5,x+r-5,y+r-5),fill=shadow)
        if r>=12:
            for dx,dy in ((1,0),(1,1),(0,1),(-1,1)):
                a=8 if dx*dy else 11
                line(steel,x-dx*a,y-dy*a,x+dx*a,y+dy*a)
        d.ellipse((x-3,y-3,x+3,y+3),fill='#b2aaa0',outline=ink)
    glass='#40505b'
    trim='#bdb6a5'
    if name in ('bicycle','motorcycle'):
        for x in (27,99):wheel(x,16)
        frame=[27,44,46,21,61,44,27,44,46,21,86,21,61,44,86,21,99,44]
        line(ink,*frame,w=5);line(warm,*frame,w=2)
        line(ink,86,21,83,11,93,9,95,13,w=4)
        box(shadow,32,14,52,18)
        line(steel,61,43,66,51,74,51,w=2)
        if name=='motorcycle':
            box(red,6,9,32,26);box(steel,6,9,32,13)
            poly(red,37,20,59,22,74,14,85,16,80,29,62,39,47,32)
            box(steel,46,28,66,42);box(trim,89,15,96,23)
            for y in range(31,42,3):line(ink,49,y,64,y)
            line(steel,19,38,57,46,w=4)
        return image
    if name=='cart':
        for x in (39,67):
            box(warm,x,14,x+26,38);box('#d5b887',x+10,14,x+15,24)
        poly(steel,23,30,109,30,103,46,32,46)
        line(ink,35,44,15,18,5,18,w=4)
        for x in range(36,103,12):line(shadow,x,32,x+3,42,w=2)
        for x in (40,92):wheel(x,9)
        return image
    if name=='relief-truck':
        box('#bfb6a5',4,6,76,46)
        d.rectangle((7,9,72,37),fill='#e3d9c3')
        for x in range(10,74,7):line('#c4bba8',x,10,x,36)
        poly(steel,78,15,102,15,115,31,122,34,122,49,78,49)
        poly(glass,84,18,100,18,110,31,84,31)
        line(blue,87,28,96,19,w=2)
        box(shadow,81,34,91,36)
        line(ink,77,17,77,46,w=2)
    elif name=='car':
        poly(steel,5,32,20,28,39,14,77,14,96,27,121,33,123,48,4,48)
        poly(glass,29,27,41,17,55,17,55,27)
        poly(glass,59,17,76,17,90,27,59,27)
        line(trim,9,32,93,30,116,34)
        line(ink,57,29,57,44)
        for x in (37,62):
            line(ink,x,34,x+6,34,w=2);line(blue,x+4,24,x+10,18,w=2)
    else:
        poly('#90999a',4,10,8,6,107,6,117,11,123,26,123,49,4,49)
        for x in range(9,105,16):
            box(glass,x,12,x+13,29);line(blue,x+1,20,x+7,13,w=2)
        poly(glass,106,12,114,12,120,27,106,27)
        d.rectangle((5,32,121,37),fill='#56666e')
        box(shadow,77,12,94,46)
        for x in [79,87]:box(blue,x,14,x+5,38)
    line(ink,5,47,122,47,w=5)
    line(trim,6,45,120,45)
    box('#e5bf83',114,38,122,42);box(red,4,37,9,42)
    for x in (25,100):wheel(x,10)
    return image

def scene(image, name):
    # Work at 256x144 throughout. Cluster the historical drawing's values
    # into bands and ink the dark side of strong material boundaries.
    a=np.array(image,dtype=np.int16)
    y=(a[:,:,0]*3+a[:,:,1]*6+a[:,:,2])//10
    edge=np.maximum.reduce([np.roll(y,k,axis)-y for k in (-1,1) for axis in (0,1)])>45
    edge[[0,-1],:]=False
    edge[:,[0,-1]]=False
    rgb=(a*3+y[:,:,None])//4
    rgb=(rgb//12)*12+[17,6,8]
    rgb[edge]=rgb[edge]*2//3+[3,2,6]
    image=Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
    if name!='HP':return image
    d=ImageDraw.Draw(image)
    def box(c,*coords):d.rectangle(coords,fill=c,outline=ink)
    # Winter light in the upper windows, copper cabinet pulls and tile seams.
    for x in (0,31,196,226):
        box('#58454a',x,-1,x+29,40)
        d.rectangle((x+3,0,x+26,36),outline='#755952')
        box('#b99773',x+(22 if x in (0,196) else 5),25,x+(24 if x in (0,196) else 7),34)
    for x in (73,82,116,145,153,169,180):
        for y0 in (35,42,49):
            if (x+y0)%3==1:d.rectangle((x,y0,x+2,y0+2),fill='#dbb380')
    for x in (200,215,230,245):
        d.line((x,42,x,84),fill='#483b40')
    for y0 in (53,65,77):d.line((193,y0,255,y0),fill='#463c42')
    # Two empty PET bottles and a loose cap on the draining board.
    for x,y0 in [(202,55),(222,48)]:
        d.polygon([(x,94),(x,68+y0-48),(x+4,y0+10),(x+4,y0+3),(x+11,y0+3),
                   (x+11,y0+10),(x+15,y0+17),(x+15,94)],fill='#66747a',outline=ink)
        box('#4c5571',x+3,y0,x+12,y0+5)
        d.line((x+4,91,x+4,y0+18,x+7,y0+11),fill='#bcc0b7',width=2)
        for k in (74,82,89):d.line((x+1,k,x+14,k),fill='#414954')
        d.line((x+12,71,x+12,92),fill='#46515a',width=2)
    d.ellipse((237,94,248,98),fill='#626581',outline=ink)
    return image

def ending(name, scenes):
    base=scenes[{'ending-dead':'Z3','ending-abandoned':'Z1','ending-survived':'HP',
                 'ending-survived-in-transit':'title'}[name]].copy()
    base=ImageEnhance.Brightness(base).enhance(.62 if name=='ending-dead' else 1.18 if name.startswith('ending-survived') else .83)
    d=ImageDraw.Draw(base)
    if name=='ending-survived':
        # Broad morning light across a wooden table, crockery and an open book.
        d.polygon([(66,2),(125,2),(208,104),(110,104)],fill='#e2c39a')
        for x in (68,128):
            d.rectangle((x,0,x+56,55),fill='#f2d9ab',outline=ink)
            for j,h in enumerate((12,21,17,26,14)):
                left=x+1+j*11
                d.rectangle((left,55-h,left+9,54),fill='#a49a87')
                for k in range(0,h-5,6):
                    d.line((left+2,58-h+k,left+5,58-h+k),fill='#756f68')
        d.polygon([(-10,106),(28,81),(221,81),(273,110),(273,150),(-10,150)],fill='#825947',outline=ink)
        for y in (87,96,109,125,142):d.line((0,y,255,y),fill='#593f39')
        d.polygon([(72,82),(146,82),(236,143),(119,143)],fill='#be8a5c')
        d.polygon([(47,108),(82,101),(110,106),(116,127),(84,123),(50,131)],fill='#edd5a6',outline=ink)
        for y in (109,113,117,121):d.line((56,y+2,78,y-2),fill='#a5866d')
        d.line((82,101,84,123),fill='#96775d')
        d.ellipse((127,109,187,124),fill='#65473b')
        d.ellipse((129,94,164,115),fill='#e9d4a9',outline=ink)
        d.ellipse((129,94,164,103),fill='#91715b',outline=ink)
        d.ellipse((178,85,191,99),outline=ink,width=3)
        d.rectangle((163,82,181,101),fill='#a5b1a4',outline=ink)
        d.ellipse((163,79,181,86),fill='#754c37',outline=ink)
    if name=='ending-dead':
        d.polygon([(50,110),(164,101),(207,117),(92,135)],fill='#655d53',outline=ink)
        d.polygon([(119,108),(150,104),(176,113),(142,117)],fill='#897b63',outline=ink)
    if name=='ending-abandoned':
        d.polygon([(146,114),(149,99),(163,98),(169,111),(165,117)],fill='#535f58',outline=ink)
        d.line((149,111,166,109),fill=warm)
    if name=='ending-survived-in-transit':
        bus=vehicle('bus').resize((40,20),Image.Resampling.NEAREST)
        base.paste(bus,(150,109),bus)
    return base

def variant(image, place, kind, path):
    if kind not in ('night','dusk','rain'):
        return artwork.variant(image, place, kind)
    t={'night':(.54,(7,12,24)), 'dusk':(.80,(26,15,7)), 'rain':(.72,(9,15,21))}[kind]
    image=Image.blend(ImageEnhance.Brightness(image).enhance(t[0]),Image.new('RGB',image.size,t[1]),.18)
    if kind=='rain':
        d=ImageDraw.Draw(image);random=rng(path)
        for _ in range(155):
            x,y=random.randrange(256),random.randrange(144)
            d.line((x,y,x-2,y+6),fill=random.choice(('#637179','#56656e','#51616b')))
    return image

def sound(path):
    cue=path.name.split('.')[2]
    duration={'footsteps':115200,'eat':105600,'drink':76800,'wearing':96000}[cue]
    starts={'footsteps':[0,23500,47000,71800,95000],'eat':[1800,25500,48500,78000],
            'drink':[2100,19300,37000,52500],'wearing':[3600,24000,52000,68900]}[cue]
    decay={'footsteps':6800,'eat':4200,'drink':8100,'wearing':13000}[cue]
    random=rng(path);samples=array('h');current=0;low=0;last=-decay
    for i in range(duration):
        if current<len(starts) and i==starts[current]: last=i;current+=1
        age=i-last
        n=random.randrange(-16384,16384)
        low=(low*7+n)//8
        tone=low*2 if cue=='footsteps' else (n-low)//2 if cue in ('eat','wearing') else low+n//6
        gain=max(0,decay-age)
        ramp=min(280,age)
        samples.append(tone*gain*gain*ramp//(decay*decay*280))
    if sys.byteorder!='little':samples.byteswap()
    buf=BytesIO()
    with wave.open(buf,'wb') as pcm:
        pcm.setparams((1,2,48000,0,'NONE','not compressed'));pcm.writeframes(samples.tobytes())
    return buf.getvalue()

def main():
    scene_source='assets-source/scenes.mjs'
    render='assets-source/scenes-render.mjs'
    with TemporaryDirectory() as temporary:
        subprocess.run(['node',render,temporary],check=True)
        scenes={f.stem:scene(Image.open(f).convert('RGB'),f.stem) for f in Path(temporary).glob('*.png')}
    for name,image in sorted(scenes.items()):
        path=ROOT/'places'/f'{name}.png'
        png(path,image,'native-scene-ink-and-palette',[scene_source,render],colors=64)
    for file in sorted(inventory,key=lambda p: ('/people-' in p,p)):
        path=Path(file);kind=path.parent.name
        inputs=[]
        recipe='project-dot'
        seed=None
        if kind=='places': continue
        if kind=='audio':
            write(path,sound(path),'project-sample-free-foley',seed=SEED+'/'+str(path));continue
        if kind=='people':
            fn=portrait(path);size=None;colors=None
        elif kind in ('people-256','people-384'):
            base=ROOT/'people'/path.name;side=int(kind.split('-')[1])
            fn=Image.open(base);size=(side,side);colors=None;inputs=[base]
            recipe='nearest-neighbor'
        elif kind=='places-variants':
            place,label=path.stem.split('-',1);base=ROOT/'places'/f'{place}.png'
            fn=variant(Image.open(base).convert('RGB'),place,label,path)
            size=None;colors=64;inputs=[base,'assets-source/artwork.py'];recipe='scene-palette-and-overlay'
            seed=SEED+'/'+str(path) if label=='rain' else place+label if label in ('damaged','wet','traces') else None
        elif kind=='endings':
            fn=ending(path.stem,scenes);size=None;colors=64;recipe='ending-from-project-scene'
            base={'ending-dead':'Z3','ending-abandoned':'Z1','ending-survived':'HP','ending-survived-in-transit':'title'}[path.stem]
            inputs=[ROOT/'places'/f'{base}.png',scene_source,render]
        elif kind=='vehicles':
            fn=vehicle(path.stem);size=None;colors=None
        else:
            name=path.stem.split('-',2)[-1] if kind=='glyphs' else path.stem.removeprefix('marker-')
            fn=icon(name,kind);size=None;colors=None
        if recipe=='project-dot':
            expected={'people':(128,128),'vehicles':(128,64),'glyphs':(32,32)}.get(kind,(64,64))
            assert fn.size==expected,path
            pixels=np.asarray(fn)
            assert any(np.any(pixels[y::2,x::2]!=pixels[::2,::2]) for x,y in [(0,1),(1,0),(1,1)]),path
        png(path,fn,recipe,inputs,seed,size,colors)
    assert len(rows)==len({r['path'] for r in rows})==249
    data=(json.dumps(sorted(rows,key=lambda r:r['path']),ensure_ascii=False,indent=2)+'\n').encode()
    if VERIFY:assert record.read_bytes()==data
    else:record.write_bytes(data)
    print('249 reproducible outputs: 245 PNGs and 4 action WAVs')

if __name__=='__main__':
    main()
