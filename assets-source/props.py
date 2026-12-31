"""Inventory and transport drawings on their display grids. No glyph scaling."""
from PIL import Image, ImageDraw

ink, dark, metal, silver, white = '#1c1c26','#38313b','#696470','#a49d97','#e9d6b9'
ochre, rust, red, blue, glass = '#d9a66c','#824238','#bb6146','#506781','#92b4bb'
colors = {
    'water':'#7c9eb0','food':'#b9885a','aid':'#b75342','cell':'#d0a24e','blanket':'#847b7c',
    'dressing':'#cabfa6','scissors':'#858991','coat':'#816250','radio':'#756f6f','light':'#535566',
    'flask':'#727d5a','gloves':'#b35841','mat':'#788164','daypack':'#656777','canned-food':'#9a9391',
    'foldable-water-container':'#7396a6','duffle-bag':'#4e607c','paper-record':'#bd956c','produce':'#82925b',
    'cooked-food':'#b49e87','pouch':'#c6964b','snack':'#b05c43','hiking-backpack':'#a44e44',
    'winter-parka':'#66775a','refrigerated-food':'#8a9da4',
}

class Canvas:
    def __init__(self,width):
        self.image=Image.new('RGBA',(width,64))
        self.d=ImageDraw.Draw(self.image)

    def box(self,c,*xy,r=0):
        self.d.rounded_rectangle(xy,r,fill=c,outline=ink)

    def fill(self,c,*xy):
        self.d.rectangle(xy,fill=c)

    def shape(self,c,*xy):
        self.d.polygon(xy,fill=c,outline=ink)

    def plane(self,c,*xy):
        self.d.polygon(xy,fill=c)

    def line(self,c,*xy,w=1):
        self.d.line(xy,fill=c,width=w)

    def oval(self,c,*xy):
        self.d.ellipse(xy,fill=c,outline=ink)

def ground(a):
    # Project the opaque footprint onto the last scan lines, under the sprite.
    shadow=Image.new('RGBA',a.image.size)
    d=ImageDraw.Draw(shadow)
    left,_,right,bottom=a.image.getbbox()
    if a.image.width==128:
        d.ellipse((left+6,57,min(127,right+5),62),(12,12,20,146))
        for x in range(128):
            if a.image.getpixel((x,59))[3]:
                d.line((x-2,60,x+6,60),ink,width=2)
    else:
        # Project from actual contact points (two cuffs, scissor grips, tilted torch).
        columns=[x for x in range(left,right)
                 if any(a.image.getpixel((x,y))[3] for y in range(bottom-4,bottom))]
        for x in columns:
            d.line((x,bottom-1,min(x+8,63),bottom),ink,width=2)
        d.ellipse((min(columns),bottom-3,min(63,max(columns)+11),bottom+2),(12,12,20,175))
    shadow.alpha_composite(a.image)
    a.image=shadow
    return shadow


