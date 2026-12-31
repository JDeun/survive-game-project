"""Native scene layers. All coordinates refer to the final 256 by 144 grid."""
from PIL import Image, ImageDraw

ink,night,shadow,plum='#211d26','#302935','#453942','#59474c'
oak,wood,grain,brass='#684e49','#805e51','#9c7762','#c2946a'
slate,iron,steel,pewter,silver='#434151','#565462','#76717a','#9e9291','#cebbb0'
gold,cream='#dfac83','#f3d0a4'

def skyline(d,x,y,width,height):
    # Thin broken cloud shelves and three setbacks of apartment blocks.
    for i,c in enumerate(('#625e78','#777089','#948092','#ba8990','#da9884','#e9a481')):
        top=y+height*i//6
        d.rectangle((x,top,x+width-1,y+height),fill=c)
        for k in range(0,width-11,13):
            a=x+k+(i*5+k)%6
            b=top-((i+k)%4 if i else 0)
            d.line((a,b,min(x+width-1,a+6+(k*i)%11),b),c)
            d.line((a+2,b+1,a+7,b+1),c)
    for i,(color,side,rise,w) in enumerate([('#7a6877','#685e70',12,11),('#595369',slate,7,17),(slate,night,1,22)]):
        for j in range(width//w+1):
            a=x+j*w
            roof=y+height-rise-((j*11+i*7)%15)
            end=min(x+width-1,a+w-1)
            if end-a<3:break
            d.rectangle((a,roof,end,y+height),fill=color)
            d.rectangle((end-2,roof,end,y+height),fill=side)
            d.line((a,roof,end,roof),side)
            if end-a>8:
                d.rectangle((a+2,roof-3,a+7,roof),fill=side)
                d.line((a+5,roof-6,a+5,roof-1),side)
            for row in range(roof+3,y+height-2,5):
                for col in range(a+2,end-3,5):
                    pane=gold if (col*3+row)%13<2 else side
                    d.rectangle((col,row,col+1,row+2),fill=pane)
                    if i==2:d.line((col-1,row+3,col+2,row+3),iron)

def kitchen():
    im=Image.new('RGB',(256,144),shadow)
    d=ImageDraw.Draw(im)
    def block(c,*xy):d.rectangle(xy,fill=c)
    def line(c,*xy,w=1):d.line(xy,c,width=w)
    def box(c,*xy):d.rectangle(xy,fill=c,outline=ink)
    def plane(c,*xy):d.polygon(xy,fill=c)
    def shape(c,*xy):d.polygon(xy,fill=c,outline=ink)
    def oval(c,*xy):d.ellipse(xy,fill=c,outline=ink)
    for x in range(0,256,20):
        for y in range(26,88,13):
            block(plum if (x+y)%3 else '#634f53',x,y,x+18,y+11)
            line('#78605e',x+1,y+1,x+16,y+1)
    skyline(d,55,0,145,62)
    # A leafless tree outside the window, behind the sill and sash.
    line(night,70,62,74,45,71,31,75,15,74,1,w=3)
    for branch in [(73,38,84,28,90,15,99,6),(73,26,66,21,63,10,57,6),
                   (75,49,90,40,100,39,116,31),(84,28,95,25,106,17),
                   (74,18,80,12,82,4),(66,21,60,22,54,18)]:
        line(night,*branch)
        for i in range(2,len(branch),2):
            x,y=branch[i:i+2]
            line(slate,x,y,x+2,y-4,x+1,y-7)
            line(shadow,x,y-2,x-3,y-4,x-4,y-7)
    line(ink,140,15,152,18,167,20,183,21,202,21)
    line(night,143,14,169,17,202,15)
    for x in (52,122,129,195):
        box(oak,x,-1,x+6,66)
        line(grain,x+1,0,x+1,61)
        line(shadow,x+4,0,x+4,62)
    for x in (60,188):
        box(shadow,x,24,x+4,38)
        block(pewter,x+1,25,x+2,35)
    box(shadow,48,60,205,67)
    line(wood,52,61,200,61)
    box(oak,46,65,207,70)
    line(pewter,48,66,205,66)
    line(night,48,71,212,71,w=2)
    for x in (-6,23,201,230):
        box(oak,x,-3,x+28,42)
        box(wood,x+2,-3,x+26,39)
        block('#765650',x+4,0,x+24,37)
        line(grain,x+3,0,x+3,37,x+23,37)
        for i in (7,11,18,23):
            line(oak,x+i,3*i%16,x+i,i+9)
            line(wood,x+i-1,i,x+i-1,i+6)
        h=x+(21 if x in (-6,201) else 5)
        box(night,h,22,h+3,34);line(silver,h+1,23,h+1,31)
        line(night,x,43,x+28,43,w=2)
    # Marble edge, basin and overlapping reflections of the window.
    block(iron,0,87,255,143)
    line(ink,0,87,255,87,w=2)
    plane(steel,0,89,186,89,250,126,0,134)
    plane(pewter,74,89,150,89,200,124,105,124)
    for x,y,n in [(3,96,72),(150,92,43),(59,98,83),(146,126,67),(112,128,56),(182,118,58)]:
        line(silver,x,y,x+n,y)
    shape(slate,63,99,184,99,216,126,36,126)
    shape(ink,65,101,183,101,205,122,44,122)
    plane(night,67,103,181,103,172,114,77,114)
    plane(shadow,77,115,172,115,183,121,67,121)
    plane(slate,182,103,200,121,186,121,173,115)
    oval(ink,111,116,132,120)
    line(steel,114,117,126,117)
    line(silver,39,125,62,100,183,100)
    block(shadow,0,132,255,143)
    line(ink,0,132,255,132,w=2)
    line(pewter,0,130,255,130)
    for x in (0,85,171):box(oak,x,135,x+84,151);box(iron,x+28,138,x+54,141)
    # Enamel plates in the wire rack.
    for x in range(3,59,11):
        oval(iron,x-4,55,x+16,93)
        d.arc((x-3,56,x+15,92),91,284,fill=silver,width=2)
        d.arc((x,59,x+12,89),230,415,fill=slate,width=2)
    for y in (78,90,96):line(ink,0,y,77,y,w=2);line(steel,0,y-1,76,y-1)
    for x in range(4,78,12):line(night,x,77,x-3,97,w=2)
    # Chrome gooseneck. Concentric, asymmetric bands carry the window reflection.
    oval(shadow,128,91,177,96)
    for i,c in enumerate((ink,slate,iron,silver,pewter,steel,slate,night,ink)):
        d.arc((89+i,23+i,155-i,83-i),180,360,fill=c)
        line(c,89+i,52,89+i,61)
        line(c,155-i,52,155-i,92)
    d.arc((90,24,154,82),220,269,fill=cream,width=2)
    box(steel,86,56,100,64);block(night,87,60,99,63);block(silver,89,58,92,63)
    box(slate,143,79,160,94);block(pewter,145,80,150,93);block(iron,154,82,157,93)
    shape(steel,137,80,146,76,171,69,175,70,175,73,150,81)
    line(silver,141,79,172,70)
    # PET ribs and a detached cap. Shadows contact the drainboard.
    for x,y in [(196,54),(218,47)]:
        oval(slate,x-1,91,x+27,96)
        shape('#4b5364',x,92,x,y+13,x+5,y+7,x+5,y+3,x+12,y+3,x+12,y+7,x+17,y+13,x+17,92)
        plane('#6b7884',x+1,90,x+1,y+14,x+6,y+7,x+10,y+7,x+12,y+15,x+11,90)
        box('#3d465c',x+3,y,x+14,y+5)
        for i in (5,7,9):line(steel,x+i,y+1,x+i,y+3)
        for row in range(y+17,92,5):
            line(slate,x+1,row,x+16,row)
            line('#a2a1a0',x+3,row+1,x+8,row+1)
        line(silver,x+3,86,x+3,y+15,x+7,y+8)
        line(iron,x+14,y+15,x+14,89,w=2)
    oval('#40405a',237,94,250,99)
    line(steel,239,96,246,96)
    for x,y in [(231,108),(19,115)]:
        oval(slate,x-23,y+12,x+33,y+18)
        shape(steel,x-20,y,x-15,y+10,x-8,y+14,x+9,y+14,x+16,y+10,x+20,y)
        plane(pewter,x-16,y+3,x-10,y+12,x-1,y+13,x-5,y+4)
        oval(silver,x-21,y-5,x+21,y+5)
        oval(slate,x-18,y-3,x+18,y+4)
        line(iron,x-10,y+2,x+11,y+2)
    return im

def detail(image,name):
    d=ImageDraw.Draw(image)
    def line(c,*xy,w=1):d.line(xy,c,width=w)
    def box(c,*xy):d.rectangle(xy,fill=c,outline=ink)
    def shape(c,*xy):d.polygon(xy,fill=c,outline=ink)
    def points(c,*xy):d.point(xy,fill=c)
    def paper(x,y,w,h):
        box(shadow,x+2,y+2,x+w+2,y+h+2)
        box('#d3bda2',x,y,x+w,y+h)
        line(cream,x+1,y+1,x+w-2,y+1)
        line(wood,x+4,y+6,x+w-5,y+6,w=2)
        for n in range(11,h-3,4):
            line(grain,x+3,y+n,x+w-4-n%5,y+n)
            if n%3==0:line(pewter,x+4,y+n+1,x+9,y+n+1)
        d.ellipse((x+w//2-1,y+1,x+w//2+1,y+3),fill='#93493e',outline=oak)
        shape(pewter,x+w-5,y+h,x+w,y+h-6,x+w,y+h)
    if name=='G':
        # Oak noticeboard, layered notices, pins and taped corners.
        box(oak,68,6,222,96)
        box('#413a3b',72,10,218,91)
        for y in (7,93):line(grain,70,y,220,y)
        line(wood,70,9,70,90)
        for x in (74,213):
            for y in (12,87):points(pewter,x,y,x+1,y)
        for args in [(80,24,32,49),(103,18,29,58),(138,15,29,64),(174,20,32,51),(167,54,29,46)]:
            paper(*args)
        for x,y in [(15,107),(51,105),(87,104)]:
            box(slate,x,y,x+29,y+18)
            line(steel,x+2,y+1,x+26,y+1)
            line(night,x+5,y+5,x+24,y+5,w=2)
            line(iron,x+2,y+16,x+25,y+16)
            for u in (x+2,x+26):line(steel,u,y+18,u,144,w=2)
        for x,y in ((125,123),(109,138),(185,135),(203,120),(197,129)):
            line(wood,x,y,x+14,y)
        line(brass,156,132,182,124)
    elif name=='C':
        for x,y in [(16,80),(55,80),(114,26),(160,80),(24,27)]:
            box(oak,x,y,x+16,y+6)
            line(silver,x+2,y+2,x+12,y+2)
            line(brass,x+2,y+4,x+7,y+4)
        for y in (25,85,97):line(iron,13,y,191,y)
        box('#455979',77,40,87,45)
        line(pewter,79,41,84,41)
        line(silver,78,51,78,75)
        for y in (55,58,69,72):line(steel,76,y,88,y)
        line(ink,136,51,158,49,162,80,145,82)
        line(brass,138,53,157,51)
        box('#c69a6e',141,58,156,72)
        for y in (61,64,67):line(oak,144,y,152,y)
        for y in (92,97,102,107):line(grain,98,y,116+y%8,y-2)
        line(oak,96,88,132,84,w=2)
    elif name=='title':
        # Retain the perspective and wire paths. Break highlights into roof caps,
        # windows, masonry and isolated cloud edges along the western horizon.
        for x,y,w in [(54,44,34),(68,41,16),(109,47,32),(151,37,18),(147,40,34),(183,49,12),(106,52,10)]:
            line('#cb9181',x,y,x+w,y)
            line('#dca08b',x+2,y+1,x+w-6,y+1)
        for x,y,w in [(52,77,72),(58,97,64),(121,99,48),(185,98,71),(55,115,66)]:
            line(night,x,y,x+w,y)
            line('#88676a',x,y-1,x+w-3,y-1)
            for u in range(x+2,x+w-4,8):line(shadow,u,y+1,u,y+4)
        for x,y in [(61,86),(73,86),(98,86),(78,105),(85,105),(142,105),(157,106),(188,117),(195,117),(235,105),(226,79)]:
            box(wood,x-1,y-1,x+5,y+6)
            line(gold,x,y,x,y+3,w=2);line(brass,x+3,y,x+3,y+4)
            line(slate,x-2,y+6,x+6,y+6)
        for x in (9,20,31,42):
            line('#39303a',x,5,x,112)
            for y in range(9+x%7,110,14):line('#45373f',x,y,x+6,y)
        for y in (29,38,45,57,76,88,106):line(iron,209,y,214,y)
        for x,y in ((91,61),(97,62),(174,65),(181,64)):
            line(slate,x,y-7,x,y)
    elif name=='H1':
        for x,y in ((65,105),(88,84),(134,104),(151,87)):
            line(silver,x,y+8,x+11,y+7,x+30,y+3)
            for k in range(3):line(pewter,x+9+2*k,y-5-3*k,x+14+2*k,y-3-3*k)
            line(slate,x-1,y+12,x+18,y+13)
        for x,y in [(39,118),(55,124),(117,119),(165,130),(189,119),(16,97)]:
            shape('#ae784a',x,y,x+1,y-5,x+4,y-6,x+8,y-4,x+6,y-1,x+3,y)
            line(brass,x+3,y,x+3,y-4)
            line(wood,x,y,x-3,y+2)
    elif name=='H2':
        for x,y in ((69,70),(99,80),(154,56),(176,49),(185,65)):
            for i in (0,5,10):line(brass if i==5 else steel,x,y-i,x+2,y-i)
        for i in range(5):
            line(oak,137+i,67+i*4,147+i,63+i*4)
        for x in (59,213):
            line(wood,x,0,x,108)
            line(pewter,x+1,10,x+1,97)
        line(pewter,61,110,210,110)
        line(silver,237,53,236,60,238,64)
        line(shadow,236,55,239,52,242,55,245,52)
    elif name=='H3':
        for x in range(0,220,4):
            y=74+(x//4)%3
            line('#584844',x,y,x+1,y+3+x%11)
            if x%3==0:line('#8b7059',x+1,y-2,x+5,y-2)
        for x,y in [(3,110),(43,103),(63,109),(90,99),(170,105)]:
            line(plum,x,y,x+13,y)
        line('#b69571',184,94,197,91,202,113,w=2)
        line(ink,175,97,177,122,211,126)
        points(silver,137,89,155,104)
    elif name=='H4':
        for y in (38,47,59,76,96,122):
            x=86-y//2
            line('#a39389',x,y,173,y)
            line(night,x,y+1,251-x//2,y+1)
            for u in (x+3,x+12,161):line(steel,u,y+2,u+4,y+2)
        for x,y in ((83,61),(96,67),(122,81),(151,91),(109,109),(67,112),(145,65)):
            shape(iron,x,y,x+7,y-3,x+5,y+1)
            line(silver,x,y,x+6,y-3)
            points(cream,x+5,y-3)
    elif name=='R':
        for i in range(7):
            y=66+i*5+i*i
            for x in range(6,252,25):
                line('#86604d',x+i%6,y,x+7+i%8,y)
                line('#533d3a',x+14,y+2,x+19,y+2)
        for y in (102,107,112):
            shape(iron,46,y+12,57,y,91,y,86,y+12)
            line(pewter,52,y+9,84,y+9)
            line(steel,57,y+2,86,y+2)
        for x in range(10,247,21):line('#c19a79',x,24,x+8,24)
    elif name=='W':
        for y in range(9,117,7):
            line(steel,43,y,116,y)
            line(slate,70,y+1,109,y+1)
            line(iron,139,y,202,y)
            if y%3==0:line(wood,153,y,164,y)
        for i in range(6):
            for direction in (-1,1):
                x,y=126+direction*(4*i+2),80-i*3
                d.ellipse((x-4,y-3,x+4,y+2),outline=ink,width=2)
                line(pewter,x-3,y-2,x,y-3,x+2,y-2)
        d.arc((123,71,133,87),180,360,fill=silver,width=2)
        box(brass,120,79,135,95)
        line(gold,122,92,122,81,132,81)
        d.ellipse((126,84,129,87),fill=ink);line(ink,127,86,127,91,w=2)
    elif name=='Z1':
        for x,y in ((208,49),(230,58),(165,64)):
            for k in (0,3,16,22):line(wood,x-3,y+k,x+11,y+k)
        for x,y in [(101,73),(145,76)]:
            line(pewter,x-7,y+2,x+7,y+2)
            line(steel,x-3,y+3,x-1,y+6)
        line(gold,115,72,124,44)
        line(ink,62,90,176,87)
        for x in range(9,245,29):line(iron,x,102,x+9,101)
    elif name=='Z2':
        line(silver,155,76,155,103,152,107)
        for x,y in [(160,83),(166,94),(172,87),(175,105)]:
            line(cream,x,78,x,y,w=2);line(grain,x+2,79,x+2,y+1)
        for x,y in [(137,114),(145,118),(180,116),(194,110)]:
            d.ellipse((x,y,x+6,y+2),fill='#b6a189',outline=shadow)
        line(ink,90,32,90,76);line(pewter,72,74,110,74)
        for x in (8,30,47):line(wood,x,34,x,88)
    elif name=='Z3':
        for x in (44,73,101,145,175):
            box(oak,x,17,x+4,28)
            line(brass,x+1,18,x+1,25)
        for x in (52,83,115,139,158):
            y=103+x%9
            line(silver,x,y-5,x,y);points(cream,x,y+1)
            d.arc((x-13,122,x+13,128),7,170,fill=steel)
            d.arc((x-8,123,x+8,126),182,340,fill=pewter)
        for y in (86,89):line(pewter,40,y,70,y+3,118,y-1,174,y+2)
    elif name=='Z4':
        for y in (48,62,81,96):
            d.arc((51,y-8,129,y+7),0,180,fill=night,width=2)
            d.arc((55,y-8,126,y+5),39,147,fill='#869198')
        for x in (64,67,71,103):line(iron,x,55,x,63)
        for x,y in ((132,68),(150,74),(170,84),(197,76),(211,66),(230,64)):
            line(grain,x,y-1,x-1,y+3,w=2)
        line(ink,81,25,100,25)
        line(pewter,75,24,95,23)
    else:raise ValueError(name)
    return image
