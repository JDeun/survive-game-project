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
    # Objects between the window and the counter throw shadows toward the viewer.
    plane(slate,0,92,73,92,52,111,0,117)
    for x in (11,25,39,53,67):line(iron,x,96,x-16,108,w=2)
    plane(night,149,93,157,93,169,98,154,98)
    plane(slate,198,92,233,92,251,103,218,103)
    line(pewter,66,93,117,93)
    line(silver,97,96,127,96)
    for a,b in ((68,106),(83,106),(175,107),(185,114)):
        line(iron,a,b,a+6,b+2,a+10,b+2)
    line(pewter,109,118,114,120,123,120)
    line(slate,70,122,91,122,96,121)
    line(steel,135,121,143,121,149,120)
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
        d.arc((x-18,y-3,x+17,y+3),185,258,fill=cream)
        line(silver,x-13,y+7,x-8,y+11,x-3,y+11,w=2)
        line(iron,x+11,y+6,x+7,y+11,x+1,y+12,w=2)
    for x,y in ((26,8),(239,25),(208,12),(7,28)):
        line(grain,x,y,x+1,y+7,x,y+12)
        line(oak,x+2,y+4,x+3,y+8,x+2,y+10)
    # Uneven enamel and streaks in the drying tray. Break the metal reflection
    # at the corners of the basin, where the normal changes abruptly.
    for x in (7,18,29,40,51,62):
        line(steel,x,58,x+4,60,x+5,66)
        line(pewter,x,60,x+2,62,x+2,69)
    for x,y,r in ((73,94,4),(165,97,2),(224,100,4),(75,119,3),(92,115,2),(148,117,3)):
        d.arc((x-r,y-2,x+r,y+1),5,179,fill=slate)
        line(silver,x-1,y-1,x+1,y-1)
    line(pewter,56,118,68,104,84,104)
    line(iron,186,106,196,117,196,120,w=2)
    line(steel,43,127,153,127,161,128)
    for x,y in ((197,70),(219,63)):
        line('#a2acb6',x+1,y,x+3,y-5,x+6,y-8)
        line(silver,x+3,y+2,x+6,y+2)
        for u in range(y+6,90,5):line('#394658',x+10,u,x+15,u-1)
    return im

