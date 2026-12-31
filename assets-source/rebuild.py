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
import rooms
from props import item, vehicle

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
    # Dusk seen past the left jamb. Keep the contrast below that of the face.
    wall,city,glass,sky,glow='#48404a','#534e59','#686070','#8a7680','#ba8a78'
    d.rectangle((0,0,127,127),fill=wall)
    d.rectangle((0,0,45,85),fill=sky)
    for x,y in [(0,12),(14,17),(0,20),(24,25)]:
        l(glow,x,y,x+12,y,x+12,y-1,x+19,y-1)
    for x,y in [(0,39),(17,29),(34,45)]:
        d.rectangle((x,y,x+15,82),fill=city)
        l(city,x+2,y,x+2,y-5,x+9,y-5,x+9,y)
        for row in range(y+4,80,7):
            for col in (x+3,x+9):
                d.rectangle((col,row,col+2,row+3),fill=glow if (row+col)%5==1 else glass)
    for x in [13,44]:
        d.rectangle((x,0,x+4,84),fill=dark)
        l(glass,x,0,x,80)
    d.rectangle((0,80,51,83),fill=dark)
    l(sky,0,80,47,80)
    d.rectangle((112,0,114,105),fill=city)
    l(dark,115,0,115,100)
    for y in (9,13,39,40,65,94):
        l(city,118,y,121+y%7,y)
    if anonymous:
        n=int(name[-1])
        p(dark,4,127,9,111,18,103,47,90,48,68,79,68,81,90,110,104,119,112,125,127)
        if n==3:
            p(glass,23,104,27,54,35,33,50,19,70,16,91,27,100,49,104,97,91,109,65,115,edge=dark)
            p(wall,30,95,35,55,49,32,66,24,85,34,96,61,98,96,68,114)
        if n==2:
            d.rounded_rectangle((31,22,96,90),radius=25,fill=dark)
            p(dark,32,53,29,79,22,88,46,91,86,91,105,85,96,65,92,46)
        oval(dark,37,24,90,90)
        if n==1:p(dark,33,53,33,38,39,26,44,28,57,17,55,22,73,18,88,28,94,44,89,63)
        l(sky,7,125,11,112,20,105,37,98,46,96)
        return image

    deep,low,shade,skin,light,hi=('#703830','#895047','#a96958','#c38a70','#dca585','#f0c39e')
    hair,hairMid,glint,rim=('#2c252a','#3b3034','#504044','#715753') if cut!='grey' else ('#49424b','#69616a','#958885','#bfb1a5')
    ivory='#d9c8b4'
    profile=cut in ('wave','bob','grey')
    # The nape, back hair and collar extend behind the lit side of the jaw.
    oval(hair,32,9,102,84,edge=dark)
    if cut=='bun':
        oval(hair,87,35,115,63,edge=dark)
        for i in (0,5,9):d.arc((93+i,39,112,59),255,430,fill=glint,width=2)
    if cut in ('long','bob'):
        end=113 if cut=='long' else 88
        p(hair,29,41,93,33,100,61,99,end-10,105,end-3,93,end,84,end-1,71,end+3,34,end-2,22,end,27,74,edge=dark)
        for x in (27,32,88,95):l(hairMid,x,45,x+2,66,x-2,end-5,w=2)
    p(low,47,61,86,54,83,72,86,85,94,91,73,109,49,101,46,87,edge=dark)
    p(deep,47,66,83,58,78,68,68,80,50,91,47,87)
    p(shade,50,91,73,78,79,71,76,81,70,89,69,98,56,99)
    p(skin,50,91,66,84,72,80,65,92,65,98,53,96)
    l(light,49,89,51,96,57,99)
    if profile:
        # Side plane. The brow, bridge, nostril, lips and jaw break the contour.
        chin=85+jaw
        profile_edge=(38,25,35,35,34,43,36,47,34,51,31,56,26,61,26,63,28,64,33,65,
                      33,68,31,70,31,71,33,72,32,74,34,76,35,79,35,chin-3,38,chin,48,chin,
                      56,chin-2,66,78,73,73,80,61,81,38,67,21)
        p(shade,*profile_edge,edge=dark)
        p(skin,39,29,56,26,66,39,68,49,64,55,66,62,63,71,56,77,45,82,37,81,36,77,
          34,74,35,71,34,66,38,63,29,63,33,56,37,50,36,42)
        p(light,38,33,48,29,51,40,46,42,36,43)
        p(light,37,52,42,55,54,53,61,56,56,62,46,66,40,64,40,61,36,59)
        p(hi,37,36,45,33,42,39,36,41)
        l(hi,36,52,33,57,28,61,31,62,35,61,w=2)
        l(hi,44,57,52,55,56,56,51,57,47,58)
        p(shade,37,42,51,41,59,45,52,46,47,51,40,52,37,49)
        p(low,36,44,44,41,51,42,56,45,46,44,39,46)
        l(hair,35,43,42,41,48,41,54,43,w=2)
        l(dark,35,44,40,43,46,43)
        l(deep,38,47,42,46,50,47,53,49)
        p(ivory,38,49,42,48,48,49,45,52,39,52)
        l(dark,36,48,41,47,47,48,51,50,w=2)
        d.rectangle((38,48,41,52),fill=dark)
        d.point((39,49),fill=ivory)
        l(low,39,53,44,53,48,51)
        l(shade,42,55,47,54,50,52)
        l(deep,30,64,35,64,38,63,40,64)
        l(low,39,61,42,62,42,64)
        l(light,34,66,35,68,40,68)
        l(low,33,69,37,69,41,70,45,70)
        l(dark,31,71,35,71,41,71,44,72)
        l(light,34,73,40,73)
        l(low,34,75,39,76)
        p(light,36,78,41,77,47,79,43,82,37,82)
        l(deep,37,chin-1,47,chin-1,56,chin-3,65,77,71,72,w=2)
        p(low,63,77,71,68,73,59,80,55,79,64,72,73)
        l(dark,*profile_edge[:40])
        if cut=='grey':
            for x,y in [(43,37),(44,34),(45,59),(50,52),(46,68),(53,75)]:
                l(shade,x,y,x+4,y-1,x+7,y-1)
            l(low,43,64,47,68,48,73)
            for x in range(37,63,3):l(low,x,82-(x-37)//4,x+1,80-(x-37)//4)
    else:
        # Three-quarter construction, short far eye and a foreshortened jaw.
        side=80+jaw
        p(low,33,34,44,22,68,18,86,36,side,66,side-6,75,61+jaw,84,54,86,47,85,
          42-jaw,81,36-jaw,70,33,61,33,53,31,48,edge=dark)
        p(skin,34,36,51,26,66,31,72,46,69,57,71,67,63,77,55,83,47,82,39-jaw,73,34-jaw,61)
        p(shade,63,28,80,36,80,63,72,73,56,83,63,73,63,67,70,58,67,53,58,45,62,40)
        p(light,35,36,47,29,60,30,58,39,52,44,37,42)
        p(light,35,54,40,54,44,60,42,65,37,64)
        p(light,52,55,63,53,68,55,62,62,54,64,51,61)
        p(hi,54,56,61,54,66,55,61,57,55,58)
        l(hi,38,38,45,35,53,35,w=2)
        for x,y,w in [(34,49,10),(53,48,15)]:
            slope=2 if cut in ('crop','cap') else -1 if cut in ('long','bun') else 0
            p(shade,x-1,y-4,x+w-4,y-6,x+w+3,y-2,x+w-1,y+4,x+2,y+5,x-1,y+2)
            p(low,x,y-2,x+4,y-4,x+w-3,y-4,x+w,y-1,x+5,y-2)
            p(ivory,x,y+1,x+4,y-1,x+w-2,y,x+w-5,y+3,x+3,y+3)
            l(deep,x+1,y-2,x+5,y-3,x+w-2,y-2)
            l(dark,x,y+1,x+3,y-1,x+w-5,y-1,x+w,y,w=2)
            iris=x+({'long':6,'curl':5,'bun':4,'part':5}.get(cut,3) if w>10 else 3)
            d.rectangle((iris,y,iris+3,y+2),fill=dark)
            d.point((iris+1,y),fill=ivory)
            if cut in ('cap','crop'):
                l(low,x+2,y+2,x+w-3,y+2)
                l(hair,x,y-4,x+4,y-6,x+w-4,y-6,w=2)
            if cut in ('long','bun'):
                l(dark,x+w-4,y-1,x+w-1,y-2,x+w+1,y-2)
                l(light,x+2,y+5,x+5,y+6)
            l(low,x+3,y+3,x+w-5,y+3,x+w-2,y+1)
            l(shade,x+4,y+5,x+w-5,y+4)
            l(hair,x-1,y-6+slope,x+5,y-7,x+w-3,y-7,x+w+2,y-5-slope,w=2)
        p(shade,47,46,52,45,50,50,50,59,54,62,51,65,44,64,43,61)
        l(hi,47,52,46,57,44,61,47,61,w=2)
        l(deep,44,63,47,64,50,63,52,63)
        l(low,54,61,55,63,53,64)
        l(light,47,66,50,66)
        l(low,42,69,47,68,50,69,54,68,59,69)
        l(deep,42,70,48,70,51,71,56,70,59,70)
        l(light,45,72,53,72)
        l(shade,46,74,54,74)
        p(light,45,77,54,76,58,78,54,81,48,81)
        l(deep,39-jaw,74,44,81,49,84,58,84,69,77,w=2)
        if cut=='crop':
            for x in range(43,65,2):
                y=81-abs(51-x)//2
                l(low,x,y,x+1,y-1)
            l(shade,41,36,47,35,55,36)
        if cut=='curl':
            l(deep,40,69,44,71,52,72,58,70,60,68)
            l(light,46,73,52,73)
        if cut=='long':
            l(low,43,71,49,71,55,71,59,72)
            l(deep,47,72,53,72)
        if cut in ('part','crop'):
            l(low,57,64,61,68,62,72)
            l(shade,38,56,42,57)
        if cut=='part':
            for x,w in [(29,17),(51,21)]:
                d.rounded_rectangle((x,44,x+w,55),radius=3,outline=dark,width=2)
                l(ivory,x+2,46,x+6,46)
            l(dark,46,47,51,47,72,46,82,45,w=2)
    # Ear and cartilage, cast shadow under the sideburn.
    ear=70 if profile else 77
    p(deep,ear-2,50,ear+12,45,ear+14,55,ear+6,66,ear+1,66,ear-3,61,edge=dark)
    p(skin,ear,51,ear+5,47,ear+10,47,ear+12,51,ear+10,58,ear+5,64,ear+2,63,ear+5,58,ear+8,54,ear+7,51,ear+4,52,ear,59)
    l(low,ear+3,56,ear+6,53,ear+7,55,ear+4,59)
    l(light,ear+4,48,ear+9,48,ear+10,51)
    # Interlocking locks. Each lock has a root shadow, a crest and a tapered tip.
    p(hair,28,36,26,28,29,19,34,16,36,12,47,8,52,9,57,6,70,6,74,9,81,9,92,15,94,19,98,22,101,35,
      98,47,94,53,94,63,89,71,86,75,82,72,87,57,84,46,ear+4,45,ear,51,ear-3,56,ear-5,50,
      ear-6,41,58,37,50,26,44,25,39,30,34,38,32,34,edge=dark)
    def lock(x,y,w,h,lean):
        def pt(u,v):return (x+round(w*u/12)+round(lean*v/16),y+round(h*v/16))
        def path(*uv):return [c for u,v in uv for c in pt(u,v)]
        p(hair,*path((0,5),(2,2),(6,0),(10,1),(12,5),(11,10),(9,12),(10,16),(6,14),(2,10)),edge=dark)
        p(hairMid,*path((1,5),(3,2),(7,1),(10,3),(8,4),(7,8),(8,12),(4,10),(2,8)))
        l(glint,*path((2,6),(4,3),(7,2),(6,4),(5,7),(6,9)))
        l(rim,*path((2,5),(3,4),(4,4)))
        l(hairMid,*path((10,5),(10,8),(9,10)))
    if cut in ('curl','grey'):
        for x,y,r in [(37,13,9),(53,12,10),(67,13,9),(80,14,7),(89,22,9),(96,33,7),
                      (95,44,6),(90,56,5),(81,30,10),(69,26,10),(54,24,8),(40,23,9),
                      (31,25,7),(48,30,7),(59,30,6),(76,34,7)]:
            oval(hair,x-r,y-r,x+r,y+r)
            d.arc((x-r,y-r,x+r,y+r),137,325,fill=dark)
            d.arc((x-r+2,y-r+2,x+r-2,y+r-2),140+x%65,310,fill=hairMid,width=3)
            d.arc((x-r+2,y-r+2,x+r-3,y+r-3),175+y%43,260+x%26,fill=glint)
            l(hairMid,x+r-2,y+1,x+r-3,y+4,x+2,y+5)
        for args in [(39,12,12,20,-8),(44,17,14,20,3),(57,16,12,17,5),(61,21,15,18,8)]:
            lock(*args)
    else:
        for args in [(64,8,20,21,11),(75,15,18,22,7),(81,25,15,19,4),(73,30,13,18,5),
                     (52,6,22,24,13),(43,9,19,22,-8),(33,13,14,24,-7)]:
            lock(*args)
        locks={
            'wave':[(44,9,18,27,9),(53,11,17,27,12),(57,22,12,23,8)],
            'crop':[(37,16,13,13,-3),(48,12,17,15,5),(59,13,17,18,7)],
            'bob':[(35,14,18,27,-6),(45,9,15,27,5),(55,11,19,35,10)],
            'part':[(37,12,18,23,-11),(49,9,20,25,16),(52,12,16,21,11)],
            'bun':[(35,13,21,21,-8),(42,11,22,17,15),(49,14,17,20,17)],
            'long':[(38,13,19,28,-12),(46,10,24,31,12),(54,16,16,32,11)],
        }
        for args in locks.get(cut,[]):lock(*args)
    if cut not in ('long','bob','grey','curl'):
        for x,y in [(89,30),(92,34),(91,41),(88,54),(86,61)]:
            l(hairMid,x,y,x+5,y+4,x+5,y+9,x+2,y+12,w=2)
            l(dark,x+3,y+4,x+3,y+9,x+1,y+11)
    if cut=='bob':
        p(hair,62,32,91,31,95,58,99,78,104,85,86,89,73,88,66,85,69,66,66,50)
        for x in range(68,94,4):
            l(hairMid,x,38,x+3,53,x+2,76,x+5,86,w=2)
            l(glint,x+1,44,x+3,51,x+3,61)
            l(dark,x+1,65,x,81,x+2,88)
    if cut=='cap':
        p(dark,26,34,32,18,47,8,64,5,82,10,94,23,97,38,72,34,47,33,edge=dark)
        p(coat,29,30,35,18,49,9,63,7,55,15,51,27)
        p(hairMid,53,28,57,16,65,7,83,13,91,23,95,35)
        p(coat,27,29,56,26,82,32,61,35,23,39,12,36,edge=dark)
        l(glint,17,35,40,31,61,30,w=2)
        l(glass,36,19,50,10,62,7)
    if cut in ('bob','long'):
        for i in range(4):
            y=85 if cut=='bob' else 112
            l(hairMid,88+i*2,42,87+i*3,64,85+i*4,y-7,89+i*4,y-4,w=2)
            l(glint,90+i*2,50,89+i*3,65,88+i*4,76)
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
    # Overlapping cloth folds, shoulder seam and broken rib-knit highlights.
    seam=tone(coat,-34)
    p(seam,82,127,94,113,101,101,113,103,105,108,100,118,98,127)
    p(coat,99,127,103,113,111,104,116,105,112,113,110,119,117,114,112,127)
    p(lit,104,116,108,108,113,106,111,109)
    l(dark,93,126,98,114,103,107,111,102)
    l(lit,9,124,13,112,20,104,29,100)
    l(mid,19,126,23,114,30,107,39,103,w=2)
    l(seam,13,127,17,119,19,117)
    if collar=='rib':
        for x in range(34,90,4):
            for y in range(107+x%5,127,6):
                l(lit if (x+y)%7==1 else mid,x,y,x-1,y+2)
        l(seam,43,105,55,111,71,111,80,107,w=2)
    if collar=='zip':
        for y in (109,121):
            l(seam,28,y-3,43,y,58,y+2)
            l(lit,30,y-2,43,y+1,55,y+3)
            l(seam,64,y+2,84,y,96,y-4)
        for y in range(107,128,3):l(glass,60,y,61,y)
    if collar=='scarf':
        for y in (90,95,100):
            l(coat,38,y-1,54,y+5,69,y+5,87,y-3,93,y-8,w=2)
        p(mid,67,106,83,99,89,127,73,127,edge=seam)
        for y in (112,117,122):l(lit,72,y,85,y-4)
    if collar=='hood':
        l(lit,84,99,81,115,84,122,w=2)
        l(seam,94,80,99,83,103,92,96,96,w=3)
    if cut=='long':
        p(hair,91,52,99,58,99,85,105,101,102,115,93,121,95,110,85,118,89,99,85,82,edge=dark)
        l(glint,93,65,91,88,96,104,94,111,w=2)
        l(hairMid,96,67,95,85,100,102,99,113,w=2)
    if collar=='lapel':
        l(coat,43,94,57,114,42,103,w=2)
        l(coat,89,93,76,112,91,101,w=2)
        l(mid,37,111,51,127,42,123,w=2)
        l(lit,29,117,41,115)
        oval(dark,64,122,68,126)
        d.point((65,123),fill=ivory)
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

def icon(name, kind):
    scale=1 if kind=='glyphs' else 2
    side=32*scale
    image=Image.new('RGBA',(side,side))
    d=ImageDraw.Draw(image)
    def at(coords):return tuple(n*scale for n in coords)
    def poly(points):d.polygon([at(p) for p in points],fill=line,outline=ink,width=scale)
    def rect(coords,color=line):d.rectangle(at(coords),fill=color,outline=ink,width=scale)
    def stroke(points,color=ink,w=2):d.line(at(points),fill=color,width=max(1,w*scale-(scale-1)))
    def ellipse(coords,color=line):d.ellipse(at(coords),fill=color,outline=ink,width=scale)
    if name in ('drink','thirst'):
        poly([(12,6),(19,6),(19,9),(23,13),(23,27),(9,27),(9,13),(12,9)])
        rect((12,4,19,8),blue);stroke((11,16,21,16),line);stroke((12,18,12,24),line,1)
        if name=='thirst':stroke((7,28,25,28),blue,2)
    elif name in ('health','injury'):
        rect((5,10,27,25));rect((12,6,20,10))
        stroke((16,12,16,22),'#eee0c5',3);stroke((11,17,21,17),'#eee0c5',3)
        if name=='injury':stroke((7,23,25,12),red,2)
    elif name=='bag':
        rect((9,8,23,26));rect((13,5,19,8),shadow);rect((11,17,21,23))
        stroke((12,18,20,18),line,1)
    elif name=='sleep':
        poly([(4,16),(21,10),(28,14),(27,21),(9,26),(4,23)])
        ellipse((8,10,16,15))
    elif name=='save':
        poly([(6,8),(22,5),(26,23),(10,27)])
        for y in (12,16,20):stroke((10,y,20,y-2),shadow,1)
    elif name in ('eat','hunger'):
        ellipse((5,13,27,27));ellipse((6,11,26,20))
        if name=='hunger':stroke((9,7,9,14),line,2);stroke((23,6,23,14),line,2)
        else:stroke((9,13,11,9,10,5),line,1);stroke((17,13,20,9,19,5),line,1)
    elif name=='search':
        ellipse((5,5,21,21));ellipse((8,8,18,18),ink);stroke((19,19,27,27),line,3)
    elif name=='repair':
        stroke((10,24,24,7),steel,2);stroke((21,24,8,7),steel,2)
        ellipse((5,20,12,26),shadow);ellipse((19,20,26,26),shadow)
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
                if delta:
                    pixels[x,y]=tuple(max(0,min(255,n+delta)) for n in value[:3])+(255,)
    return image

def scene(image, name):
    # Use the project composition as an underdrawing. Separate the cool
    # masonry and warm pools of light before inking the shadow side.
    rgb=np.asarray(image,dtype=np.int16)
    value=(rgb[:,:,0]*3+rgb[:,:,1]*6+rgb[:,:,2])//10
    edge=np.maximum.reduce([np.roll(value,k,axis)-value for k in (-1,1) for axis in (0,1)])>41
    edge[[0,-1],:]=False
    edge[:,[0,-1]]=False
    bands=(value//14)*14
    warm=np.maximum(0,rgb[:,:,0]-rgb[:,:,2])
    light=np.where((warm>=13)[:,:,None],[21,2,-7],[9,3,14])
    base=(rgb*2+bands[:,:,None]*3)//5+light+[7,5,6]
    base[edge]=base[edge]*2//3+[1,0,3]
    return rooms.detail(Image.fromarray(np.clip(base,0,255).astype('uint8')),name)

def ending(name, scenes):
    base=scenes[{'ending-dead':'Z3','ending-abandoned':'Z1','ending-survived':'HP',
                 'ending-survived-in-transit':'title'}[name]].copy()
    base=ImageEnhance.Brightness(base).enhance(.62 if name=='ending-dead' else 1.18 if name.startswith('ending-survived') else .83)
    d=ImageDraw.Draw(base)
    if name=='ending-survived':
        # Broad morning light across a wooden table, crockery and an open book.
        d.rectangle((58,0,195,60),fill='#a2816e',outline=ink)
        d.polygon([(75,53),(160,53),(208,104),(110,104)],fill='#e2c39a')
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
        for x,y in ((8,120),(38,97),(87,90),(170,136),(195,114),(203,90),(13,137),(85,130)):
            d.line((x,y,x+18,y,x+21,y-1,x+35,y-1),fill='#ab7758')
            d.line((x+4,y+2,x+23,y+2),fill='#6c493e')
        d.ellipse((157,99,198,106),fill='#704439')
        d.ellipse((127,109,187,124),fill='#65473b')
        d.ellipse((129,94,164,115),fill='#e9d4a9',outline=ink)
        d.ellipse((129,94,164,103),fill='#91715b',outline=ink)
        d.ellipse((178,85,191,99),outline=ink,width=3)
        d.rectangle((163,82,181,101),fill='#a5b1a4',outline=ink)
        d.ellipse((163,79,181,86),fill='#754c37',outline=ink)
        d.line((166,87,166,98),fill='#f1ddb0',width=2)
        d.line((178,87,178,99),fill='#786e66',width=3)
        d.line((134,106,138,112,148,113),fill='#f9e0ae',width=2)
        d.line((166,81,173,81),fill='#b87e56')
    if name=='ending-dead':
        d.polygon([(50,110),(164,101),(207,117),(92,135)],fill='#655d53',outline=ink)
        for x,y in ((63,111),(77,117),(93,124)):
            d.line((x,y,x+41,y-4),fill='#837567')
        for i in (6,3,0):
            d.polygon([(119,108+i),(150,104+i),(176,113+i),(142,117+i)],fill='#897b63',outline=ink)
            d.line((123,108+i,143,115+i,172,113+i),fill='#ab957c')
    if name=='ending-abandoned':
        d.ellipse((134,114,180,121),fill=ink)
        pack=item('daypack').resize((36,36),Image.Resampling.NEAREST)
        base.paste(pack,(137,86),pack)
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
    scenes['HP']=rooms.kitchen()
    for name,image in sorted(scenes.items()):
        path=ROOT/'places'/f'{name}.png'
        inputs=['assets-source/rooms.py']
        if name!='HP':inputs.extend([scene_source,render])
        png(path,image,'native-kitchen' if name=='HP' else 'scene-ink-and-native-details',inputs,colors=64)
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
            inputs=[ROOT/'places'/f'{base}.png','assets-source/rooms.py']
            if base!='HP':inputs.extend([scene_source,render])
            if path.stem in ('ending-abandoned','ending-survived-in-transit'):inputs.append('assets-source/props.py')
        elif kind in ('vehicles','items'):
            fn=(vehicle if kind=='vehicles' else item)(path.stem)
            inputs=['assets-source/props.py'];size=None;colors=None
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
