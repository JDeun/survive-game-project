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
import artwork

ROOT = Path('prototype/assets')
SEED = 'til-art-b-v1'
VERIFY = '--verify' in sys.argv
rows = []
old = json.loads(Path('assets-source/lineage.json').read_text())
inventory = [row['path'] for row in old if row.get('category') in {
    'reference','places','people','items','sprites','symbols','endings','lighting','overlays','portraits','action'
}]

def rng(path):
    return Random(SEED + '/' + str(path))

def write(path, data, recipe, inputs=(), seed=None):
    path = Path(path)
    if VERIFY:
        assert path.read_bytes() == data, path
    else:
        path.write_bytes(data)
    rows.append(dict(path=str(path), sha256=sha256(data).hexdigest(), method=recipe,
                     seed=seed, inputs=list(map(str,inputs))))

def png(path, image, recipe, inputs=(), seed=None, size=None, colors=None):
    if size: image = image.resize(size, Image.Resampling.NEAREST)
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
cloth = ['#536373','#514748','#745648','#723e52','#655243','#84725b','#4f716d','#353b44',
         '#916848','#606068','#978352','#4d5d6e','#575c41','#6d5948','#644957','#35343a',
         '#a89980','#47556a','#60495e','#987951','#46594d','#4d4742','#855744','#7b8e9b','#60424f']

