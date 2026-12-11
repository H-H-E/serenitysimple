#!/usr/bin/env python3
"""Create source/export contact sheets for human review at intended UI scale."""
from pathlib import Path
import json,io
from PIL import Image,ImageDraw,ImageFont
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
sheets=json.loads((ROOT/'artwork/sheets.json').read_text())['sheets'];reg={a['id']:a for a in json.loads((ROOT/'artwork/registry.json').read_text())['assets']}
out=ROOT/'artwork/review';out.mkdir(parents=True,exist_ok=True)
for s in sheets:
 canvas=Image.new('RGB',(1600,1600),'#f4f1e9');draw=ImageDraw.Draw(canvas)
 for i,a in enumerate(s['assets']):
  entry=reg[a['id']];path=ROOT/entry['sourceImage'];original=Image.open(path).convert('RGBA');data=np.asarray(original).copy();data[data[:,:,3]<32]=0;original=Image.fromarray(data)
  if entry['fileFormat']=='svg':
   p=ROOT/'artwork/processed'/a['id']/'vector-preview.png'
   if p.exists():production=Image.open(p).convert('RGBA')
   else:
    import cairosvg
    production=Image.open(io.BytesIO(cairosvg.svg2png(url=str(ROOT/entry['file']),output_width=300,output_height=230))).convert('RGBA')
  else:production=Image.open(ROOT/entry['file']).convert('RGBA')
  x=i%4*400;y=i//4*320
  for offset,im in [(0,original),(200,production)]:
   im.thumbnail((180,245),Image.Resampling.LANCZOS);canvas.paste(im,(x+offset+(200-im.width)//2,y+10+(245-im.height)//2),im)
  draw.line((x+200,y+12,x+200,y+258),fill='#bcc7c0')
  draw.text((x+10,y+265),a['name'][:47],fill='#1d3034')
  draw.text((x+10,y+283),'Source',fill='#587078');draw.text((x+210,y+283),entry['fileFormat'].upper()+' / '+str(round(entry['optimizedBytes']/1024,1))+'KB',fill='#587078')
 canvas.save(out/(s['id']+'-comparison.webp'),quality=87,method=6)
print('Saved',len(sheets),'source-vs-production contact sheets to artwork/review/')