def item(name):
    a=Canvas(64)
    b,f,p,t,l,o=a.box,a.fill,a.shape,a.plane,a.line,a.oval
    mid=colors[name]
    def tint(delta):
        return '#%02x%02x%02x'%tuple(min(255,max(0,v+delta)) for v in bytes.fromhex(mid[1:]))
    deep,shade,lit,shine=[tint(n) for n in (-59,-29,24,49)]
    if name in ('water','flask','foldable-water-container'):
        wide=name.startswith('foldable')
        x=11 if wide else 17 if name=='flask' else 20
        p(shade,x,23,25,14,25,10,38,10,38,14,63-x,23,63-x,55,59-x,59,x+4,59,x,56)
        t(mid,x+1,23,27,15,35,15,56-x,24,56-x,55,x+2,55)
        t(lit,x+3,25,28,16,30,16,x+9,25,x+8,54,x+3,54)
        l(white,x+4,34,x+4,24,27,17,w=2)
        l(deep,60-x,25,60-x,53,57-x,56,w=2)
        b(blue if name=='water' else deep,23,5,40,14,r=2)
        for i in range(25,40,3):l(silver,i,7,i,11)
        l(ink,24,16,38,16)
        if name=='water':
            for y in (26,30,45,49,53):
                l(shade,21,y,26,y+1,39,y+1,42,y)
                l(shine,23,y+1,25,y+2,31,y+2)
            b(blue,20,32,43,43)
            t(glass,21,41,26,37,29,39,34,35,42,40,42,42,21,42)
            l(white,22,34,36,34)
        elif wide:
            for y in (27,33,39,45,51):
                p(mid,x-2,y,x,y-2,50,y-2,54,y,50,y+3,x,y+3)
                l(lit,12,y-1,45,y-1)
                l(shine,16,y,23,y)
                l(deep,45,y+1,50,y+1)
            l(deep,16,22,13,14,18,10,22,10,w=3)
        else:
            o(deep,37,4,49,17)
            a.d.ellipse((40,7,46,14),fill=(0,0,0,0),outline=ink)
            b(shade,17,30,46,42)
            l(lit,20,31,39,31)
            for i in range(21,43,4):l(deep,i,34,i+1,38)
    elif name in ('daypack','hiking-backpack','duffle-bag','pouch','aid'):
        tall=name=='hiking-backpack'
        pack=tall or name=='daypack'
        x,y=(14,10 if tall else 15) if pack else (6,21 if name!='pouch' else 26)
        if name!='pouch':
            b(dark,23,y-9,40,y+6,r=4)
            a.d.rounded_rectangle((27,y-5,36,y+2),2,fill=(0,0,0,0))
            l(silver,25,y-7,36,y-7)
        if pack:
            for left in (8,43):
                b(deep,left,24,left+12,52,r=4)
                l(lit,left+2,30,left+2,45,left+5,49)
                b(shade,left-1,35,left+11,48,r=3)
                l(shine,left+1,37,left+9,37)
        b(deep,x,y,63-x,56,r=8)
        b(mid,x+1,y+1,56-x,53,r=7)
        l(lit,x+3,46,x+3,y+8,x+7,y+4,49-x,y+4,w=2)
        l(shade,49-x,y+5,53-x,y+9,53-x,47,49-x,51,w=3)
        l(ink,x+3,y+10,54-x,y+10,58-x,y+14)
        l(shine,x+6,y+9,46-x,y+9)
        l(silver,x+9,y+10,x+8,y+15,w=2)
        if pack:
            b(shade,17,33,41,51,r=4)
            f(mid,19,35,38,46)
            l(ink,18,38,39,38)
            l(lit,19,37,35,37)
            b(ochre,26,41,32,45)
            for i in (21,36):
                l(dark,i,13 if tall else 26,i,34,w=3)
                b(silver,i-2,28,i+2,32)
                l(ink,i-1,30,i+1,30)
            if tall:
                b(mid,12,8,48,22,r=5)
                l(lit,15,14,18,10,39,10,w=2)
                l(shade,14,19,42,19,47,15,w=2)
        elif name=='aid':
            f(white,25,34,30,48);f(white,20,39,35,43)
            l(deep,36,47,45,47)
        elif name=='duffle-bag':
            for i in (17,39):
                f(dark,i,22,i+4,54)
                l(metal,i,23,i,50)
                b(silver,i-1,34,i+5,38)
            l(dark,10,44,17,41,28,47,38,44)
        else:
            for i in range(14,48,3):l(deep,i,36,i,37)
            l(shade,11,46,17,49,35,49)
            b(dark,34,40,45,45)
            l(ochre,36,42,41,42)
    elif name in ('cell','canned-food'):
        x=21 if name=='cell' else 13
        y=12 if name=='cell' else 19
        b(shade,x,y,63-x,53)
        o(shade,x,46,63-x,58)
        f(mid,x+1,y,54-x,53)
        f(lit,x+4,y,x+10,54)
        f(shine,x+5,y,x+6,53)
        f(deep,58-x,y,60-x,52)
        for row in (y+4,50,53):l(dark,x,row,x+6,row+2,57-x,row+2,63-x,row)
        o(silver,x,y-5,63-x,y+5)
        o(metal,x+4,y-3,59-x,y+3)
        if name=='cell':
            b(silver,27,4,36,12,r=1)
            l(white,28,5,33,5)
            f(dark,22,33,41,50);f(metal,25,34,29,50)
            l(ink,29,24,35,24,w=2);l(ink,32,21,32,27,w=2)
            l(white,29,45,35,45)
        else:
            o(silver,29,16,38,20)
            f(rust,14,28,49,46);f(red,18,28,36,46)
            l(white,14,29,48,29);l(ochre,14,45,48,45)
            o(ochre,21,31,36,43);l(rust,24,39,31,35,34,36,w=2)
            for row in (25,48):l(white,17,row,24,row)
    elif name in ('coat','winter-parka'):
        p(shade,20,11,24,5,39,5,44,11,51,15,59,41,50,45,46,32,48,57,15,57,17,32,13,45,4,41,12,15)
        t(mid,13,16,23,11,31,20,40,11,49,17,46,24,40,50,17,54,20,24,14,32,7,39)
        t(lit,13,17,22,12,24,15,16,20,9,36,8,32)
        p(deep,20,11,26,7,37,7,43,12,32,24)
        for side in (-1,1):
            x=32+side*11
            l(deep,x,20,x+side*2,26,x+side,33,w=2)
            l(ink,x-side*5,42,x,38,w=3)
            l(lit,x-side*5,41,x,37)
            l(deep,x+side*5,28,x+side*8,31,x+side*5,32)
            l(ink,x+side*7,40,x+side*13,37,w=2)
        l(ink,32,21,32,56,w=2);l(shine,30,22,30,54)
        if name=='winter-parka':
            for i in range(19,46,3):
                y=7+min(10,abs(32-i)**2//14)
                o(silver,i-3,y-3,i+3,y+3)
                l(white,i-2,y-1,i,y-2,i+2,y-1)
            for row in (27,34,48,53):
                for x in (18,34):l(shade,x,row,x+6,row+1,x+11,row)
        else:
            for x in (24,40):
                p(lit,x-4,11,x+4,10,32,25,x-3,20)
                for y in (28,35,46,52):o(ochre,x-1,y,x+1,y+2)
    elif name in ('blanket','mat'):
        if name=='mat':
            p(shade,9,28,41,12,51,13,58,21,57,32,53,37,23,53)
            t(lit,9,29,40,13,49,14,54,18,21,35)
            l(shine,14,28,42,15,48,15)
            l(deep,24,48,54,33,56,29,w=2)
            for x,y in ((21,22),(39,14)):
                l(dark,x,y,x+8,y+2,x+13,y+9,x+14,y+18,x+10,y+24,w=4)
                b(silver,x+7,y+2,x+12,y+6)
            for i,c in enumerate((mid,shade,lit,deep)):
                k=3*i
                o(c,5+k,27+k,30-k,54-k)
                l(shine,8+k,37,12+k,31+k,17,30+k)
        else:
            for y in (39,30,21):
                p(shade,5,y,35,y-9,58,y-1,58,y+8,28,y+17,6,y+8)
                t(mid,6,y,35,y-8,56,y-1,28,y+9)
                l(lit,8,y+1,28,y+9,54,y+1,w=2)
                l(deep,9,y+4,26,y+11,27,y+14)
                l(shade,14,y-2,35,y+5,45,y+2)
                l(shine,22,y-4,42,y+2)
    elif name=='radio':
        l(ink,13,29,43,4,w=4);l(silver,13,28,43,3,w=2)
        for x,y in ((23,20),(33,11),(42,4)):l(dark,x,y-2,x+2,y)
        for x in (15,40,47):b(dark,x,20,x+6,27)
        b(deep,5,24,58,55,r=5);b(mid,6,25,54,52,r=4)
        l(lit,7,43,7,28,10,26,50,26)
        b(dark,10,29,50,35)
        for x in range(13,49,3):l(ochre,x,31,x,32+x%2)
        l(red,35,29,35,35,w=2)
        for y in range(38,50,2):l(ink,11,y,32,y)
        o(dark,36,36,49,50);o(lit,38,37,47,47)
        l(white,41,41,44,38)
    elif name=='light':
        p(deep,4,42,32,24,37,14,47,10,58,28,51,36,42,37,15,56,9,54)
        t(mid,6,42,33,25,40,34,14,52)
        l(lit,7,42,32,26,w=3)
        for x in range(12,31,4):
            y=40-(x-12)*2//3
            l(deep,x,y,x+7,y+10,w=2)
        o(mid,36,10,59,36);o(silver,40,10,59,33);o(shine,43,12,57,30)
        o(white,46,17,53,25);l(white,45,16,48,14)
        l(red,25,28,30,25,w=2)
    elif name=='scissors':
        for s in (-1,1):
            x=32+s*21
            p(shade,x,5,32+s*18,18,32-s*10,45,32-s*14,42)
            l(shine,x,6,32-s*12,42,w=2)
            x=32-s*16
            o(dark,x-10,35,x+10,56)
            a.d.ellipse((x-6,40,x+6,51),fill=(0,0,0,0),outline=ink)
            l(metal,x-8,44,x-6,39,x-3,37)
        o(silver,29,28,35,34);l(ink,31,32,33,30)
    elif name=='gloves':
        for x,y in ((3,8),(3,5)):
            p(shade,x+3,y+33,x,y+9,x+4,y+5,x+19,y+1,x+21,y+20,x+26,y+14,x+28,y+18,x+25,y+29,x+18,y+39,x+5,y+40)
            t(mid,x+3,y+9,x+16,y+4,x+20,y+24,x+24,y+21,x+17,y+34,x+6,y+32)
            for i in range(4):
                u=x+i*5
                b(mid,u,y+5-2*min(i,2),u+5,y+22-i,r=2)
                l(lit,u+1,y+6-2*min(i,2),u+2,y+16)
            l(deep,x+6,y+24,x+15,y+27,x+19,y+25)
            b(deep,x+3,y+34,x+21,y+44)
            for i in range(5,20,3):l(lit,x+i,y+36,x+i,y+42)
            if y==8:
                a.image.paste(a.image.transpose(Image.Transpose.FLIP_LEFT_RIGHT))
    elif name=='produce':
        o(shade,4,11,45,51);o(mid,8,13,39,44)
        for x,y in [(12,19),(22,15),(11,30),(24,28)]:
            t(lit,x,y+3,x+6,y,x+12,y+5,x+11,y+11,x+4,y+14,x,y+8)
            l(shine,x+2,y+3,x+7,y+8,x+9,y+13)
            l(deep,x,y+4,x+2,y+11,x+7,y+13)
        for x in (45,51,58):l(deep,46,28,x,12+x%5,w=3)
        p(red,13,56,38,26,48,25,54,34,48,40,20,55)
        l(ochre,17,54,40,29,47,28,w=2)
        for x in (30,36,43):l(rust,x,66-x,x+3,70-x)
    elif name=='cooked-food':
        o(mid,16,47,48,56)
        p(shade,5,31,58,31,54,42,46,50,36,53,21,51,11,45)
        t(lit,9,35,42,40,37,50,20,48,13,43)
        o(shine,5,20,58,41);o(rust,8,23,55,38)
        for x,y in [(14,27),(27,29),(33,24),(23,23),(38,30),(19,32)]:
            t(ochre,x,y,x+7,y-1,x+9,y+3,x+2,y+5)
            l(white,x+1,y,x+5,y)
            l(red,x+3,y+3,x+8,y+2)
        for x,y in [(17,5),(30,2),(43,8)]:l(silver,x,y+17,x+3,y+12,x-1,y+6,x+1,y,w=2)
    elif name=='refrigerated-food':
        p(white,31,19,37,9,37,5,51,5,51,9,57,17,57,47,31,47)
        t(shade,46,19,51,10,56,17,56,45,46,46)
        f(blue,32,21,45,42);l(blue,37,9,51,9,w=2)
        l(glass,33,18,46,18,51,10)
        b(deep,5,34,42,55,r=5);b(red,7,36,39,50,r=4)
        for x in (10,17,28):l(ochre,x,41,x+4,45,x+7,43,w=2)
        b(mid,3,29,44,37,r=3);l(shine,6,31,38,31,w=2)
        l(white,10,37,10,47)
    else:
        assert name in ('food','dressing','paper-record','snack')
        p(deep,7,14,45,7,56,50,17,57)
        p(mid,7,12,45,5,54,47,16,55)
        t(lit,9,13,23,10,30,49,17,53)
        l(shine,9,14,17,52)
        if name!='paper-record':
            for y in (18,48):l(shade,12 if y==18 else 16,y,45 if y==18 else 52,y-7,w=2)
            for x in range(11,45,3):l(deep,x,14-x//5,x+1,17-x//5)
            p(shine,17,23,42,18,46,36,21,41)
            if name=='dressing':
                l(red,26,30,37,28,w=4);l(red,30,24,33,35,w=4)
            else:
                l(deep,20,26,40,22,w=2)
                for y in (30,33,36):l(shade,24,y,38,y-3)
                if name=='snack':
                    p(rust,9,12,12,7,18,9,22,4,27,6,33,3,40,8,35,13,12,18)
                    l(ochre,12,11,18,13,23,8,29,10,33,7,w=2)
    # Window at upper left. Reserve the highest value for a small ridge,
    # polished edge, wet highlight or torn fibre, not the entire silhouette.
    if name in ('coat','winter-parka'):
        t(deep,15,27,17,19,20,27,19,35,16,38)
        t(deep,41,18,48,21,47,37,43,31)
        t(shade,22,24,29,31,27,34,19,28)
        t(lit,19,21,28,27,24,27,19,24)
        for x,s in ((14,-1),(49,1)):
            for y in (23,31,37):
                u=x+s*((y-18)//4)
                l(deep,u-3,y+2,u+2,y,u+3,y)
                l(lit if s<0 else mid,u-3,y+1,u+2,y-1)
            l(ink,x+4*s,39,x+2*s,42,w=2)
        for y in range(26,55,3):
            l(silver,31,y,32,y+1)
            l(deep,34,y,34,y+1)
        l(shine,30,24,30,28)
        # Weighted folds behind the pocket bag and the raised sleeve head.
        t(deep,40,41,45,36,44,48,41,51,43,44)
        l(lit,22,32,26,34,28,34)
        l(shine,11,22,14,17,18,15)
        l(deep,47,18,50,20,52,26)
        l(shade,19,44,23,49,29,49,w=2)
        l(lit,20,43,25,47,28,47)
        for x in (19,35):
            l(deep,x,53,x+9,54)
            l(lit,x,52,x+8,53)
        if name=='winter-parka':
            for y in (25,32,45):
                for x in (20,35):
                    t(lit if x==20 else mid,x,y,x+3,y-2,x+8,y-1,x+9,y+1,x+3,y+1)
                    l(deep,x-1,y+2,x+5,y+3,x+9,y+2)
            for x in range(21,45,3):
                y=7+min(10,abs(32-x)**2//14)
                l(metal,x-1,y+1,x,y+3,x+2,y+1)
                dot=white if x<33 else silver
                l(dot,x-1,y-1,x+1,y-2)
        else:
            p(shade,21,10,25,8,31,22,27,21,22,18,24,16,20,15)
            p(mid,37,9,44,12,41,16,43,18,33,25)
            l(shine,21,12,26,15,30,21)
            l(deep,22,19,27,23,30,27,w=2)
            l(deep,35,25,40,21,44,20,w=2)
            l('#b48b65',20,50,25,50,28,51)
            l(ink,35,9,32,18,28,10)
            l(dark,32,23,33,53,w=2)
            l(lit,42,13,38,17,35,21)
            for x in (24,40):
                for y in (28,35,46,52):
                    l(deep,x,y+3,x+2,y+3)
                    l(white,x-1,y,x,y)
                    l(ink,x,y+1,x+1,y+1)
    elif name in ('gloves','blanket','mat'):
        if name=='gloves':
            for x,y in ((3,5),(40,8)):
                t(shade,x+3,y+22,x+9,y+30,x+18,y+32,x+16,y+34,x+5,y+32)
                l(shine,x+3,y+21,x+7,y+23,x+10,y+23)
                l(ochre,x+5,y+32,x+16,y+33)
                for u in range(x+2,x+20,5):
                    l(shade,u,y+15,u+2,y+15)
                    l(lit,u,y+16,u+1,y+16)
                    l(deep,u,y+19,u+2,y+19)
                    l(shine,u,y+9,u,y+11)
                    l(shade,u+2,y+8,u+2,y+13)
                l('#dd9365',x+5,y+23,x+9,y+25)
                l(deep,x+11,y+28,x+15,y+28,x+18,y+25,w=2)
                for u in range(x+5,x+19,3):l(mid,u,y+36,u+1,y+40)
        elif name=='blanket':
            for y in (21,30,39):
                l(deep,30,y+15,47,y+10,54,y+7)
                l(lit,29,y+11,46,y+6,55,y+2)
                l(shine,8,y+2,16,y+5)
                for x in range(10,27,3):l(lit,x,y+4+(x-9)//3,x+1,y+6+(x-9)//3)
            for x in range(17,42,3):
                y=19-(x-16)//4
                l(shade,x,y,x+12,y+4)
                l(lit,x+2,y,x+5,y+1)
            l(shine,9,20,34,13,46,16)
        else:
            for x,y in ((19,25),(37,17)):
                l(ochre,x+4,y,x+10,y+3,x+14,y+11)
                l(shade,x+7,y+1,x+12,y+7,x+14,y+14)
                b(metal,x+7,y+2,x+12,y+6)
                l(white,x+8,y+3,x+11,y+3)
            for k in range(3):
                a.d.arc((6+3*k,28+3*k,29-3*k,53-3*k),133,253,fill=shine)
    elif name in ('daypack','hiking-backpack','duffle-bag','pouch','aid'):
        # Soft body, bound seams and a firmer leather patch under the buckle.
        l(shade,x+3,45,x+7,49,x+15,50)
        l(lit,x+4,46,x+8,48,x+11,48)
        for u in range(x+7,54-x,3):
            l(shade,u,52,u+1,52)
            l(lit,u,y+6,u+1,y+6)
        if pack:
            for u in (21,36):
                l(metal,u-1,23,u-1,27)
                l(white,u-1,29,u+1,29)
                l(ink,u-1,34,u+1,34)
            l(deep,20,40,37,40,w=2)
            b('#694136',24,40,34,47,r=2)
            l('#ba8057',25,42,25,45,32,45)
            l(ochre,27,42,31,42)
            l(lit,18,46,20,49,32,49)
            t(shade,42,40,47,34,46,43,42,48)
            if tall:
                t(shade,14,16,22,18,32,18,46,14,43,20,19,21)
                l(shine,17,13,21,11,29,11)
                for u in range(17,44,3):l(ochre,u,19,u+1,19)
        elif name=='duffle-bag':
            for u in (17,39):
                f('#634336',u,24,u+3,33)
                f('#634336',u,39,u+3,53)
                l('#a57757',u,39,u,50)
                l(white,u,35,u+3,35)
                l('#dab589',u+1,25,u+1,28)
                for j in (40,44,48,52):l(ochre,u+2,j,u+2,j+1)
            l(lit,22,40,27,44,36,43)
            t(shade,24,48,29,49,38,45,36,50)
        elif name=='aid':
            t(shade,41,34,50,35,49,46,44,49,39,48,45,44)
            l(shine,13,26,16,24,28,24)
            l(ochre,16,32,15,35)
            for u in range(18,46,3):l(ink,u,31,u+1,31)
        else:
            t(shade,12,44,20,45,28,41,21,48,16,48)
            l(shine,13,31,18,29,34,29)
            for u in range(15,45,4):
                l(deep,u,51,u+1,51)
                l(lit,u,50,u+1,50)
            l(shine,40,29,44,30,46,33)
            l(deep,47,38,45,47,42,49,w=2)
            l(ochre,29,36,30,41,w=2)
            l(ink,30,37,30,39)
    elif name in ('water','foldable-water-container','flask'):
        l(white,26,6,34,6)
        l(ink,24,13,39,13)
        if name=='water':
            for row in (25,29,45,49,53):
                l(deep,35,row+2,39,row+2,42,row)
                l(white,23,row,27,row)
                l(glass,31,row+1,34,row+1)
            l(white,23,23,28,18,31,18)
            l(deep,36,18,40,22,40,24,w=2)
            l(lit,35,17,39,21)
            l(shine,22,36,22,41,25,42)
            l(blue,37,39,41,41,w=2)
            l(white,25,55,27,57,31,57)
            for i in (24,30,36):
                l(shade,i,58,i+1,55,i+3,57)
                l(shine,i+1,56,i+2,55)
            l('#425471',39,34,40,39,42,41,w=2)
        elif name=='flask':
            t(shade,29,18,35,18,42,24,41,50,36,54,36,26)
            l(shine,21,26,26,20,29,19)
            l(lit,20,44,20,51,24,55,w=2)
            b(deep,17,29,46,42)
            f(shade,19,31,39,39)
            for u in range(21,41,4):
                l(mid,u,32,u+2,38)
                l(deep,u+1,32,u+3,38)
            l(ochre,20,30,32,30)
            l(shade,26,44,26,53,31,56)
            l(lit,29,44,29,53)
            l(deep,39,45,39,52,36,56,w=2)
            l(lit,39,6,43,5,47,7)
        else:
            for y in (27,33,39,45,51):
                t(shade,38,y,51,y-1,50,y+1,45,y+2,32,y+2)
                l(white,14,y-1,19,y-1)
                l(shine,23,y,27,y)
    elif name in ('cell','canned-food','scissors','radio','light'):
        if name in ('cell','canned-food'):
            l(white,x+2,y-1,x+7,y-4,31,y-4)
            l(dark,34,y+4,57-x,y+3,61-x,y+1)
            l(white,x+3,51,x+6,52,x+10,52)
            l(metal,34,55,55-x,55,61-x,53)
            if name=='canned-food':
                for u in (15,16,45,47):l(deep,u,31,u,44)
                l(ochre,19,31,19,42)
                l(white,30,17,35,17)
                for u in (17,25,41,45):l(rust,u,49,u+2,50)
            else:
                l(ochre,24,19,24,29)
                l(white,26,20,26,29)
                l(shade,39,19,39,29,w=2)
        elif name=='scissors':
            for u,s in ((11,1),(53,-1)):
                l(metal,u,8,u+5*s,18,u+17*s,29,w=2)
                l(white,u,6,u+7*s,16,u+15*s,24)
                a.d.arc((u if s==1 else u-14,36,u+14 if s==1 else u,54),205,284,fill=lit,width=2)
            l(white,30,30,33,29)
        elif name=='light':
            for u in range(11,31,4):
                y=40-(u-12)*2//3
                l(lit,u,y,u+3,y+4)
                l(shade,u+3,y+6,u+5,y+8)
            a.d.arc((39,11,58,34),147,265,fill=white,width=2)
            l(blue,49,28,54,26,56,21,w=2)
        else:
            for u in (17,42,49):l(silver,u,21,u+2,21)
            for u in range(13,31,5):l(metal,u,38,u,49)
            l(silver,11,37,29,37)
            a.d.arc((37,37,48,48),22,132,fill=shade,width=2)
            l(white,38,40,40,38,43,38)
            l(ochre,9,52,12,52)
    elif name in ('food','dressing','paper-record','snack'):
        if name=='paper-record':
            p('#ebc899',9,13,43,7,49,37,41,47,17,52)
            for m in (21,25,29,33,37,41):l('#937357',17,m,40-m%3,m-5)
            p(shine,37,48,39,40,47,38)
            for u in range(12,45,5):l(dark,u,11-u//5,u+1,16-u//5,w=2)
            # A hexagonal pencil throws a separate shadow across the folded corner.
            l(deep,34,56,57,17,w=4)
            p(ochre,30,57,31,48,53,10,59,13,37,51)
            t('#eec58b',31,54,32,49,36,51)
            l(white,33,48,54,12)
            l('#996347',37,49,57,14,w=2)
            l(ink,30,57,32,53,w=2)
            l(silver,52,14,56,16,w=2)
            l(rust,54,11,57,13,w=2)
        else:
            for u in range(18,52,3):
                y=52-(u-18)//5
                l(shade,u,y-3,u+1,y)
                l(lit,u+1,y-3,u+2,y-1)
            t(shade,44,14,48,22,46,26,52,36,50,42,45,36,47,31)
            l(shine,13,20,15,29,18,32)
            l(deep,16,40,22,44,35,42)
            l(lit,18,40,23,43,31,42)
            if name!='dressing':
                t(lit,21,37,35,22,41,21,30,37)
                l(deep,23,28,40,24)
                l(shade,26,32,39,29)
                l(shade,26,35,35,33)
            if name=='snack':
                l(white,13,11,18,12,23,8,28,9,33,6)
                l(ochre,23,17,29,15,34,15)
    elif name=='produce':
        for u,v in ((10,20),(21,16),(13,32),(24,29)):
            l(deep,u,v+3,u+4,v+8,u+9,v+10)
            l(shine,u+2,v+3,u+6,v+4,u+8,v+3)
            l(shine,u+5,v+7,u+8,v+7)
        t(rust,24,53,46,38,53,33,52,37,48,40)
        l(ochre,35,36,41,30,46,29)
        t('#d47a4d',20,53,40,30,47,29,43,34,31,46)
        l(ochre,28,48,30,50);l(ochre,38,37,40,38)
        l(rust,43,40,45,41);l(white,40,30,44,29)
        l(lit,45,22,42,16,37,15)
        l(lit,49,22,54,17,59,17)
    elif name=='cooked-food':
        t(deep,38,44,51,40,55,38,50,46,42,50,36,50)
        l(white,10,38,18,41,28,42)
        l(shine,16,43,21,47,26,48)
        for u,v in ((12,30),(26,26),(35,34),(46,29)):
            l('#647144',u,v,u+3,v-2,u+5,v)
            l('#acb577',u,v-1,u+3,v-2)
            l(white,u+4,v+4,u+6,v+4)
    elif name=='refrigerated-food':
        t(glass,33,17,37,10,48,10,44,12)
        l(white,34,24,34,28,38,28)
        for u in range(48,55,2):l(deep,u,22,u,36-u%3)
        t(rust,29,47,36,38,38,38,38,47)
        for u in (14,22,30):l(white,u,40,u+3,41)
        l(lit,7,35,34,35,41,33)
    image=ground(a)
    assert len({rgb[:3] for _,rgb in image.getcolors() if rgb[3]})<=16,name
    return image

def vehicle(name):
    a=Canvas(128)
    b,f,p,t,l,o=a.box,a.fill,a.shape,a.plane,a.line,a.oval
    tire,slate,body,edge='#292836','#454753','#858890','#c6bbb0'
    window,reflection='#344354','#6c8792'
    def corrosion(x,y):
        n=(x*7+y)%5
        l(rust,x,y,x+1,y+1,x+2+n,y+1)
        l(red,x+1,y,x+1+n//2,y)
        if n>1:l(ochre,x+n,y-1,x+n+1,y-1)
        if n==4:l('#744036',x+3,y-2,x+3,y+1)

    def wheel(x,r=10,spokes=False):
        y=60-r
        o(tire,x-r,y-r,x+r,y+r)
        a.d.arc((x-r+1,y-r+1,x+r-1,y+r-1),202,316,fill=metal)
        if spokes:
            o((0,0,0,0),x-r+3,y-r+3,x+r-3,y+r-3)
            for u,v in [(12,0),(10,6),(6,10),(0,12),(-6,10),(-10,6)]:
                l(metal,x-u,y-v,x+u,y+v)
        else:
            o(silver,x-r+3,y-r+3,x+r-3,y+r-3)
            o(slate,x-r+5,y-r+5,x+r-5,y+r-5)
            for dx,dy in [(0,-4),(-4,0),(4,0),(0,4)]:
                l(body,x,y,x+dx,y+dy,w=2)
        a.d.arc((x-r+1,y-r+1,x+r-1,y+r-1),154,228,fill=slate,width=2)
        a.d.arc((x-r+1,y-r+1,x+r-1,y+r-1),12,103,fill=ink,width=2)
        if not spokes:
            a.d.arc((x-r+3,y-r+3,x+r-3,y+r-3),186,258,fill=white)
            a.d.arc((x-r+3,y-r+3,x+r-3,y+r-3),14,105,fill=metal,width=2)
            for a1,b1 in ((-3,-3),(-3,3),(3,-3),(3,3)):
                l(tire,x+a1,y+b1,x+a1+1,y+b1)
        o(edge,x-2,y-2,x+2,y+2)
        l(white,x-1,y-1,x,y-1)
    if name in ('bicycle','motorcycle'):
        bike=name=='bicycle'
        for x in (26,99):wheel(x,16 if bike else 14,bike)
        for x in (26,99):
            a.d.arc((x-18,26,x+18,62),191,311,fill=ink,width=3)
            a.d.arc((x-18,26,x+18,62),206,300,fill=silver)
        l(ink,86,20,99,45,w=5);l(silver,86,20,99,44,w=2)
        l(ink,84,21,80,12,91,8,96,9,w=4);l(edge,82,14,91,10)
        if bike:
            for line in [(26,44,45,22,59,45,26,44),(45,22,83,19,59,45),(46,24,42,15)]:
                l(ink,*line,w=4);l(metal,*line,w=2);l(silver,*line)
            l(ink,11,24,36,24,42,29,w=3)
            l(metal,12,24,26,44,33,24)
            b(rust,9,22,13,26)
            o(dark,52,38,66,52);o(metal,55,41,63,49)
            l(edge,26,45,59,51)
            l(ink,59,45,66,54,74,54,w=3)
            l(silver,59,45,66,53)
            p(dark,32,12,51,13,48,17,35,18)
            l(body,34,13,46,14)
            l(metal,76,14,81,24,88,24,90,18)
            l(rust,27,43,45,23,58,44,w=2)
            l(red,46,22,82,19,w=2)
            l(ochre,46,21,65,20)
            l(white,28,42,40,29)
            l(silver,26,42,55,39,63,40)
            for u in range(29,54,4):l(metal,u,45+(u-29)//6,u+1,46+(u-29)//6)
            l(edge,33,14,39,14,43,15)
            l(blue,82,19,85,28,74,27)
            l(white,90,29,96,41)
            l(slate,83,23,72,34,68,42,68,49)
            l(silver,63,50,70,50)
            l(ink,41,26,36,33,36,38,44,39,48,34)
            l(body,83,21,86,17,90,17,92,22,88,29)
            l(silver,72,17,78,19,83,19)
            l(edge,80,12,83,11,89,10)
            l(white,13,24,26,24)
            l(reflection,28,43,29,46,34,46)
            a.d.arc((54,40,64,50),52,302,fill=silver)
            l(white,58,44,60,46)
            corrosion(14,25)
        else:
            p(rust,21,23,54,26,69,16,81,16,86,26,73,36,58,44,44,36,27,31)
            t(red,42,29,65,23,70,18,79,18,80,23,69,31,56,35)
            l(ochre,63,23,71,19,77,19,w=2)
            b(dark,23,20,57,26,r=3)
            b(rust,5,6,33,24,r=4);b(red,7,8,28,21,r=3)
            f(dark,6,11,32,13);b(silver,16,11,20,15)
            b(slate,48,30,69,46,r=4)
            for y in range(33,44,3):l(silver,52,y,65,y)
            o(metal,44,37,57,50)
            l(ink,13,40,33,44,59,49,71,47,75,35,w=6)
            l(body,13,40,33,44,59,49,71,47,75,35,w=3)
            l(white,14,39,35,43)
            b(ochre,86,15,96,24,r=3);l(white,95,18,95,22,w=2)
            l(metal,80,13,76,5,72,5,w=2);o(blue,68,3,77,8)
            # Convex tank reflects a cream sky above a dark belt.
            t('#a44839',62,29,74,24,83,23,80,28,70,33,66,32)
            l(ochre,68,21,73,19,79,19)
            l(white,71,20,74,20)
            l(edge,26,21,43,21,50,22)
            for u in range(27,53,4):l(metal,u,23,u+1,23)
            l(window,69,7,74,7,77,5)
            l(glass,70,4,74,4)
            l(metal,84,15,87,22,93,32,w=2)
            l(edge,86,24,92,34)
            l(ink,34,33,46,36,45,39,w=2)
            for k in range(4):
                l(silver,40-k*2,34+k*2,44-k*2,35+k*2)
            l(ink,67,31,71,33,72,36)
            l(ochre,33,28,42,29)
            l(metal,97,38,105,38,108,42)
            l(ochre,10,10,25,10)
            l(rust,10,18,25,18,28,16,w=2)
            l(white,89,17,94,17,94,20)
            a.d.arc((45,38,56,49),171,265,fill=edge)
            l(tire,49,44,52,41)
            l(silver,62,44,69,38,73,38)
            l(white,39,44,52,46,59,46)
            corrosion(23,42)
        return ground(a)
    if name=='cart':
        for x,y in ((35,17),(65,11)):
            b('#a77b54',x,y,x+29,41)
            f(ochre,x+1,y+1,x+21,37)
            f('#82634c',x+23,y+1,x+28,38)
            f(white,x+9,y+1,x+13,y+12)
            l(rust,x+4,y+15,x+9,y+15)
            l(ink,x+22,y,x+22,34)
            l(white,x+1,y+1,x+19,y+1)
            l('#956343',x+18,y+4,x+21,y+8,x+21,28)
            l('#b98451',x+1,y+4,x+4,y+6,x+5,y+11)
            l(rust,x+2,y+3,x+7,y+3)
            l('#654a41',x+24,y+2,x+24,28)
            l(edge,x+11,y+5,x+11,y+9)
            l(rust,x+15,y+10,x+19,y+10)
        l(ink,35,45,15,15,5,15,w=5);l(body,36,45,16,15,5,15,w=2)
        b(dark,2,12,14,17,r=2)
        p(slate,22,29,111,29,105,45,31,45)
        for x in range(28,104,12):
            t(metal,x,32,x+9,32,x+12,42,x+4,42)
            l(edge,x,32,x+8,32)
            l(ink,x+2,33,x+4,42)
        l(silver,24,30,109,30,w=2)
        for x in range(33,103,12):
            l(silver,x,33,x+2,39)
            l(slate,x+5,36,x+7,42,w=2)
            l(ink,x,43,x+6,43)
        for x in (35,50,65,86):
            l('#805945',x,27,x+6,27,x+7,28)
        for x in (11,14):l(metal,x,14,x,16)
        for x in (43,92):l(edge,x,45,x+3,45)
        l(white,24,30,46,30)
        for x in (34,58,86,98):corrosion(x,41)
        b(tire,29,44,108,49)
        l(metal,32,45,96,45)
        for x in (42,94):wheel(x,9)
        return ground(a)

    if name=='relief-truck':
        b(body,4,5,76,46,r=2)
        f(edge,6,7,74,39)
        for x in range(9,72,6):
            l(white,x,9,x,34);l(silver,x+1,10,x+1,36)
        l(white,7,7,72,7,w=2)
        for x in range(9,72,6):
            top=25-(x-9)//5
            f(silver,x+2,top,x+4,36)
            l(body,x+1,top+4,x+1,36)
            l(white,x,10,x,top+3)
            l(metal,x+3,34,x+3,36)
        for x in (6,68):
            l(metal,x,8,x,36,w=2)
            for y in (11,29):
                b(slate,x-1,y,x+4,y+3)
                l(edge,x,y+1,x+3,y+1)
        for x in (15,31,49,58):corrosion(x,34)
        for x in (8,71):
            l(metal,x,8,x,36)
            for y in (11,29):
                b(slate,x-3,y,x+3,y+3)
                l(edge,x-2,y+1,x+2,y+1)
        l('#827879',13,35,20,35,25,36,37,36)
        l(white,31,8,56,8)
        f(slate,5,37,75,40)
        for x in (8,23,38,53,68):b(ochre,x,38,x+4,40)
        p(metal,78,15,80,11,102,11,116,29,123,32,123,49,78,49)
        t(edge,80,14,101,13,114,31,121,33,121,39,80,39)
        p(window,83,16,100,16,110,30,83,30)
        t(reflection,84,17,99,17,87,28,84,28)
        l(glass,93,28,102,21,w=2)
        l(ink,81,44,81,14,101,14,113,31,113,37)
        b(slate,84,33,91,35);b(tire,107,22,111,30)
        f(blue,79,36,113,38)
        for y in (34,36):l(ink,116,y,122,y)
        l(white,82,12,100,12,111,25)
        l(white,86,17,94,17)
        l(glass,85,22,91,17,w=2)
        l(slate,90,28,93,24,97,24,97,22,102,22)
        l(metal,105,32,105,36,110,38)
        l(white,94,32,104,32)
        l(tire,108,31,114,31,114,36,w=2)
        l(silver,108,24,108,28)
        corrosion(83,40)
        b(slate,43,42,67,52,r=2)
        for x in (47,61):l(silver,x,43,x,51,w=2)
    elif name=='car':
        p(slate,4,29,20,26,34,16,43,13,76,13,96,26,117,30,123,36,124,45,119,49,8,49,3,43)
        t(body,5,30,23,27,40,15,76,14,96,27,118,32,120,40,6,41)
        t(silver,5,30,96,27,117,31,88,31,20,33)
        for points in [(27,26,39,17,53,16,54,26),(59,16,75,16,90,26,59,26)]:
            p(window,*points)
        t(reflection,32,25,40,18,50,17,42,25)
        t(reflection,60,17,75,17,67,25,60,25)
        l(glass,71,25,78,19,w=2)
        l(white,36,16,44,14,73,14)
        l(ink,56,16,57,42,60,45,84,45,91,30)
        l(ink,29,29,38,43,40,45,58,45)
        l(silver,39,42,84,42)
        for x in (36,62):
            b(dark,x,31,x+7,33)
            l(edge,x+1,31,x+5,31)
        b(slate,85,25,94,29,r=2)
        l(white,99,28,116,31)
        # Split horizon across the door skins. Interrupt it at both seams.
        t('#626672',37,37,55,35,56,41,41,41)
        t('#626672',58,35,85,33,82,40,59,41)
        l(edge,34,34,55,32)
        l(edge,60,31,81,30)
        l(white,7,30,25,28,44,28)
        l(white,62,28,81,28)
        l(white,36,23,43,17,46,17)
        l(glass,60,21,64,17,72,17)
        l(slate,43,25,45,22,50,22,53,24)
        l(window,67,25,72,22,76,22,80,25)
        l(glass,74,25,80,21)
        l(silver,41,39,51,38)
        l(body,62,38,78,36)
        l(tire,57,28,57,43,60,45)
        l(metal,91,31,102,31,114,34)
        l(edge,87,26,92,26)
        l(white,101,30,113,32)
        l(metal,99,34,115,36)
        l(edge,6,32,24,30,29,30)
        for x in (38,62):
            l(slate,x,33,x+5,33)
            l(edge,x,34,x+4,34)
        l('#73757f',39,40,54,39)
        l('#73757f',68,39,81,37)
        l(slate,17,33,23,33,23,36,17,36,17,33)
        for x in (8,39,72,110):corrosion(x,43)
        l(white,8,39,12,39)
        l(metal,4,43,14,43)
    else:
        assert name=='bus'
        b(body,4,5,123,50,r=6)
        f(silver,6,7,116,10)
        l(white,10,6,110,6)
        f(blue,5,33,122,40)
        f(slate,6,41,121,45)
        for x in (8,24,40,56,92):
            b(window,x,12,x+14,29,r=1)
            t(reflection,x+1,13,x+12,13,x+4,23,x+1,23)
            l(glass,x+7,23,x+12,17)
            l(ink,x+1,17,x+13,17)
            l(metal,x+6,28,x+6,25,x+11,24,x+11,28)
        b(window,109,12,122,29,r=2)
        t(reflection,110,13,119,13,110,24)
        b(tire,73,11,90,46)
        for x in [75,83]:
            b(blue,x,14,x+6,40)
            l(glass,x+1,23,x+5,17)
            l(ink,x,30,x+6,30)
        for x in (10,40,54,68,112):
            l(slate,x,31,x,43)
            l(silver,x,32,x+3,32)
        for y in range(35,42,2):l(ink,7,y,15,y)
        for j,x in enumerate((8,24,40,56,92,109)):
            # A single moving skyline, cut by the upright frames.
            y=20+j%4
            t('#466275',x+1,y,x+4,y-1,x+8,y-1,x+8,y-3,x+12,y-3,x+12,24,x+1,24)
            # Buildings continue across the glass at different apparent heights.
            h=(23,20,22,19,21,17)[j]
            t(window,x+1,h,x+5,h,x+5,h-2,x+8,h-2,x+8,h+2,x+12,h+2,x+12,26,x+1,26)
            l(glass,x+1,16,x+4+j,13)
            if j in (0,2,3,5):
                l(glass,x+3,23,x+6+j,16,w=2 if j==3 else 1)
                l(reflection,x+6,24,x+11,19)
            else:l(reflection,x+2,20,x+10,19)
            l(metal,x+3,28,x+3,25,x+6,25,x+6,28)
            if j==5:l(white,x+3,20,x+7,15)
            if j<5:l(ink,x+1,17,x+13,17)
            l(silver,x,30,x+11,30)
            l(tire,x+13,19,x+13,27)
        f(metal,8,8,27,9)
        for x in range(10,27,3):l(tire,x,8,x,9)
        l(white,34,8,80,8)
        for x in (39,55,91,108):
            l(tire,x,31,x,43)
            l(edge,x+1,31,x+1,34)
            l(reflection,x+1,35,x+1,40)
            l(metal,x+3,39,x+12,39)
        for x,u in ((16,37),(41,53),(57,71),(94,106),(110,120)):
            l(edge,x,31,u,31)
            l('#637c91',x,34,u-3,34)
            l(window,x,40,u,40)
            for k in range(x+1,u,7):l(metal,k,42,k+1,42)
        l(white,77,22,79,19)
        l(glass,85,26,88,21)
        l(ink,77,42,86,42)
        for x in (14,44,62,103):corrosion(x,43)
    l(ink,6,48,122,48,w=4)
    l(edge,8,45,119,45)
    b(ochre,115,37,122,42,r=1);l(white,117,38,121,38)
    b(rust,4,36,10,42,r=1);l(red,5,37,9,37,w=2)
    for x in (24,100):
        a.d.pieslice((x-13,37,x+13,63),180,360,fill=ink)
        a.d.arc((x-13,37,x+13,63),184,356,fill=metal)
        wheel(x)
    return ground(a)
