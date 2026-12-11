#!/usr/bin/env python3
"""Create labeled visual review sheets from the actual final browser captures."""
from pathlib import Path
import json,argparse,math
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[2]
VIEWPORTS=[(1920,1080),(1440,900),(1366,768),(768,1024),(390,844),(375,667)]
ap=argparse.ArgumentParser();ap.add_argument('--directory',type=Path,default=ROOT/'docs/qa-final');a=ap.parse_args();out=a.directory/'contact-sheets';out.mkdir(parents=True,exist_ok=True)
try:font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
except OSError:font=ImageFont.load_default()
names=[r['id'] for r in json.loads((ROOT/'data/scenes.json').read_text())['scenes']]
def sheet(files,labels,path,cols,width):
 if not all(p.exists() for p in files):return
 ratio=Image.open(files[0]).height/Image.open(files[0]).width;cellh=round(width*ratio)+30;rows=math.ceil(len(files)/cols)
 canvas=Image.new('RGB',(cols*width,rows*cellh),(244,241,233));draw=ImageDraw.Draw(canvas)
 for i,(p,label) in enumerate(zip(files,labels)):
  x=(i%cols)*width;y=(i//cols)*cellh;im=Image.open(p).convert('RGB');im.thumbnail((width-12,cellh-30));canvas.paste(im,(x+6,y+26));draw.text((x+8,y+4),label,font=font,fill=(29,48,52))
 canvas.save(path,'JPEG',quality=86,optimize=True)
for w,h in VIEWPORTS:
 key=f'{w}x{h}';sheet([a.directory/f'{key}_s{i+1:02d}_rest.webp' for i in range(16)],[f'{i+1:02d} {name}' for i,name in enumerate(names)],out/f'{key}_rest.jpg',4,400 if w>800 else 300)
 for batch in range(3):
  files=[];labels=[]
  for i in range(batch*5,batch*5+5):
   for stop in ['start','middle','end']:
    files.append(a.directory/f'{key}_t{i+1:02d}_{stop}.webp');labels.append(f'{i+1:02d} {names[i]} / {stop}')
  sheet(files,labels,out/f'{key}_transitions_{batch+1}.jpg',3,400 if w>800 else 260)
print('Contact sheets',len(list(out.glob('*.jpg'))))
