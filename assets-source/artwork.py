"""Native place states. Light, runoff, search and damage follow each set's geometry."""
from random import Random
import numpy as np
from PIL import Image, ImageDraw

# Exposed opening, lower ledge(s), puddle (centre and radii), emergency light
# support, directional cast (source and receiving surface), plant root.
sets = {
 'C':  ((211,0,255,77), ((14,24,60),(122,84,67)), (109,135,58,7), (45,83), (246,32,116,126), (182,84)),
 'G':  ((1,2,51,102), ((0,48,51),(68,6,104)), (162,138,47,5), (139,129), (16,43,147,120), (43,103)),
 'H1': ((0,0,54,103), ((35,71,60),(152,71,68)), (129,126,91,10), (191,81), (16,42,128,114), (39,95)),
 'H2': ((68,0,201,98), ((69,64,46),(58,106,152)), (134,131,76,10), (88,103), (108,31,173,121), (80,103)),
 'H3': ((77,0,204,36), ((71,41,137),(179,94,37)), (115,129,99,10), (200,93), (155,18,89,121), (82,40)),
 'H4': ((83,0,143,30), ((82,31,64),(60,58,139),(35,95,160)), (133,130,95,9), (57,121), (96,12,145,119), (89,32)),
 'HP': ((60,0,193,58), ((59,59,61),(135,59,60)), (124,116,65,6), (179,95), (89,20,159,114), (75,52)),
 'R':  ((4,8,249,28), ((4,29,145),(182,29,65)), (141,127,77,12), (111,94), (52,18,139,119), (30,60)),
 'W':  ((0,0,255,143), ((27,84,11),(222,84,12),(40,120,177)), (139,132,109,8), (178,123), (12,20,128,109), (44,121)),
 'Z1': ((0,0,62,95), ((34,93,110),(170,73,24),(201,45,38)), (123,100,87,4), (74,87), (115,26,68,98), (42,93)),
 'Z2': ((72,28,109,73), ((71,74,40),), (83,117,49,9), (166,108), (94,44,68,133), (102,74)),
 'Z3': ((183,38,253,102), ((179,38,76),(35,93,141)), (112,128,84,11), (206,126), (216,52,98,128), (191,103)),
 'Z4': ((25,0,255,143), ((57,36,64),(133,61,120),(55,25,31)), (182,130,64,9), (151,116), (189,38,77,120), (226,109)),
}
# Projection on the wall or floor. The gaps between panes stay in shadow.
rays = {
    'C':(218,6,255,61,103,143,-37,143),
    'G':(0,17,52,2,231,122,117,143),
    'H1':(0,23,0,77,190,143,252,143),
    'H2':(72,16,126,6,230,141,96,143),
    'H3':(77,35,204,35,146,143,0,136),
    'H4':(86,31,147,31,191,143,18,143),
    'HP':(61,58,187,58,254,135,89,135),
    'R':(27,29,118,29,247,143,60,143),
    'W':(0,0,83,0,255,112,255,140),
    'Z1':(89,17,159,12,230,144,30,144),
    'Z2':(72,74,109,74,156,143,9,143),
    'Z3':(255,16,255,82,81,143,8,143),
    'Z4':(159,53,232,49,249,143,29,143),
}
shadows = {
    'C':[(77,84,87,84,56,88,39,87),(137,79,162,79,120,84,89,84)],
    'G':[(15,123,46,123,101,143,66,143),(53,121,79,121,150,143,118,143),(85,121,113,121,183,143,156,143)],
    'H1':[(67,115,111,114,179,130,130,133),(138,111,176,108,245,122,203,124)],
    'H2':[(120,102,161,103,222,127,191,129)],
    'H3':[(179,124,215,120,131,142,79,142),(24,122,17,122,0,133,0,143)],
    'H4':[(74,39,80,40,38,143,18,143),(151,39,158,39,216,143,197,143)],
    'HP':[(196,93,213,93,253,116,239,119),(219,92,235,92,255,101,255,112),(144,94,157,94,211,116,196,116)],
    'R':[(46,123,87,123,115,132,70,132),(201,89,228,89,248,95,216,95)],
    'W':[(22,123,35,122,108,134,88,135),(120,95,136,95,172,112,154,112)],
    'Z1':[(91,81,110,81,82,86,66,86),(135,82,151,82,179,85,159,86)],
    'Z2':[(151,113,181,111,255,122,254,137)],
    'Z3':[(184,44,189,44,128,143,110,143),(200,45,205,45,169,143,153,143)],
    'Z4':[(50,111,129,111,94,143,0,143,0,124)],
}

# Actual lights across the street, in transoms, or at a doorway.
lights = {
 'C':[(219,19),(228,33),(241,33),(235,54),(249,55)],
 'G':[(5,78),(12,78),(33,83),(40,83),(39,91)],
 'H1':[(11,26),(19,26),(40,39),(47,40)],
 'H2':[(74,53),(93,49),(103,58),(158,51),(174,40),(185,53),(195,49)],
 'H3':[(85,13),(100,13),(143,9),(169,13),(194,9)],
 'H4':[(91,21),(100,21),(127,18),(137,18)],
 'HP':[(65,45),(82,49),(112,44),(148,49),(161,42),(180,53)],
 'R':[(10,21),(15,21),(55,18),(94,24),(134,20),(185,19),(225,21)],
 'W':[(17,38),(230,42)],
 'Z1':[(82,52),(101,47),(136,33),(147,33),(157,55)],
 'Z2':[(76,61),(83,61),(96,57),(102,65)],
 'Z3':[(187,73),(199,73),(216,66),(242,55)],
 'Z4':[(36,78),(44,85),(144,74),(160,83),(197,67),(205,67),(214,78),(242,82)],
}
kinds=('damaged','dusk','night','power-out','rain','spring','summer','traces','wet','winter')
ink, dark, steel, silver, paper, gold = '#1b1924','#38313b','#646375','#a6a4ad','#dfc7a2','#ffc280'