def detail(image,name):
    d=ImageDraw.Draw(image)
    def line(c,*xy,w=1):d.line(xy,c,width=w)
    def box(c,*xy):d.rectangle(xy,fill=c,outline=ink)
    def shape(c,*xy):d.polygon(xy,fill=c,outline=ink)
    def points(c,*xy):d.point(xy,fill=c)
    def paper(x,y,w,h):
        # Light from the left window. A lifted lower corner casts farther.
        d.polygon((x+2,y+2,x+w+4,y+3,x+w+8,y+h+6,x+6,y+h+6),ink)
        box(shadow,x+2,y+2,x+w+2,y+h+2)
        box('#d3bda2',x,y,x+w,y+h)
        line(cream,x+1,y+1,x+w-2,y+1)
        line(wood,x+4,y+6,x+w-5,y+6,w=2)
        for n in range(11,h-3,4):
            line(grain,x+3,y+n,x+w-4-n%5,y+n)
            if n%3==0:line(pewter,x+4,y+n+1,x+9,y+n+1)
        d.ellipse((x+w//2-1,y+1,x+w//2+1,y+3),fill='#93493e',outline=oak)
        shape(pewter,x+w-5,y+h,x+w,y+h-6,x+w,y+h)
        d.polygon((x+1,y+1,x+4,y+1,x+5,y+h-3,x+1,y+h-1),'#efd4ab')
        line('#b5967d',x+w-2,y+2,x+w-2,y+h-6)
        line('#ffdfb5',x+w-5,y+h-1,x+w-1,y+h-6)
        line(shadow,x+w//2+1,y+3,x+w//2+3,y+4)
        points(cream,x+w//2-1,y+1)
    if name=='G':
        # Oak noticeboard, layered notices, pins and taped corners.
        d.polygon((68,16,230,13,232,103,77,101),night)
        line(ink,223,14,226,97,83,98,w=3)
        box(oak,68,6,222,96)
        box('#413a3b',72,10,218,91)
        for y in (7,93):line(grain,70,y,220,y)
        line(wood,70,9,70,90)
        for x in (74,213):
            for y in (12,87):points(pewter,x,y,x+1,y)
        for args in [(80,24,32,49),(103,18,29,58),(138,15,29,64),(174,20,32,51),(167,54,29,46)]:
            paper(*args)
        for x,y in [(15,107),(51,105),(87,104)]:
            d.polygon((x+2,y+12,x+28,y+11,x+44,y+26,x+37,y+34,x+13,y+31),ink)
            d.polygon((x+2,y+20,x+29,y+19,x+33,y+27,x+5,y+28),slate)
            line(night,x+4,y+21,x+29,y+21,x+34,y+27,w=2)
            line(iron,x+5,y+23,x+25,y+23)
            box(slate,x,y,x+29,y+18)
            line(steel,x+2,y+1,x+26,y+1)
            line(night,x+5,y+5,x+24,y+5,w=2)
            line(iron,x+2,y+16,x+25,y+16)
            for u in (x+2,x+26):line(steel,u,y+18,u,144,w=2)
            for u in (x+2,x+26):
                line(ink,u+2,y+17,u+2,144,w=2)
                line(pewter,u,y+18,u,y+25)
                line(iron,u,y+26,u,144)
            d.polygon((x+2,y+2,x+19,y+2,x+11,y+14,x+2,y+15),iron)
            line(ink,x+5,y+5,x+24,y+5,w=2)
            line(steel,x+6,y+7,x+23,y+7)
            points(silver,x+2,y+3,x+26,y+3)
            line(night,x+3,y+15,x+26,y+15)
        shape(night,142,132,173,119,196,123,176,136)
        shape(pewter,143,130,156,118,194,119,178,133)
        line(silver,146,129,157,119,192,119)
        for k in range(3):line(iron,157-k*3,122+k*3,180-k*4,122+k*3)
        line(shadow,206,125,245,129,w=4)
        box(slate,210,109,224,124)
        line(pewter,212,111,212,122,w=2)
        for a,b in ((206,94),(219,100),(228,92)):
            line(ink,217,112,a,b,w=2)
            line(brass,216,110,a-1,b)
        for x,y in ((125,123),(109,138),(185,135),(203,120),(197,129)):
            line(wood,x,y,x+14,y)
        # End grain on the desk, and two creases thrown by the pins.
        for x,y,n in ((130,119,15),(131,134,14),(171,137,41),(201,132,27),(227,121,10)):
            line(oak,x,y,x+n,y)
            line(grain,x+4,y-1,x+n-2,y-1)
        for x,y in ((82,26),(105,20),(140,17),(176,22),(169,56)):
            line('#a4836e',x+14,y+1,x+19,y+5)
            line('#ecd2ab',x+13,y+2,x+16,y+5)
        line(ink,154,133,182,125,w=2)
        line(brass,156,132,182,124)
        line(silver,173,127,178,125)
        line(ink,155,132,158,131)
    elif name=='C':
        # Shelf recesses, price rail, stamped metal brackets and cast shadows.
        for y in (23,84):
            d.polygon((14,y+4,190,y+4,162,y+13,9,y+13),night)
            for x in (18,55,142,182):
                line(ink,x,y+4,x-6,y+12,x-8,y+12,w=3)
                line(iron,x,y+4,x-6,y+11)
            line(pewter,17,y,186,y)
            line(ink,17,y+2,185,y+2)
        for x in (17,183):
            for y in range(39,77,7):line(ink,x,y,x,y+2,w=2)
        d.polygon((39,80,73,76,90,79,72,83,41,83),ink)
        d.polygon((104,80,137,74,159,80,131,82,108,82),ink)
        d.polygon((135,51,155,49,158,77,145,79,140,73),grain)
        line(silver,136,53,138,75,148,78)
        line(shadow,147,55,156,54,158,76,w=2)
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
        line(cream,85,48,87,50,88,64)
        line(pewter,76,53,79,49,82,49)
        for y in (54,59,70,74):
            line(night,76,y,80,y+1,88,y+1)
            line(silver,82,y,86,y)
        # A curled receipt crosses the price rail, in front of its shadow.
        d.polygon((91,87,141,81,144,110,133,115,97,118),night)
        shape('#d0b69b',87,86,124,79,140,82,139,107,130,113,93,116)
        d.polygon((88,86,125,80,138,82,102,88,92,88),cream)
        d.polygon((93,90,106,89,113,112,95,114),'#e7c8a5')
        line(oak,95,91,132,86)
        for y in (95,99,104,108):
            line(grain,98,y,110+y%9,y-2)
            line(wood,123,y-3,132,y-4)
        shape(pewter,131,112,133,106,139,107)
        line(ink,139,89,140,107,130,113,w=2)
        line(pewter,93,107,111,114,132,110)
        for y in (101,107,113):
            for x in range(188,228,10):
                line(steel,x,y,x+6,y)
                line(night,x+5,y+1,x+5,y+3)
        line(iron,174,122,245,122)
    elif name=='title':
        # Coils around the transformer and the last few glints on the insulators.
        for u,v in ((191,29),(221,25),(232,30),(194,47),(226,41)):
            line(ink,u,v,u,v+5,w=2)
            for j in (0,2,4):line(steel,u-2,v+j,u+1,v+j)
        for x in (73,132,163):
            line(shadow,x,63,x,55,x-3,54,x+5,54)
            line(iron,x+1,59,x+1,61)
        for x,y in ((54,78),(53,98),(125,100),(189,99)):
            d.polygon((x,y,x+49,y,x+41,y+4,x+5,y+4),night)
            line(wood,x,y-2,x+31,y-2)
        # Break the cloud shelves into small, warm crests along the western horizon.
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
        for x,y,w in ((53,73,26),(85,75,17),(129,94,21),(174,92,25),(222,95,30)):
            line(night,x,y,x+w,y)
            line('#a17b72',x,y-1,x+w-2,y-1)
            for u in range(x+1,x+w,6):line(night,u,y,u,y+5)
        for x,y in ((62,68),(116,65),(187,70)):
            box(slate,x,y,x+7,y+5)
            line(pewter,x,y,x+6,y)
            line(night,x+2,y+5,x+2,y+8)
        for x in (9,20,31,42):
            line('#39303a',x,5,x,112)
            for y in range(9+x%7,110,14):line('#45373f',x,y,x+6,y)
        for y in (29,38,45,57,76,88,106):line(iron,209,y,214,y)
        for x,y in ((91,61),(97,62),(174,65),(181,64)):
            line(slate,x,y-7,x,y)
    elif name=='H1':
        # Break up the contact of each sole with the wet threshold.
        for x,y,w in ((62,118,49),(129,112,44),(108,97,19),(164,97,18)):
            d.ellipse((x-3,y-2,x+w+7,y+3),ink)
            line(iron,x-6,y+4,x+17,y+4,x+22,y+3)
            line(steel,x+20,y+5,x+29,y+5)
            for u in range(x+1,x+w-3,6):line(slate,u,y,u+3,y-1)
        for x,y in ((63,112),(91,92),(134,106),(155,89)):
            line(iron,x+2,y-2,x+9,y-4,x+15,y-4)
            line(silver,x+4,y-3,x+9,y-5,x+12,y-5)
            for i in range(3):
                line(night,x+11+3*i,y-8-3*i,x+18+3*i,y-5-3*i,w=2)
                line(pewter,x+11+3*i,y-9-3*i,x+17+3*i,y-6-3*i)
        for x,y in ((65,105),(88,84),(134,104),(151,87)):
            line(silver,x,y+8,x+11,y+7,x+30,y+3)
            for k in range(3):line(pewter,x+9+2*k,y-5-3*k,x+14+2*k,y-3-3*k)
            line(slate,x-1,y+12,x+18,y+13)
        for x,y in [(39,118),(55,124),(117,119),(165,130),(189,119),(16,97)]:
            shape('#ae784a',x,y,x+1,y-5,x+4,y-6,x+8,y-4,x+6,y-1,x+3,y)
            line(brass,x+3,y,x+3,y-4)
            line(wood,x,y,x-3,y+2)
    elif name=='H2':
        d.polygon((121,102,157,98,188,107,144,109,118,106),ink)
        d.polygon((134,45,153,62,149,74,144,64),wood)
        line(cream,133,44,137,61,127,66,w=2)
        line(plum,147,73,155,92,151,101,w=2)
        line('#e2c9ae',119,91,127,83,135,86)
        line(ink,130,69,137,84,127,98)
        for x,y in ((63,30),(140,19),(190,14)):
            line(steel,x,y,x+9,y-8)
            line(pewter,x+5,y-1,x+9,y-5)
        d.arc((232,45,248,66),21,115,fill=steel)
        line(pewter,239,48,241,58,244,59)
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
        # Light on the edge of each folded page.
        line(cream,133,42,145,59,149,61)
        line(ink,139,62,146,78,143,91)
        for x,y in ((136,74),(137,78),(140,82),(141,86),(143,90)):
            line('#816352',x,y,x+7,y-3)
            line('#e4c6a6',x+1,y+1,x+6,y-1)
    elif name=='H3':
        # Cast from bars and exposed pipe across the tide line.
        for x in range(86,208,23):
            line('#736055',x,47,x-19,69,w=3)
            line('#ab8d6e',x+2,47,x-17,69)
        d.polygon((176,120,212,122,178,132,119,131,144,126),night)
        d.polygon((174,96,198,91,217,88,207,96,181,101),grain)
        d.polygon((204,98,219,90,218,117,206,122),shadow)
        line(wood,178,103,188,102,192,104)
        line(grain,178,106,190,105)
        line(ink,133,105,157,106,160,101,w=2)
        for x in (21,231):
            line(slate,x+3,32,x+3,119,w=3)
            line(pewter,x-2,34,x-2,93)
        for x in range(0,220,4):
            y=74+(x//4)%3
            line('#584844',x,y,x+1,y+3+x%11)
            if x%3==0:line('#8b7059',x+1,y-2,x+5,y-2)
        for x,y in [(3,110),(43,103),(63,109),(90,99),(170,105)]:
            line(plum,x,y,x+13,y)
        line('#b69571',184,94,197,91,202,113,w=2)
        line(ink,175,97,177,122,211,126)
        points(silver,137,89,155,104)
        line('#a88968',179,97,193,95,205,91)
        line('#70523d',203,94,209,118)
        line('#b99472',181,100,194,99)
        for x in (139,151):
            d.arc((x-4,91,x+4,100),120,248,fill='#9f8c77')
            points(ink,x-1,95,x+2,95)
    elif name=='H4':
        # The handrail's shadow jumps forward on each successive tread.
        for i,(y,dy) in enumerate(((38,6),(47,8),(59,9),(76,12),(96,16),(122,21))):
            x=95-9*i
            d.polygon((x,y,x+7,y,x-3,y+dy,x-12,y+dy),night)
            line(slate,x+8,y,x-1,y+dy)
            line(pewter,120-i*4,y-1,137+i*6,y-1)
            line(iron,64-i*4,y+3,80-i*4,y+3)
        line(steel,1,78,73,4,w=2)
        line(pewter,33,45,56,21)
        for x,y in ((91,62),(113,110),(160,90),(82,105)):
            line(ink,x,y,x+8,y,x+13,y+2,w=2)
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
        # Waxed maple changes value at the board ends, with reflected transoms.
        for j in range(10):
            x=7+j*22
            for k in range(4):
                y=72+6*k
                line('#ad815c',x-k,y,x+6+2*k,y)
                line('#92674c',x-k,y+2,x+2+k,y+2)
        for x in range(13,243,21):
            line(steel,x,12,x,25)
            line(pewter,x-6,23,x,23)
        d.polygon((43,122,86,121,109,129,48,130),shadow)
        d.polygon((198,87,218,86,240,92,219,93),shadow)
        line(steel,205,79,215,79,219,82)
        line(pewter,210,83,214,83)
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
        # The two shutter leaves reflect different bands of sky.
        for y in range(11,117,7):
            x=53+(y-53)**2//140
            line('#96858a',x,y,x+23,y)
            line('#6c626b',x+23,y,x+38,y)
            line(shadow,153,y+2,192,y+2)
            if y%3:line(oak,200-y%13,y,205,y+1)
        d.polygon((117,84,139,85,146,101,129,103),night)
        line(ink,105,74,118,85,137,86,151,73,w=4)
        for a in (28,226):
            d.polygon((a-3,121,a+3,116,a+33,126,a+19,128),night)
            line(pewter,a-3,89,a-3,113)
            line(brass,a-1,89,a+5,89)
        for a,b in ((44,37),(82,95),(145,51),(195,102),(186,27)):
            line(oak,a,b,a+2,b+2,a+6,b+1)
            line(grain,a+4,b+1,a+8,b)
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
        for x,y,w in ((91,81,22),(136,82,17),(175,88,25),(201,87,42)):
            d.polygon((x,y,x+w,y-2,x+w+14,y+3,x+3,y+4),night)
        for a,b,c in ((180,57,13),(211,47,25)):
            for j in range(0,27,5):
                line(grain,a,b+j,a+4,b+j+1,a+c,b+j)
                line(shadow,a+c-4,b+j+1,a+c+4,b+j)
            line(brass,a+3,b+5,a+1,b+16)
        for a in (94,139):
            line(cream,a,74,a+9,74)
            line(slate,a+4,79,a+10,79)
        line(cream,129,44,132,53,143,70)
        for x,y in ((208,49),(230,58),(165,64)):
            for k in (0,3,16,22):line(wood,x-3,y+k,x+11,y+k)
        for x,y in [(101,73),(145,76)]:
            line(pewter,x-7,y+2,x+7,y+2)
            line(steel,x-3,y+3,x-1,y+6)
        line(gold,115,72,124,44)
        line(ink,62,90,176,87)
        for x in range(9,245,29):line(iron,x,102,x+9,101)
    elif name=='Z2':
        # Cool glass and brass latches recede to the end of the hall.
        for x,y,h in ((6,26,75),(32,36,51),(51,43,36)):
            line(iron,x,y,x+1,y+h)
            line(steel,x,y,x+7,y+2)
            box(night,x+7,y+h//2,x+11,y+h//2+6)
            line(brass,x+8,y+h//2+2,x+10,y+h//2+2)
        d.polygon((178,106,190,105,227,109,205,114,179,113),ink)
        d.polygon((164,109,177,104,182,109,194,110,184,114,155,113),pewter)
        line(silver,148,110,166,111,175,108)
        line(grain,161,109,168,108,173,105)
        line('#efcea4',158,73,169,72,174,74)
        line(ink,159,74,166,75,170,74)
        line(grain,175,78,177,99,174,105,w=3)
        line(gold,158,79,159,95,156,103,w=2)
        line(cream,152,107,143,109,141,111)
        line(steel,74,48,87,48)
        line(steel,76,69,85,61)
        line(silver,155,76,155,103,152,107)
        for x,y in [(160,83),(166,94),(172,87),(175,105)]:
            line(cream,x,78,x,y,w=2);line(grain,x+2,79,x+2,y+1)
        for x,y in [(137,114),(145,118),(180,116),(194,110)]:
            d.ellipse((x,y,x+6,y+2),fill='#b6a189',outline=shadow)
        line(ink,90,32,90,76);line(pewter,72,74,110,74)
        for x in (8,30,47):line(wood,x,34,x,88)
    elif name=='Z3':
        # Match the lower hem, seams and shadow of the hanging quilt.
        d.polygon((47,108,161,106,207,115,89,121,43,116),night)
        for x in (46,75,104,148,177):
            line(slate,x+2,27,x+5,42,x+3,46,w=2)
            line(steel,x-1,27,x+1,41)
        for x,y in ((45,59),(67,38),(87,63),(120,47),(151,54)):
            line('#999094',x,y,x+8,y+10,x+13,y+14)
            line('#5e5966',x+1,y,x+9,y+10)
        line(iron,205,77,205,126)
        line(steel,210,71,244,51)
        line(slate,206,126,176,136,w=2)
        for x,y in ((39,61),(91,69),(145,54)):
            d.polygon((x,y-14,x+3,y,x+7,81,x+3,83,x+1,y+2),'#524f5e')
            line('#a7a0a0',x+4,y-3,x+6,y+7,x+8,78)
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
        # Curved zinc catches a broad sky and a thinner rail reflection.
        for y in (48,65,84):
            d.arc((50,y-8,130,y+8),42,125,fill=steel,width=3)
            d.arc((50,y-8,130,y+8),92,122,fill=pewter)
            line(iron,59,y+6,59,y+13,w=2)
            line(slate,117,y+6,117,y+11,w=3)
        for a,b in ((58,57),(65,89),(100,99),(117,52)):
            line(oak,a,b,a+5,b+2,a+5,b+6)
            line(grain,a+1,b,a+4,b+1)
        for a,b in ((85,66),(113,61),(139,65),(161,77),(179,84),(209,66)):
            line(brass,a,b,a+3,b+2)
        # Shadow of the actual rope comes down from the rail and meets the roof.
        line(night,130,108,144,113,180,121,204,124,221,118,241,114,w=2)
        line(iron,129,107,155,114,178,119)
        line(steel,144,111,180,111)
        line(slate,179,101,179,113,156,125,w=2)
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