def portrait(path):
    stem = path.stem
    variant = int(stem[1:])-1 if stem.startswith('N') else 9+(int(stem[1])-1)*4+int(stem[-1])-1 if stem.startswith('B') else 2
    random = rng(path)
    image = Image.new('RGB',(64,64),'#35383a')
    d = ImageDraw.Draw(image)
    d.rectangle((2,2,61,61),fill='#444445')
    d.polygon([(2,48),(34,25),(61,21),(61,61),(2,61)],fill='#3b3b3c')
    for _ in range(50):
        x,y=random.randrange(4,60),random.randrange(4,60)
        d.line((x,y,x+random.randrange(1,4),y), fill='#40403e')
    x=31+random.randint(-3,3); y=18+random.randint(-2,3)
    anonymous=stem.startswith('anon')
    hair=('#333033','#352d2b','#6f6963','#493933')[variant%4 if stem!='P' else 0]
    skin=random.choice(('#aa7e64','#ae856e','#b99072','#bd927a','#a2775f'))
    coat=cloth[variant]
    w=random.randrange(8,12)
    d.polygon([(5,63),(10,48),(x-8,42),(x+7,42),(53,50),(60,63)],fill=ink)
    d.polygon([(8,63),(13,50),(x-8,43),(x+7,43),(51,51),(57,63)],fill=coat)
    d.polygon([(x-7,36),(x+6,36),(x+6,45),(x,51),(x-7,46)],fill='#80624f')
    d.polygon([(x-w-2,y+6),(x-w+1,y-4),(x-3,y-8),(x+6,y-8),(x+w,y-1),
               (x+w+2,y+18),(x+4,y+25),(x-w,y+23)],fill=hair)
    if anonymous:
        n=int(stem[-1])
        d.polygon([(x-10,y-2),(x-4,y-10),(x+6,y-9),(x+12,y+4),
                   (x+9,y+20),(x+n,y+24),(x-9,y+21)],fill=['#25282a','#343033','#514946'][n-1])
        if n==3:d.line((x-10,y+3,x,y-7,x+10,y+2,x+11,y+19),fill=steel,width=2)
        return image
    d.polygon([(x-w+2,y+5),(x-2,y),(x+w-2,y+3),(x+w-1,y+14),(x+6,y+22),
               (x-2,y+23),(x-w+1,y+16)],fill=skin)
    d.polygon([(x+2,y+5),(x+w-2,y+4),(x+w-1,y+14),(x+5,y+21),(x+1,y+20)],fill='#946b57')
    # Stepped color clusters on the face remain distinct at 1x.
    d.polygon([(x-w+2,y+13),(x-w+5,y+16),(x-5,y+20),(x-2,y+22),(x-7,y+20),(x-w+2,y+17)],fill='#43322b')
    d.polygon([(x-5,y+4),(x+1,y+3),(x+2,y+7),(x-5,y+7)],fill='#dcaf91')
    d.line((x-6,y+12,x-3,y+12,x-3,y+14),fill='#c69b7d',width=2)
    d.line((x+3,y+20,x+6,y+17),fill='#755446',width=2)
    d.line((x-6,y+8,x-2,y+8),fill=ink,width=2);d.line((x+3,y+8,x+6,y+8),fill=ink,width=2)
    d.line((x,y+9,x-1,y+15,x+1,y+15),fill='#805b4c')
    d.line((x-3,y+18,x+3,y+18),fill='#694841')
    d.polygon([(x-w,y+5),(x-w,y-3),(x-3,y-7),(x+w-1,y-5),(x+w-1,y+3),(x-3,y+1)],fill=hair)
    if stem in ('N02','N04','N06','B1_4','B2_2','B3_2','B3_4','B4_2','B4_3'):
        d.polygon([(x-w-2,y+1),(x-w+1,y-3),(x-5,y+5),(x-6,y+23),(x-w-4,y+27)],fill=hair)
    if stem in ('N03','B2_3'):
        for dx in [-7,2]: d.rectangle((x+dx,y+6,x+dx+6,y+11),outline=ink)
        d.line((x-1,y+8,x+2,y+8),fill=ink)
    if stem=='N08':
        d.polygon([(x-w-1,y),(x-6,y-8),(x+5,y-8),(x+w,y-1),(x+w+5,y+2),(x-w,y+2)],fill=ink)
    if stem in ('B1_3','B4_4'):
        d.line((x-4,y+17,x+4,y+17),fill=hair,width=2)
    if stem=='N09':
        d.ellipse((17,52,44,61),fill=warm);d.ellipse((18,51,43,57),fill=ink)
        d.rectangle((17,54,20,58),fill=skin);d.rectangle((40,54,44,58),fill=skin)
    d.line((12,55,16,50,x-7,45),fill=steel)
    skin_colors={skin,'#946b57','#43322b','#dcaf91','#c69b7d','#755446'}
    pixels=[pixel for pixel in image.get_flattened_data() if '#%02x%02x%02x'%pixel in skin_colors]
    def luminance(pixel):
        def linear(v):
            n=v/255
            return n/12.92 if n<=0.04045 else ((n+0.055)/1.055)**2.4
        return sum(k*linear(v) for k,v in zip((0.2126,0.7152,0.0722),pixel))
    luminances=sorted(map(luminance,pixels))
    assert len(set(pixels))>=6 and (luminances[int(len(pixels)*.99)]+.05)/(luminances[int(len(pixels)*.01)]+.05)>=5,path
    return image

item_colors = {'water':blue,'food':warm,'aid':red,'cell':'#afa060','blanket':steel,'dressing':'#cbc4ae',
    'scissors':steel,'coat':'#625345','radio':steel,'light':'#3e4544','flask':green,'gloves':red,
    'mat':green,'daypack':steel,'canned-food':steel,'foldable-water-container':blue,'duffle-bag':'#4a5769',
    'paper-record':warm,'produce':green,'cooked-food':warm,'pouch':'#a49458','snack':red,
    'hiking-backpack':red,'winter-parka':green,'refrigerated-food':blue}

def icon(name, item=True):
    image=Image.new('RGBA',(32,32))
    d=ImageDraw.Draw(image)
    c=item_colors.get(name,warm) if item else line
    def poly(points, color=c): d.polygon(points,fill=color,outline=ink)
    def rect(coords,color=c): d.rectangle(coords,fill=color,outline=ink)
    def stroke(points,color=ink,w=2): d.line(points,fill=color,width=w)
    def ellipse(coords,color=c): d.ellipse(coords,fill=color,outline=ink)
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
            if point: part.append(point)
            else:
                if part:stroke(part,ink,5);stroke(part,line,2)
                part=[]
    return image

