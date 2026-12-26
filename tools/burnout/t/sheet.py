import sys,glob,os
from PIL import Image,ImageDraw
# sheet.py out.jpg height cols names...
from PIL import ImageFont
F=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',15)
o,h,c,*n=sys.argv[1:];h=int(h);c=int(c);I=[]
for f in n:
  for g in sorted(glob.glob('out/'+f+'.jpg')):
    im=Image.open(g);im=im.resize((im.width*h//im.height,h));ImageDraw.Draw(im).text((4,4),os.path.basename(g)[:-4],fill=(255,0,0),font=F);I.append(im)
w=max(i.width for i in I);r=-(-len(I)//c);S=Image.new('RGB',(w*c,h*r))
for k,i in enumerate(I):S.paste(i,(k%c*w,k//c*h))
S.save('out/'+o,quality=85)
