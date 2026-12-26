import sys,glob,os
from PIL import Image,ImageDraw,ImageFont
F=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',13);p=sys.argv[1];ids=sys.argv[3].split(',')
S=Image.new('RGB',(150*10,270*len(ids)))
for r,i in enumerate(ids):
  for c,g in enumerate(sorted(glob.glob(f'out/{p}-{i}_*.jpg'))):
    im=Image.open(g);im=im.resize((150,150*im.height//im.width)).crop((0,24,150,294));ImageDraw.Draw(im).text((2,2),os.path.basename(g)[3:-4],fill=(255,0,0),font=F,stroke_width=2,stroke_fill='white');S.paste(im,(c*150,r*270))
S.save('out/'+sys.argv[2],quality=85)