def vehicle(name):
    image=Image.new('RGBA',(64,32));d=ImageDraw.Draw(image)
    for x in (13,50):
        d.ellipse((x-6,18,x+6,30),fill=ink)
        d.ellipse((x-3,21,x+3,27),fill=steel)
    shapes={'car':[(3,18),(11,15),(21,8),(38,8),(49,14),(60,17),(60,24),(4,24)],
        'bus':[(3,6),(54,6),(61,11),(61,25),(3,25)],
        'relief-truck':[(2,5),(39,5),(39,11),(52,11),(61,17),(61,25),(2,25)],
        'cart':[(15,13),(47,13),(54,23),(10,23),(3,14),(8,13)]}
    if name in shapes:
        d.polygon(shapes[name],fill=warm if name=='relief-truck' else steel,outline=ink)
        if name in ('car','bus','relief-truck'):
            for x in ([24,34] if name=='car' else [9,19,29,39,49] if name=='bus' else [46]):
                d.rectangle((x,11 if name!='relief-truck' else 14,x+7,15 if name!='relief-truck' else 17),fill=shadow)
        d.line((6,21,57,21),fill='#51473c')
    else:
        d.line((13,24,23,12,37,23,13,24,23,12,45,12,50,24),fill=warm,width=2)
        d.line((45,12,43,7,48,7),fill=steel,width=2)
        d.line((20,10,26,10),fill=ink,width=3)
        if name=='motorcycle':d.polygon([(20,10),(43,10),(39,20),(22,20)],fill=red,outline=ink)
    return image

def ending(name, scenes):
    base=scenes[{'ending-dead':'Z3','ending-abandoned':'Z1','ending-survived':'HP',
                 'ending-survived-in-transit':'title'}[name]].copy()
    base=ImageEnhance.Brightness(base).enhance(.62 if name=='ending-dead' else 1.18 if name.startswith('ending-survived') else .83)
    d=ImageDraw.Draw(base)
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
        scenes={f.stem:Image.open(f).convert('RGB') for f in Path(temporary).glob('*.png')}
    for name,image in sorted(scenes.items()):
        path=ROOT/'places'/f'{name}.png'
        png(path,image,'historical-project-vector-to-dot',[scene_source,render],colors=64)
    for file in sorted(inventory,key=lambda p: ('/people-' in p,p)):
        path=Path(file);kind=path.parent.name
        inputs=[]
        recipe='project-dot'
        seed=None
        if kind=='places': continue
        if kind=='assets':
            record='experiments/u151-review/assets-generation.json'
            upstream=json.loads(Path(record).read_text())
            ref=next(r for r in upstream['files'] if r['path']==file)
            parent=Path('experiments/u151-review/assets/style-a.png')
            assert sha256(parent.read_bytes()).hexdigest()==upstream['files'][0]['sha256']
            assert sha256(path.read_bytes()).hexdigest()==ref['sha256']
            write(path,path.read_bytes(),'recorded-imagegen-edit',[record,parent]);continue
        if kind=='audio':
            write(path,sound(path),'project-sample-free-foley',seed=SEED+'/'+str(path));continue
        if kind=='people':
            fn=portrait(path);size=(128,128);colors=None;seed=SEED+'/'+str(path)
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
            fn=vehicle(path.stem);size=(128,64);colors=None
        else:
            name=path.stem.split('-',2)[-1] if kind=='glyphs' else path.stem.removeprefix('marker-')
            fn=icon(name,kind=='items');size=(32,32) if kind=='glyphs' else (64,64);colors=None
        png(path,fn,recipe,inputs,seed,size,colors)
    assert len(rows)==len({r['path'] for r in rows})==267
    data=(json.dumps(sorted(rows,key=lambda r:r['path']),ensure_ascii=False,indent=2)+'\n').encode()
    target=Path('assets-source/rebuild-record.json')
    if VERIFY:assert target.read_bytes()==data
    else:target.write_bytes(data)
    print('267 lineages: 266 reproducible outputs, one hash-pinned ImageGen edit')

if __name__=='__main__':
    main()
