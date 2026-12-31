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
import portraits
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
    if colors:
        assert image.size==(256,144),path
        # Keep isolated flames and distant window lights visible after indexing.
        method=Image.Quantize.MAXCOVERAGE if path.parent.name=='places-variants' else Image.Quantize.MEDIANCUT
        image=image.quantize(colors,method=method,dither=Image.Dither.NONE)
        assert len(image.getcolors())<=colors,path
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
def portrait(path):
    name=path.stem
    anonymous=name.startswith('anon')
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

    deep,low,shade,skin,light,hi=portraits.draw(image,name)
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

def underdrawings(scene_source, render):
    # 75e88b2 contains the 64-colour SVG renders, before ink, props or lighting.
    # Reuse them only for the exact same drawing and renderer (except skipping HP).
    revision='75e88b2226cd5b428c94915093dc4d0e068af186'
    def historical(path):
        return subprocess.check_output(['git','show',f'{revision}:{path}'],stderr=subprocess.DEVNULL)
    try:
        original=historical(scene_source)
    except (FileNotFoundError,subprocess.CalledProcessError):
        original=None
    renderer_sha='e0b205a80bb045ab64329d6b00f1bc644681aa42ec4ae63f7baf6087e1159e8d'
    if (original==Path(scene_source).read_bytes()
            and sha256(Path(render).read_bytes()).hexdigest()==renderer_sha):
        for row in json.loads(historical(record)):
            path=Path(row['path'])
            if row['method']!='historical-project-vector-to-dot' or path.stem=='HP':continue
            data=historical(path)
            assert sha256(data).hexdigest()==row['sha256'],path
            yield path.stem,Image.open(BytesIO(data)).convert('RGB')
        return
    # A shallow checkout or revised SVG can recreate the same indexed input.
    with TemporaryDirectory() as temporary:
        subprocess.run(['node',render,temporary],check=True)
        for path in Path(temporary).glob('*.png'):
            rgb=Image.open(path).convert('RGB')
            yield path.stem,rgb.quantize(64,dither=Image.Dither.NONE).convert('RGB')

def main():
    scene_source='assets-source/scenes.mjs'
    render='assets-source/scenes-render.mjs'
    scenes={name:scene(image,name) for name,image in underdrawings(scene_source,render)}
    scenes['HP']=rooms.kitchen()
    assert set(scenes)==set(artwork.sets)|{'title'}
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
            if path.stem in portraits.bodies:inputs=['assets-source/portraits.py']
        elif kind in ('people-256','people-384'):
            base=ROOT/'people'/path.name;side=int(kind.split('-')[1])
            fn=Image.open(base);size=(side,side);colors=None;inputs=[base]
            recipe='nearest-neighbor'
        elif kind=='places-variants':
            place,label=path.stem.split('-',1);base=ROOT/'places'/f'{place}.png'
            fn=artwork.variant(Image.open(base).convert('RGB'),place,label)
            size=None;colors=64;inputs=[base,'assets-source/artwork.py'];recipe='place-specific-light-and-objects'
            seed=place+label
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