def variant(base, place, kind):
    assert base.size==(256,144) and kind in kinds
    rng=Random(place+kind)
    aperture,ledges,(px,py,rx,ry),(fx,fy),(sx,sy,tx,ty),(gx,gy)=sets[place]
    left,top,right,bottom=aperture
    yy,xx=np.indices((144,256))
    rgb=np.asarray(base,dtype=float)
    original=rgb.copy()
    def mask(*xy):
        im=Image.new('1',base.size)
        ImageDraw.Draw(im).polygon(xy,1)
        return np.asarray(im)
    def pool(x,y,a,b):
        # Discrete falloff with an elliptical footprint on horizontal planes.
        dist=((xx-x)/a)**2+((yy-y)/b)**2
        return (np.maximum(0,12-np.floor(np.sqrt(dist)*12))[:,:,None]/12)**1.55
    # The torch beam falls on a different surface in each darkened room.
    torches={'G':(168,128,148,53),'H4':(59,119,127,55),
             'R':(97,107,175,82),'Z3':(196,125,108,72)}
    if kind=='power-out' and place in torches:
        x,y,spot_x,spot_y=torches[place]
        rgb=original*[.22,.29,.44]+[3,4,9]
        # The cone ends on the lit surface. Use the visible edges in order.
        footprint={'G':(164,125,108,49,136,25,188,57,171,125),
                   'H4':(56,115,86,52,129,42,169,58,62,120),
                   'R':(96,103,143,77,186,74,207,86,98,109),
                   'Z3':(193,125,82,66,121,55,135,77,197,120)}
        beam=mask(*footprint[place])
        rgb[beam]=original[beam]*[.44,.56,.69]+[10,15,21]
        rgb+=pool(spot_x,spot_y,52,25)*(original*[.83,.77,.62]+[65,62,42])
        rgb+=pool(x,y-2,21,9)*[44,56,65]
        if place=='G':
            rgb[mask(134,50,137,46,147,79,142,83)]*=.49
        if place=='H4':
            for j in (47,59,76,96):rgb[j+1:j+4,66:162]*=.64
        if place=='Z3':
            rgb[mask(96,57,108,75,111,89,101,89)]*=.58
    elif kind=='power-out':
        flame=fy-50 if place=='Z2' else fy-21
        aura=pool(fx,flame,64,55)**2
        rgb=rgb*[.17,.23,.36]+[2,4,10]
        rgb+=aura*(original*[.85,.53,.23]+[85,37,8])
        rgb+=pool(fx,fy,41,7)*[59,32,9]+pool(fx,flame,19,18)*[60,46,18]
    elif kind=='night':
        rgb=rgb*[.34,.42,.63]+[2,5,12]
        rgb+=pool(sx,sy,83,69)*[12,22,37]
        rgb[mask(*rays[place])]+=[6,12,17]
        for x,y in lights[place]:
            rgb+=pool(x,y,9,8)*[49,23,6]
    elif kind in ('summer','dusk','spring'):
        # Project window divisions between the near and far edges of the beam.
        x,y,u,v,a,b,i,j=rays[place]
        def point(t):
            return (round(x+(u-x)*t),round(y+(v-y)*t),round(i+(a-i)*t),round(j+(b-j)*t))
        def stripe(start,end):
            x,y,i,j=point(start);u,v,a,b=point(end)
            return mask(x,y,u,v,a,b,i,j)
        if kind=='dusk':
            rgb=original*[.81,.63,.69]+[7,2,9]
            beam=stripe(0,.18)|stripe(.22,.57)|stripe(.61,1)
            rgb[beam]=original[beam]*[1.16,.86,.66]+[42,13,6]
            rgb+=pool(sx,sy,105,75)*[55,23,8]
        elif kind=='summer':
            rgb=original*[1.08,1.03,.96]
            beam=stripe(.05,.42)|stripe(.46,.55)|stripe(.6,.95)
            rgb[beam]=rgb[beam]*1.16+[38,32,13]
        else:
            rgb=original+[7,12,6]+pool(sx,sy,138,102)*[31,33,16]
            rgb[stripe(.08,.29)|stripe(.32,.79)]+=[18,22,12]
    elif kind=='winter':
        rgb=rgb*[.84,.97,1.10]+[7,12,22]
        rgb+=pool(sx,sy,90,80)*[16,24,29]
    elif kind in ('rain','wet'):
        rgb=rgb*[.64,.77,.93]+[3,8,14]
    elif kind=='damaged':
        rgb=rgb*[.87,.78,.71]
    if kind in ('dusk','night','spring','summer'):
        for silhouette in shadows[place]:
            rgb[mask(*silhouette)]*=([.48,.45,.59] if kind=='dusk' else [.61,.62,.71])
    image=Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
    d=ImageDraw.Draw(image)
    def l(c,*xy,w=1):d.line(xy,c,width=w)
    def p(c,*xy):d.polygon(xy,c,outline=ink)
    def box(c,*xy):d.rectangle(xy,c,outline=ink)
    def oval(c,*xy):d.ellipse(xy,c,outline=ink)
    def dot(c,*xy):d.point(xy,c)
    def page(x,y,w,h):
        d.polygon((x+2,y+3,x+w+1,y,x+w+8,y+h,x+5,y+h+4),ink)
        p(paper,x,y,x+w,y-4,x+w+5,y+h-2,x+4,y+h+2)
        for j in range(2,h,3): l('#936d57',x+4+j//3,y+j,x+w-3,y+j-3)
        l('#fff3cf',x+2,y,x+w-1,y-3)
        p('#ba9676',x+w-1,y+h-1,x+w+3,y+h-6,x+w+5,y+h-2)
    def shards(x,y,radius):
        for _ in range(29):
            a,b=x+rng.randint(-radius,radius),y+rng.randint(-5,5)
            w=rng.randint(3,10)
            p(rng.choice([steel,'#946d5b','#695348']),a,b,a+w,b-2,a+w-3,b-w//2-2)
            l(silver,a+1,b-1,a+w-4,b-w//2-2)
    if kind=='power-out' and place in torches:
        x,y=torches[place][:2]
        s=1 if place in ('H4','R') else -1
        oval(ink,x-23,y,x+16,y+5)
        p('#445464',x,y-5,x-5*s,y-6,x-10*s,y-4,x-27*s,y-1,x-26*s,y+4,x-9*s,y+2,x-5*s,y+3,x,y+2)
        l(steel,x-8*s,y-3,x-25*s,y)
        l('#788c95',x-10*s,y-2,x-14*s,y-1,w=2)
        l(ink,x-6*s,y-6,x-5*s,y+2,w=2)
        oval('#e0edef',x-2,y-6,x+2,y+2)
        l('#fffad8',x,y-5,x,y,w=2)
    elif kind=='power-out':
        if place=='Z2':
            # Light the candle already on the sill.
            x,y=163,59
            l('#ffe0a9',155,76,155,100,151,106,w=2)
            l('#f1b56c',159,72,164,72)
        elif place in ('H1','W','Z4'):
            x,y=fx,fy-21
            oval(ink,x-14,fy-2,x+24,fy+2)
            d.arc((x-7,y-13,x+7,y+6),178,359,steel,2)
            box('#473238',x-9,y-7,x+9,fy-2)
            box('#ffb85b',x-7,y-5,x+7,fy-6)
            l('#fff3b0',x-3,y-3,x-3,fy-9,w=3)
            l('#b97642',x+4,y-4,x+4,fy-7,w=2)
            l(gold,x-8,fy-4,x+2,fy-4)
            l(ink,x-11,y-6,x+11,y-6,w=2)
            l('#d5975c',x-7,y-8,x+1,y-8)
            if place=='W':
                for j in range(84,123,7):l('#9e6f49',x-23,j,x-12,j)
                l('#f8b964',133,82,134,92,129,94)
                l('#a26747',137,76,147,69)
            elif place=='Z4':
                l('#ddaa71',114,103,123,100,129,96)
                l('#aa774f',118,90,128,86)
                l('#d7a161',133,66,156,75,173,84)
            else:
                l('#e3ad75',163,81,174,84,180,82)
                l('#bf8055',185,88,216,88)
        else:
            x,y=fx,fy-21
            oval(dark,x-10,fy-3,x+18,fy+2)
            box('#c38250',x-5,y+4,x+5,fy-1)
            l('#ffe6a7',x-4,fy-3,x-4,y+5,x+2,y+5,w=2)
            l('#89513a',x+3,y+7,x+3,fy-1,w=2)
            l('#fff1bd',x-1,y+4,x-1,y+10)
            l(ink,x,y,x,y+4)
            if place=='C':
                l('#e7b37a',23,81,41,81)
                l('#b17854',76,55,76,72)
                l('#e7b37a',78,66,78,71)
            elif place=='H2':
                l('#e6af73',118,94,126,84,129,85)
                l('#9e603d',65,106,99,106)
            elif place=='HP':
                l('#eeab60',157,52,157,80,152,87)
                l('#d49057',160,79,175,73)
                for j in (70,75,80,85,90):l('#e0a35e',197,j,202,j)
            elif place=='H3':
                l('#bc8352',183,95,199,92,210,92)
                l('#edb068',184,100,194,98)
            elif place=='Z1':
                l('#fcd39a',92,74,105,74,109,75)
                l('#c07f4b',92,76,98,81,105,81)
                l('#c58450',114,72,125,46)
        if place not in ('H1','W','Z4'):
            d.polygon((x-3,y,x+1,y-11,x+3,y-3,x+2,y+1,x-1,y+2),'#ffaf42')
            l('#fff9c7',x,y-5,x,y,w=3)
    elif kind=='night':
        if place in ('H1','W','R'):
            x,y,u={'H1':(62,62,193),'W':(44,116,204),'R':(101,60,128)}[place]
            l('#936649',x,y,u,y)
            l(gold,x+2,y,(x+u)//2,y)
        for x,y in lights[place]:
            d.rectangle((x,y,x+3,y+3),rng.choice((gold,'#d28555','#d9d6ab')))
            l('#614650',x+2,y,x+2,y+3)
            l('#192134',x-1,y+4,x+4,y+4)
        # Reflected pin lights and blue silhouette along the foreground.
        for x,y,w in ledges:
            for a in range(x,x+w-4,12):
                l('#74859f',a,y,a+rng.randint(2,7),y)
        if place in ('Z4','H2','HP','H4'):
            x=min(right-8,max(left+7,sx+10));y=top+7
            oval('#e2e1c8',x-4,y-4,x+4,y+4)
            d.ellipse((x-2,y-6,x+5,y+1),'#394561')
    elif kind=='dusk':
        for x,y,w in ledges:
            l('#dda071',x,y,x+w*2//3,y)
            l('#ffd7a0',x+4,y,x+w//4,y)
        for j in range(37):
            a=rng.randint(0,93)
            x=sx+(tx-sx)*a//100+rng.randint(-21,23)
            y=sy+(ty-sy)*a//100
            dot(rng.choice(('#d28f69','#efc191')),x,y)
    elif kind in ('rain','wet'):
        # Mirror the actual source above the puddle. A scalloped waterline,
        # horizontal shear and interrupted highlights break up the reflection.
        src=np.asarray(image).copy()
        for j in range(-ry,ry+1):
            span=int(rx*(1-(j/(ry+1))**2)**.5)
            a=max(0,px-span+rng.randrange(9))
            b=min(256,px+span-rng.randrange(9))
            if b<=a: continue
            row=py+j
            src_y=max(0,py-ry-(j+ry)*3)
            band=np.roll(src[src_y],rng.randint(-3,3),axis=0)[a:b]
            src[row,a:b]=(band*.70+np.array([12,21,32])).astype('uint8')
        image=Image.fromarray(src)
        d=ImageDraw.Draw(image)
        for i in range(44):
            x,y=px+rng.randint(-rx+10,rx-10),py+rng.randint(-ry,ry)
            l(rng.choice(['#a5b8c7','#6c8098','#35415a']),x,y,x+rng.randrange(3,16),y)
        for x,y,w in ledges:
            for _ in range(6):
                a=x+rng.randrange(w)
                b=y+rng.randint(3,17)
                l('#30405a',a,y+1,a,b,w=2)
                l('#8196ac',a-1,y+1,a-1,b-2)
                dot('#c2d4da',a,b)
        if kind=='rain':
            exposed=place in ('W','Z4')
            for _ in range(172 if exposed else 73):
                x,y=rng.randint(left+4,right),rng.randint(top,bottom)
                l(rng.choice(('#acbcc8','#637892','#859fba')),x,y,x-3,min(bottom,y+rng.randint(5,12)))
                if rng.random()<.3: dot('#dce9eb',x-3,y+1,x-3,y+2)
            for i in range(6):
                x,y=px+rng.randint(-rx+8,rx-8),py+rng.randint(-ry+2,ry-2)
                d.arc((x-8,y-2,x+8,y+2),4,171,'#b7ccdc')
                l(silver,x-2,y-3,x,y-1,x+2,y-4)
        else:
            # Follow the pipe, lock, spout and towel hems down to the water.
            leaks={'C':(80,87),'G':(9,51),'H1':(110,106),'H2':(166,104),'H3':(86,48),'H4':(92,58),
                   'HP':(94,65),'R':(203,87),'W':(129,93),'Z1':(181,71),'Z2':(93,75),'Z3':(135,91),'Z4':(122,70)}
            x,y=leaks[place]
            for i in range(9):
                a=x+rng.randrange(-10,11);b=rng.randint(y+3,max(y+3,py-ry))
                l('#364154',a,y,a,y+(b-y)//2,a+1,b,w=rng.randint(1,3))
                l('#8296a7',a-1,b-6,a-1,b)
                dot('#bcdae3',a,b)
            a=px-rx+16
            l('#293743',a,py-ry,a+18,py-ry-2,a+30,py-ry-2,a+42,py-ry,w=2)
            l('#a5b7c4',a+3,py-ry,a+17,py-ry-1)
    elif kind=='winter':
        # Flurries stay outside. Condensation catches the sash and obscures
        # distant detail on the cold side of the glass.
        frost={'C':((210,77,45),),'G':((0,48,51),(0,103,51)),
               'H3':((76,36,128),),'Z3':((183,39,69),),
               'R':tuple((x,28,14) for x in range(4,244,21) if x<145 or x>174)}
        if place in ('C','G','H2','H3','HP','R','Z2'):
            pane=mask(left,top,right,top,right,bottom,left,bottom)
            condensation=pool(left+3,bottom,52,45)+pool(right-2,bottom,47,32)
            mist=condensation*np.array([43,44,39])
            rgb[pane]+=mist[pane]
            image=Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
            d=ImageDraw.Draw(image)
            for a in range(left+3,right-1,5):
                if a-left<23 or right-a<27:
                    b=bottom-rng.randint(4,min(18,bottom-top))
                    l('#91aabc',a,b,a,min(b+6,bottom))
                    dot('#cee1e6',a-1,b+2)
        for x,y,w in frost.get(place,ledges):
            for i in range(0,w,3):
                h=rng.randint(2,5)
                d.rectangle((x+i,y-h,x+i+3,y),'#afc3d6')
                l('#e9eef1',x+i,y-h,x+i+3,y-h,w=2)
                if rng.randrange(6)==0:
                    l('#94acc7',x+i,y,x+i,y+rng.randint(3,10))
                    l('#e4f4f8',x+i+1,y,x+i+1,y+3)
        for _ in range(112):
            a=rng.randint(left,right);b=rng.randint(top,bottom)
            if place in ('Z4','W') or b<bottom-4:dot('#cfdfed',a,b,a+1,b)
        # Wind packs snow against the threshold, stair corners and parapet.
        drifts={'H1':((19,110,41),(120,126,22),(201,104,44)),
                'Z4':((28,120,36),(113,116,46),(189,111,66)),
                'W':((3,123,68),(156,124,43),(198,122,55)),
                'Z1':((37,95,37),(154,91,32),(209,90,42)),
                'H4':((39,95,22),(24,121,48),(181,121,32))}
        for a,b,w in drifts.get(place,()):
            h=1
            for i in range(w):
                h=max(1,min(h+rng.choice((-1,0,0,1)),7,i//2+1,(w-i)//2+1))
                l('#8a98ad',a+i,b-h,a+i,b+1)
                l('#c3d4df',a+i,b-h-1,a+i,b-h//2)
                if i%9<6:dot('#eff5f6',a+i,b-h-1)
        if place=='Z3':
            for a,b in ((54,91),(110,91),(141,90),(161,92)):
                l('#96aec9',a,b,a,b+9,w=2)
                l('#deeff3',a,b,a,b+5)
                d.arc((a-12,122,a+12,126),10,172,'#b6d3e0')
        for side in (-1,1):
            x=left+1 if side==1 else right-1
            for i in range(15):
                y=rng.randint(top,bottom)
                n=rng.randint(3,14)
                l('#c3d5dd',x,y,x+side*n,y-n//2)
                l('#94abc1',x+side*4,y-2,x+side*5,y-7)
    elif kind in ('spring','summer'):
        bloom=kind=='spring'
        branches={'G': (-1, 96, 43, 30), 'H1': (0, 29, 62, 6), 'H3': (74, 2, 128, 33), 'H4': (69, 2, 146, 28), 'HP': (70, 57, 98, 7), 'Z1': (1, 10, 85, 42), 'Z3': (248, 2, 185, 41), 'Z4': (255, 108, 215, 54)}
        # Windowsill pot, outdoor volunteer plant, or a branch beyond the pane.
        if place in branches:
            x,y,u,v=branches[place]
            for k in range(9):
                dx=x+(u-x)*k//9;dy=y+(v-y)*k//9
                nx=x+(u-x)*(k+1)//9;ny=y+(v-y)*(k+1)//9
                l('#413535',dx,dy,nx,ny,w=3 if k<4 else 2)
                l('#8a6e4f',dx,dy-1,nx,ny-1)
                for side in (-1,1):
                    bx=nx+side*rng.randrange(4,14);by=ny+rng.randrange(-14,5)
                    l('#524136',nx,ny,bx,by)
                    for _ in range(4 if kind=='summer' else 2):
                        g=bx+rng.randint(-5,5);h=by+rng.randint(-4,4)
                        d.polygon((bx,by,g-4,h,g-1,h-4,g+6,h-5,g+3,h),'#455642')
                        l('#83925d' if kind=='summer' else '#b0b576',g-2,h-2,g+4,h-4,w=2)
                    if kind=='spring' and (k+side)%3:
                        for dx,dy in ((-3,0),(0,-3),(3,-1),(1,2),(-2,2)):
                            d.ellipse((bx+dx-2,by+dy-2,bx+dx+2,by+dy+2),'#efc5aa' if dy<=0 else '#cc9480')
                        dot('#ffdf9c',bx,by)
        else:
            if place in ('C','H2','R','Z2'):
                oval(dark,gx-12,gy-2,gx+18,gy+2)
                p('#9d5544',gx-10,gy-14,gx+10,gy-14,gx+7,gy,gx-7,gy)
                l('#e49662',gx-7,gy-12,gx-5,gy-2,w=2)
                box('#b57352',gx-12,gy-16,gx+12,gy-12)
                gy-=16
            for j in range(5 if bloom else 8):
                a=gx+rng.randint(-27,27)
                b=gy-rng.randint(13,41)
                l('#3d4034',gx,gy,(a+gx)//2,gy-8,a,b,w=2)
                for k in range(2 if bloom else 4):
                    u,v=a+rng.randint(-4,4),b+rng.randint(-4,4)
                    l('#596640',a,b,u,v)
                    s=(-1)**k
                    d.polygon((u,v,u+s*3,v-6,u+s*11,v-8,u+s*8,v-2),rng.choice(('#617042','#728147','#46573b')))
                    l('#a5ae65',u,v,u+s*6,v-5)
                if bloom:
                    for x,y in ((a-3,b),(a,b-3),(a+3,b),(a,b+2)):
                        d.ellipse((x-2,y-2,x+2,y+2),rng.choice(('#e3a6a0','#fae2ce','#eebbb1')))
                    dot('#ffd789',a,b,a+1,b)
        if bloom:
            for _ in range(13):
                a=px+rng.randint(-rx,rx);b=py+rng.randint(-ry,ry)
                l('#eab8a3',a,b,a+2,b-1,w=2)
        elif place=='H3':
            # Louvered half-open basement window above the flood line.
            for j in (7,16,25):
                p('#535158',107,j,157,j,164,j+6,111,j+6)
                l('#b9aea1',109,j,155,j)
            l(ink,105,0,105,37,w=3)
            l(steel,165,2,165,35,w=2)
            l('#d59769',167,8,169,44,168,49)
            oval('#d7b67e',166,47,170,52)
        elif place=='R':
            # Tall caged floor fan beside the folded mats.
            oval(dark,169,72,231,77)
            l('#68626a',180,72,208,73,218,75,w=3)
            l(steel,195,68,195,46,w=4)
            oval(dark,177,19,213,55)
            for a in (35,125,215,305):
                d.pieslice((179,21,211,53),a,a+52,'#a68b72')
            for a in range(-12,13,4):
                h=int((16*16-a*a)**.5)
                l('#635959',195+a,37-h,195+a,37+h)
            d.ellipse((179,21,211,53),outline=silver)
            oval('#9c795e',191,33,199,41)
            l(ink,200,70,218,68,234,71,255,68)
        elif place in ('C','G'):
            x,y={'C':(39,80),'G':(216,122)}[place]
            oval(dark,x-15,y-3,x+23,y+1)
            box(steel,x-9,y-5,x+9,y-2)
            l(steel,x,y-5,x,y-18,w=4)
            oval(dark,x-15,y-38,x+15,y-8)
            for a in (15,135,255):
                d.pieslice((x-12,y-35,x+12,y-11),a,a+71,'#9eaba5')
            for r in (5,10,14):d.ellipse((x-r,y-23-r,x+r,y-23+r),outline=steel)
            l(silver,x-14,y-23,x+14,y-23)
            l(silver,x,y-37,x,y-9)
            oval(paper,x-3,y-26,x+3,y-20)
        elif place in ('HP','H2','Z2','H4','Z3'):
            x=right-2; a=x-(right-left)//4
            l(ink,x,top,a,top+7,a,bottom-4,x,bottom,w=5)
            l('#907964',x,top,a,top+7,a,bottom-4,x,bottom,w=3)
            l(silver,a+1,top+7,a+1,bottom-4)
            l('#c9b6a1',a+5,top+12,x-4,top+7)
            l(ink,a+2,(top+bottom)//2,a+5,(top+bottom)//2,w=3)
    else:
        disturb(image,place,kind=='damaged',rng,page,shards)
    return image


def disturb(image,place,broken,rng,page,shards):
    """Different physical failure and search action at each focal point."""
    d=ImageDraw.Draw(image)
    def l(c,*xy,w=1):d.line(xy,c,width=w)
    def p(c,*xy):d.polygon(xy,c,outline=ink)
    def box(c,*xy):d.rectangle(xy,c,outline=ink)
    def oval(c,*xy):d.ellipse(xy,c,outline=ink)
    def shift(rect,x,y,angle=0,back=dark):
        a,b,c,e=rect
        part=image.crop(rect)
        # Continue scan lines from the exposed wall beside the prop.
        for j in range(b,e):
            colour=image.getpixel((max(0,a-3),j))
            if place in ('G','C','Z1','R') and a>0:
                l(colour,a,j,c-1,j)
            else:
                l(back,a,j,c-1,j)
        tile=part.convert('RGBA').rotate(angle,expand=True,resample=Image.Resampling.NEAREST)
        image.paste(tile,(x,y),tile)
    def drawer(x,y,w,h):
        box(ink,x,y,x+w,y+h)
        p('#594340',x,y,x+w,y,x+w-10,y+9,x-9,y+9)
        for a in range(x+4,x+w-8,8):l('#bc9876',a,y+4,a-4,y+8,w=3)
        box('#855f50',x-10,y+8,x+w-10,y+h+8)
        l('#b8926e',x-8,y+9,x+w-13,y+9)
        box(steel,x+w//2-16,y+11,x+w//2-3,y+14)
    if broken:
        a,b,x,y={'C':(12,4,111,129),'G':(191,9,165,132),'H1':(127,1,100,127),
          'H2':(185,0,132,129),'H3':(52,8,175,131),'H4':(207,42,129,115),
          'HP':(14,5,132,117),'R':(141,37,145,115),'W':(24,35,113,129),
          'Z1':(39,27,130,99),'Z2':(121,5,85,119),'Z3':(183,5,167,129),'Z4':(34,27,91,124)}[place]
        for s in (-1,1):
            u,v=a,b
            for i in range(9):
                q,r=u+rng.randint(-5,9)*s,v+rng.randint(3,9)
                l('#b39278',u+1,v,q+1,r)
                l(ink,u,v,q,r,w=2 if i<3 else 1)
                if i in (2,6):l(ink,q,r,q-12*s,r+5,q-16*s,r+4)
                u,v=q,r
        if place=='C':
            shift((35,78,86,89),26,76,-22,ink)
            shift((135,49,162,81),132,95,-68)
            l(steel,31,82,72,102,91,88,w=2)
        elif place=='G':
            shift((138,15,168,80),130,13,-24)
            shift((49,104,82,143),44,107,69)
            l(ink,77,132,102,123,111,130,w=3)
        elif place=='H1':
            p(ink,58,0,75,0,82,11,71,25,77,41,59,63,53,41)
            l(steel,71,4,68,23,62,30,56,54,w=3)
            p('#675557',58,68,100,68,111,83,74,79)
        elif place=='H2':
            p(ink,163,4,178,22,173,30,190,37,183,55,165,50,156,65,145,49,149,30,141,23)
            for a,b in [(154,30),(170,25),(160,48)]:l(silver,a,b,a+14,b+12,a+17,b+19)
            l(dark,195,0,187,39,178,54,196,100,w=5)
        elif place=='H3':
            shift((174,88,220,123),180,88,-22)
            p('#523f38',70,73,98,74,102,82,91,94,97,109,78,112,65,104)
            p(paper,70,73,82,78,84,98,76,107,70,92)
            l(ink,140,103,143,112,155,117,159,127,w=3)
        elif place=='H4':
            p(ink,45,98,84,90,107,95,125,109,116,117,54,119)
            p(steel,47,93,102,99,108,108,67,107)
            l(silver,49,93,99,99)
            l(ink,163,74,207,81,213,97,245,112,w=4)
        elif place=='HP':
            shift((1,1,50,43),1,1,-16)
            p(ink,226,104,250,97,242,111,251,115,230,122,215,117)
            p(silver,216,101,233,105,227,114,217,110)
            l(steel,242,120,250,108,252,117,w=3)
        elif place=='R':
            shift((150,16,182,47),158,21,-35)
            p(ink,86,93,103,81,149,86,163,107,129,110)
            for a in (89,104,118,136):
                p('#92664e',a,100,a+16,78,a+22,82,a+10,103)
                l(paper,a,99,a+16,78)
        elif place=='W':
            for a,b in ((55,91),(61,98),(48,105),(59,112)):
                p(ink,a,b,108,b-9,127,b+5,a+18,b+6)
                l(steel,a,b,108,b-9,123,b,w=2)
            l(ink,127,3,126,63,139,84,136,121,w=4)
        elif place=='Z1':
            shift((199,45,242,89),195,54,65)
            p(ink,88,94,127,93,143,107,137,119,114,112,99,115)
            for a in (94,116,133):l(steel,a,99,a+6,111,a+23,111,w=3)
        elif place=='Z2':
            shift((30,31,48,96),16,36,-15)
            p(ink,108,10,137,10,152,17,138,21,127,25,117,19)
            l(ink,131,18,131,43,122,52,127,64,w=2)
            l(steel,134,18,135,43,126,51)
        elif place=='Z3':
            shift((128,27,181,94),121,41,-20)
            l(ink,118,23,156,41,184,36,229,11,w=2)
            l(silver,127,29,153,40)
        elif place=='Z4':
            shift((68,22,110,35),64,17,19)
            p(ink,55,58,87,62,81,74,66,72,57,93,53,90)
            l(silver,56,59,83,63,68,69,57,91)
            for a in range(54,66,3):l('#8097ad',a,80,a-11,101,a-16,120)
        shards(x,y,39)
    else:
        if place=='C':
            drawer(183,118,65,15)
            shift((135,49,163,81),106,45,-8)
            l(steel,136,80,167,80)
            box('#735944',140,81,158,85)
            page(131,126,13,12)
        elif place=='G':
            # The impression under the removed sheet stops at the board frame.
            d.rectangle((167,54,202,90),'#534344')
            d.rectangle((167,91,202,96),'#684e49')
            d.rectangle((167,97,202,105),'#423e49')
            l('#a57e60',167,93,202,93)
            l(ink,167,96,202,96)
            box('#ceb396',174,53,206,71)
            for j in (55,59,63,67):l('#a08366',177,j,201,j)
            for a in (172,185):l('#805e51',a,77,a+4,76)
            page(165,116,39,17)
            page(131,129,28,9)
            l('#ac6652',135,130,156,127,w=2)
        elif place=='H1':
            # Leave the rear shoe in place. Pull the nearer one out of the pair.
            oval('#35313b',128,104,174,115)
            p('#8d6550',134,107,149,98,158,89,174,92,173,106,148,112)
            l('#bca992',134,109,147,111,173,105,w=2)
            for a in range(145,158,4):l(paper,a,100-(a-145)//2,a+6,102-(a-145)//2)
            l('#836755',166,103,181,105,193,117,190,123,w=2)
            l(paper,86,91,105,98,119,96,131,102)
            l(ink,130,104,124,113,130,117,149,119,156,126,w=3)
            l('#c3ac93',130,102,124,112,130,115,150,118,156,124)
        elif place=='H2':
            # Unfold the note towards the latch, leaving the skyline intact.
            p('#b19985',74,101,89,85,108,87,126,78,139,96,125,106,94,108)
            p(paper,74,100,88,84,106,87,99,103)
            p('#f0d9b5',101,103,108,87,125,78,121,95)
            for j in (0,4,8):
                l('#926e58',86-j//2,89+j,100-j//2,91+j)
                l('#a1846b',111-j//2,89+j,121-j//2,84+j)
            l('#eedabf',74,101,99,104,121,96)
        elif place=='H3':
            p(ink,174,97,190,85,218,86,206,99)
            p('#ba9473',175,97,159,91,171,81,191,85)
            p('#92735f',206,99,218,86,232,98,220,108)
            page(174,118,23,10)
            l('#704939',174,98,152,112,157,120,142,128,137,126,w=3)
            l('#c49769',173,98,151,112,156,120,142,127,137,125)
            oval('#9f744d',122,119,141,129)
            oval(dark,126,121,137,125)
        elif place=='H4':
            page(168,111,26,9)
            page(110,65,16,6)
            page(71,86,20,8)
        elif place=='HP':
            drawer(170,131,79,10)
            p(ink,4,0,49,0,49,41,4,41)
            for a in (9,21,33):box('#837675',a,23,a+8,40)
            p('#745249',0,0,23,5,23,51,0,42)
            l('#cf9f78',21,7,21,47)
            box(steel,16,27,19,38)
            # A spoon and a pair of chopsticks left across the basin.
            oval(ink,64,116,80,123)
            l(ink,78,120,111,112,w=4)
            oval(steel,63,114,79,121)
            l(silver,65,117,70,115,76,116)
            l(silver,78,118,110,110,w=2)
            for j in (0,4):l('#cba47e',84,124+j,124,118+j,w=2)
        elif place=='R':
            shift((44,103,92,125),47,102,-14,'#674534')
            p('#9f866d',149,100,184,94,205,105,173,112)
            l(paper,153,101,176,108,197,103)
            page(98,103,29,13)
            l('#ac6652',102,104,124,101,w=2)
        elif place=='W':
            p('#826647',15,109,54,107,69,118,65,137,21,138)
            p(ink,16,110,48,104,66,114,32,121)
            p('#be986e',16,110,6,105,32,100,48,104)
            p('#ba936f',31,121,66,114,76,122,42,128)
            page(158,124,22,12)
            l('#ac6652',162,125,177,122,w=2)
        elif place=='Z1':
            shift((93,71,115,84),72,71,0,'#9c795a')
            oval(ink,198,42,243,52)
            d.arc((198,42,243,52),0,180,'#a88160',2)
            oval(ink,200,82,250,91)
            oval('#694838',198,78,245,88)
            oval('#90604c',198,76,245,84)
            l(gold,203,78,226,77)
            box('#594034',216,73,226,78)
            for _ in range(53):
                i=rng.randrange(37)
                a=193-i; b=86+i//6+rng.randint(-2,3)
                l('#62483a',a,b+1,a+2,b+1)
                l(rng.choice((paper,'#a68961','#ebd9b6')),a,b,a+1,b)
        elif place=='Z2':
            p(ink,30,22,52,30,52,88,30,104)
            p('#493d40',30,22,41,28,41,104,30,107)
            l(silver,39,30,39,99)
            oval(gold,35,61,38,64)
            # A key ring catches the light from the open door.
            oval(ink,102,121,137,129)
            d.ellipse((100,116,117,125),outline=silver,width=2)
            for a,b in ((132,117),(129,126)):
                l('#af855c',114,121,a,b,w=3)
                l(gold,114,120,a,b-1)
                l(paper,a-4,b,a-4,b+2,a,b+1,w=2)
        elif place=='Z3':
            p(dark,37,70,66,92,85,100,35,98)
            p(steel,39,70,83,86,71,90,49,89)
            l(silver,39,74,69,87,81,86)
            box('#ae7851',55,110,66,113)
            for a,b in ((141,118),(167,127)):
                l(ink,a,b+3,a+15,b-2,w=6)
                l('#ab774c',a,b,a+15,b-4,w=4)
                l(paper,a,b-1,a+15,b-5)
                l(steel,a+7,b-4,a+9,b,w=2)
        elif place=='Z4':
            oval(ink,70,22,108,34)
            d.arc((70,22,108,34),0,180,silver,2)
            oval(ink,130,101,174,111)
            oval('#484757',126,97,166,108)
            oval(steel,126,94,166,104)
            l(silver,131,97,148,96,157,97)
            l(ink,140,99,140,94,152,94,152,98,w=2)
            for i in (0,3,6):d.ellipse((183+i,109+i,232-i,129-i),outline='#bb9c7e',width=2)
            # Spanner left next to the hose coupling.
            l(ink,142,135,176,123,w=7)
            l(steel,141,133,172,122,w=5)
            l(silver,141,131,171,120)
            oval(steel,135,129,146,137)
            oval(dark,138,131,143,135)
            p(silver,166,123,167,116,175,113,172,118,176,121,182,118,180,125,172,127)
        # Toe, heel and tread on individual landing points. The route on
        # the stairs skips the risers, and the hall prints recede in depth.
        tracks={
            'H1':((62,135),(78,125),(100,131)),
            'H3':((29,134),(54,124),(75,131),(99,122)),
            'H4':((89,135),(102,112),(96,90),(104,67),(99,51)),
            'R': ((217,140),(194,125),(179,127),(158,115),(143,115),(127,101)),
            'W': ((97,139),(121,131),(134,136),(147,127)),
            'Z2':((64,137),(83,121),(76,108),(90,97),(85,87)),
            'Z3':((62,125),(89,117),(104,122),(125,114)),
            'Z4':((70,139),(94,128),(114,134),(124,124)),
        }
        for j,(a,b) in enumerate(tracks.get(place,())):
            k=4-j//2 if place in ('H4','Z2','R') else 3
            if place in ('H4','Z2'):
                s=1 if j%2 else -1
                d.polygon((a-k,b-1,a-k+s,b-k-2,a+2*s,b-2*k,
                           a+k+s,b-k-2,a+k,b-1,a,b+1),'#312c33')
                l('#655045',a-k+1,b-k,a,b-k+1,a+k-1,b-k-1)
                l('#806253',a-k+1,b-2,a,b-1,a+k-1,b-2)
                l('#332e34',a-k+1,b+3,a+k-1,b+3,w=k-1)
                l('#695449',a-k+2,b+2,a+k-2,b+2)
            else:
                s=-1 if place=='R' else 1
                d.polygon((a,b,a+2*s,b-k,a+3*k*s,b-k-1,a+4*k*s,b-2,
                           a+3*k*s,b,a+4*s,b+1),'#382f32')
                l('#352d32',a-7*s,b+2,a-3*s,b+1,w=3)
                for t in (2,5,8):
                    l('#786153',a+t*s,b,a+(t+1)*s,b-k)
                l('#655045',a-6*s,b+1,a-4*s,b)
