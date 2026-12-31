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
        if name=='paper-record':
            for y in range(19,47,5):l(shade,18,y,41,y-5)
            for x in range(12,45,5):l(dark,x,11-x//5,x+1,16-x//5,w=2)
            p(ochre,30,57,32,48,53,11,58,14,37,51)
            l(white,34,47,53,14);l(ink,30,57,33,54,w=2)
        else:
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
    assert len(a.image.getcolors())<=17,name
    return a.image

def vehicle(name):
    a=Canvas(128)
    b,f,p,t,l,o=a.box,a.fill,a.shape,a.plane,a.line,a.oval
    tire,slate,body,edge='#292836','#454753','#858890','#c6bbb0'
    window,reflection='#344354','#6c8792'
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
        o(edge,x-2,y-2,x+2,y+2)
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
        return a.image
    if name=='cart':
        for x,y in ((35,17),(65,11)):
            b('#a77b54',x,y,x+29,41)
            f(ochre,x+1,y+1,x+21,37)
            f('#82634c',x+23,y+1,x+28,38)
            f(white,x+9,y+1,x+13,y+12)
            l(rust,x+4,y+15,x+9,y+15)
            l(ink,x+22,y,x+22,34)
        l(ink,35,45,15,15,5,15,w=5);l(body,36,45,16,15,5,15,w=2)
        b(dark,2,12,14,17,r=2)
        p(slate,22,29,111,29,105,45,31,45)
        for x in range(28,104,12):
            t(metal,x,32,x+9,32,x+12,42,x+4,42)
            l(edge,x,32,x+8,32)
            l(ink,x+2,33,x+4,42)
        l(silver,24,30,109,30,w=2)
        b(tire,29,44,108,49)
        for x in (42,94):wheel(x,9)
        return a.image

    if name=='relief-truck':
        b(body,4,5,76,46,r=2)
        f(edge,6,7,74,39)
        for x in range(9,72,6):
            l(white,x,9,x,34);l(silver,x+1,10,x+1,36)
        l(white,7,7,72,7,w=2)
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
        l(metal,45,39,65,37,80,37)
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
    l(ink,6,48,122,48,w=4)
    l(edge,8,45,119,45)
    b(ochre,115,37,122,42,r=1);l(white,117,38,121,38)
    b(rust,4,36,10,42,r=1);l(red,5,37,9,37,w=2)
    for x in (24,100):
        a.d.pieslice((x-13,37,x+13,63),180,360,fill=ink)
        a.d.arc((x-13,37,x+13,63),184,356,fill=metal)
        wheel(x)
    return a.image
