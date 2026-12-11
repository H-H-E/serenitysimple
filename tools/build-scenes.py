#!/usr/bin/env python3
"""Compile declarative scene placements into tiny SVG shells referencing measured assets.

Desktop and portrait compositions have independent coordinates. The public renderer
mounts at most two shells; no image generation runs in the visitor's browser.
"""
from pathlib import Path
import json,math,html,collections
R=Path(__file__).resolve().parents[1]
OUT=R/'assets/scenes';OUT.mkdir(exist_ok=True,parents=True)
PAPER='#f4f1e9';INK='#1d3034';BLUE='#587078';NIGHT='#102b35';COPPER='#af633d';AMBER='#b97a38';MINERAL='#e2e5df'
manifest=json.loads((R/'artwork/asset-index.json').read_text())
regpath=R/'artwork/registry.json';registry=json.loads(regpath.read_text()) if regpath.exists() else {'assets':[]}
entries=registry.get('assets',registry) if isinstance(registry,dict)else registry
assets={a['id']:a for a in entries}
# Core art is positioned by narrative function. Detail assets are distributed into grounded study strips.
core={
'edge':[('landscape-foreground-crag-left',-95,840,680,200,8),('landscape-foreground-crag-right',1180,840,600,200,9)],
'fuel':[('infrastructure-a-horizontal-gas-separator-vessel',900,530,365,235,3),('infrastructure-a-gas-pressure-regulator-skid',1120,620,370,245,4),('infrastructure-a-metering-station-shelter',740,440,230,190,2),('infrastructure-a-instrumentation-mast',1390,290,110,350,2),('infrastructure-a-pipeline-right-angle-manifold',750,680,295,195,5),('landscape-b-wide-asymmetric-mountain-ridge',700,335,900,190,1),('foreground-a-close-pipeline-bend-framing-right',1350,780,430,360,8)],
'conversion':[('machinery-b-diesel-engine-cylinder-block',710,420,310,340,3),('machinery-b-diesel-alternator-assembly',820,650,220,180,4),('machinery-a-conceptual-integrated-fuel-cell-enclosure',1140,420,345,345,3),('machinery-b-exhaust-muffler-assembly',740,340,190,120,2),('machinery-a-conceptual-planar-ceramic-stack',1280,660,190,170,4),('foreground-b-enclosure-sliding-panel-left',680,840,300,270,8),('foreground-b-enclosure-sliding-panel-right',1380,820,300,280,8)],
'system':[('machinery-a-bolted-base-frame',890,700,570,220,3),('machinery-a-conceptual-planar-ceramic-stack',1020,450,360,290,4),('machinery-a-lifted-enclosure-roof-panel',900,255,530,200,5),('machinery-a-ventilated-enclosure-side-panel',1350,420,230,350,4),('machinery-a-air-inlet-filter-housing',760,555,170,180,3),('machinery-a-centrifugal-air-blower',850,570,170,200,4),('machinery-a-fuel-conditioning-cartridge',850,365,170,160,3),('machinery-a-tubular-heat-recuperator',1410,650,150,185,4),('machinery-a-power-electronics-module',1170,785,210,145,5)],
'electrochemistry':[('science-porous-ceramic-electrode-tile',850,340,590,170,2),('science-dense-ceramic-electrolyte-tile',850,520,590,100,3),('science-layered-ceramic-cross-section-specimen',1260,775,210,160,5),('science-microstructure-ceramic-grain-cluster',760,775,230,150,5)],
'footprint':[('foreground-b-ceramic-plate-closeup-left-edge',690,850,230,200,6),('editorial-vernier-caliper-instrument',1320,820,200,170,5)],
'performance':[('machinery-a-conceptual-integrated-fuel-cell-enclosure',1280,570,270,260,3),('technical-analog-pressure-gauge-without-text',1320,385,130,130,2),('technical-analog-temperature-dial-without-text',1460,385,130,130,2)],
'impact':[('environment-acoustic-measurement-microphone',1250,770,150,150,5),('environment-fuel-volume-measuring-tank',1370,740,180,180,5),('environment-single-vehicle-side-silhouette',880,820,180,100,4),('environment-mature-deciduous-tree',700,760,150,210,4)],
'oil-gas':[('applications-a-remote-gas-processing-site',870,420,630,370,3),('infrastructure-a-compact-pumpjack',700,490,250,260,4),('applications-a-single-gas-gathering-wellpad',1150,700,290,200,5),('infrastructure-a-communications-antenna-tower',1420,210,125,330,2),('landscape-b-wide-asymmetric-mountain-ridge',590,300,1100,200,1),('foreground-a-close-pipeline-bend-framing-left',650,810,500,260,8)],
'data-centres':[('applications-a-open-data-center-structural-section',810,310,730,540,3),('applications-a-server-rack-front-view',1060,460,135,250,4),('applications-a-server-rack-rear-view',1200,460,140,250,4),('applications-a-computer-room-cooling-unit',1380,590,150,210,4),('applications-a-data-center-coolant-manifold',850,660,180,170,5),('foreground-a-vertical-engraved-steel-column',1510,120,160,920,9)],
'distributed':[('applications-b-remote-community-cluster-of-houses',890,465,520,350,3),('applications-b-small-community-utility-building',740,660,240,200,4),('applications-b-rental-generator-trailer',1020,480,500,340,3),('applications-b-open-pit-mine-terrace',800,420,690,420,3),('applications-b-mining-haul-truck',1170,730,220,150,4),('landscape-b-layered-shale-bluff',680,340,1000,250,1)],
'research':[('editorial-architectural-laboratory-workbench',760,650,750,265,3),('editorial-small-laboratory-microscope',780,445,200,230,4),('editorial-electrochemical-testing-workstation',1060,440,260,250,4),('editorial-programmable-laboratory-furnace',1360,475,200,225,4),('science-material-sample-tray',1010,650,250,110,5),('foreground-b-laboratory-partition-right-column',1530,200,130,850,8)],
 'team':[('foreground-b-portrait-plinth-left-support',20,800,250,330,4),('foreground-b-portrait-plinth-right-support',1350,800,250,330,4)],
'momentum':[('editorial-aviation-terminal-silhouette',940,370,470,270,2),('applications-a-electric-airport-service-cart',1150,600,280,160,3),('applications-a-airport-ground-support-charging-unit',840,630,240,200,4),('editorial-interlocking-structural-collaboration-joint',1330,760,170,170,4)],
'future':[('applications-a-modular-data-center-exterior',1110,500,330,210,3),('applications-b-remote-community-cluster-of-houses',700,670,310,210,4),('applications-a-small-pipeline-compressor-facility',1050,760,310,180,5),('applications-b-mine-conveyor-transfer-tower',1380,570,170,290,4),('landscape-alpine-ridgeline',600,330,1100,250,1),('foreground-a-right-edge-rocky-foreground-ledge',1210,875,500,200,8)],
'contact':[]}
copy=json.loads((R/'data/scenes-copy.json').read_text());scene_ids=[s['id'] for s in copy]
used={x[0]for s in core.values()for x in s};extras=collections.defaultdict(list)
# Balance useful secondary detail between appropriate scenes; keep cover, people and charts uncluttered.
assign={'landscape':['fuel','oil-gas','future','contact'],'industrial-infrastructure':['fuel','oil-gas','future'],'fuel-cell-machinery':['system','conversion','research'],'scientific-microscopic':['electrochemistry','research'],'industrial-applications':['data-centres','distributed','future','momentum'],'foreground-transition':['fuel','system','data-centres','research','future','contact'],'editorial-milestones':['research','momentum'],'environment-comparison':['impact','future'],'technical-details':['system','research','performance']}
for a in manifest:
 if a['id'] in used:continue
 candidates=assign.get(a['category']) or [i for i in a['scenes']if i not in ['edge','team','performance','footprint']]or['research']
 candidates=[i for i in candidates if i!='contact'] or ['future']
 dest=min(candidates,key=lambda i:len(extras[i])+len(core.get(i,[])))
 extras[dest].append(a['id'])
def plane(content,depth=1,pan=-4,rise=0,zoom=0):return f'<g class="plane" data-depth="{depth}" data-pan="{pan}" data-rise="{rise}" data-zoom="{zoom}">{content}</g>'
def ground(mobile=False,lab=False):
 if mobile:
  return '<path d="M-50 1420 480 1160 990 1430 450 1810Z" fill="#e2e5df"/>'+''.join(f'<path d="M-100 {1440+i*30}Q400 {1260+i*25} 1000 {1500+i*25}" fill="none" stroke="#b9c0b8" stroke-width="1"/>'for i in range(12))
 if lab:
  return '<path d="M690 820 1200 525 1730 830 1200 1130Z" fill="#e2e5df"/>'+''.join(f'<path d="M{690+i*65} {820-i*37}l530 305" stroke="#b9c0b8" fill="none"/>'for i in range(10))
 return '<path d="M690 950 760 720 1000 590 1380 630 1660 500 1700 1000Z" fill="#e2e5df"/>'+''.join(f'<path d="M{640-i*11} {960+i*15}Q920 {570+i*22} 1200 {780+i*16}T1720 {620+i*20}" fill="none" stroke="#a9b5b0" stroke-width="1"/>'for i in range(12))
def image(asset,x,y,w,h,depth=3,extrastr='',opacity=1):
 a=assets.get(asset)
 if not a:return ''
 f=a.get('file');
 if not f or not(R/f).exists():return ''
 align='xMinYMax' if ('foreground' in asset and 'left' in asset) else 'xMaxYMax' if ('foreground' in asset and 'right' in asset) else 'xMidYMax'
 return plane(f'<g data-asset="{asset}" {extrastr}><image href="/{f}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="{align} meet" opacity="{opacity}"/></g>',depth,-2.3,depth*.6,.002)
def box(x,y,side,fill=MINERAL):
 dx=side*.5;dy=side*.28
 return f'<g><path d="M{x} {y}l{side} 0 {dx} {-dy} {-side} 0Z" fill="{PAPER}" stroke="{INK}"/><path d="M{x} {y}v{-side}l{side} 0v{side}Z" fill="{fill}" stroke="{INK}"/><path d="M{x+side} {y}l{dx} {-dy}v{-side}l{-dx} {dy}Z" fill="{BLUE}" stroke="{INK}"/><path d="M{x} {y-side}l{dx} {-dy}h{side}l{-dx} {dy}Z" fill="{PAPER}" stroke="{INK}"/></g>'
def precise(sid,mobile):
 x,y,scale=(55,1170,1.13)if mobile else(740,315,1)
 content=''
 if sid=='electrochemistry':
  content='<path d="M60 110H620V430H60Z" fill="none" stroke="#b9c0b8"/>'
  content+='<rect x="85" y="125" width="510" height="70" fill="#587078"/><rect x="85" y="200" width="510" height="80" fill="#e2e5df" stroke="#1d3034"/><rect x="85" y="285" width="510" height="70" fill="#af633d"/>'
  content+=''.join(f'<circle cx="{cx}" cy="{cy}" r="3" fill="#f4f1e9"/>'for cy in[140,163,183,301,322,342]for cx in range(102,585,23))
  content+='<g fill="#1d3034" font-size="14"><text x="90" y="105">AIR ELECTRODE</text><text x="100" y="246">Dense electrolyte</text><text x="90" y="380">FUEL ELECTRODE</text></g>'
  for cx in[340,405,470,535]:
   content+=f'<path d="M{cx} 162V322m-6-8 6 8 6-8" fill="none" stroke="#587078" stroke-width="2"/><circle data-ion="{cx/900:.3f}" cx="{cx}" cy="180" r="5" fill="#587078" stroke="#f4f1e9"/>'
  content+='<path d="M80 325H25V35H655V160H600" fill="none" stroke="#b97a38" stroke-width="3" class="signal"/><rect x="280" y="17" width="120" height="36" fill="#f4f1e9" stroke="#1d3034"/><text x="340" y="40" text-anchor="middle" fill="#1d3034" font-size="14">External load</text><path d="M105 402H490m-8-5 8 5-8 5" fill="none" stroke="#1d3034" stroke-width="2" class="flow"/><text x="105" y="427" fill="#1d3034" font-size="14">Fuel in → products out</text><text x="412" y="19" fill="#1d3034" font-size="13">Electrons →</text><text x="358" y="249" fill="#1d3034" font-size="13">O²⁻ ↓</text>'
  # The exact diagram replaces generated porous tiles in this view.
 elif sid=='footprint':
  scale=.95 if not mobile else .66;x,y=(715,340)if not mobile else(15,1050)
  for i,(vol,label,fill)in enumerate([(20,'Conventional SOFC',MINERAL),(15,'Diesel',MINERAL),(1,'Serenity target','#c9956a')]):
   size=85*vol**(1/3);cx=[25,315,615][i];content+=box(cx,365,size,fill)+f'<text x="{cx}" y="410" fill="{INK}" font-size="17">{vol} m³</text><text x="{cx}" y="436" fill="{INK}" font-size="13">{label}</text>'
  content+='<text x="25" y="480" font-size="12" fill="#4b6065">300 kW comparison • volumes to scale • development target</text>'
 elif sid=='impact':
  x,y,scale=(780,245,1)if not mobile else(100,1170,.59)
  pts=[]
  for row in range(25):
   for col in range(40):
    cx=col*16;cy=row*13;pts.append(f'M{cx},{cy}h8v5h-8z')
  content=f'<path d="{" ".join(pts)}" fill="#587078" opacity=".7"/><path d="M0 338H630" stroke="#af633d"/><text x="0" y="370" fill="#1d3034" font-size="18">1,000 units</text><text x="0" y="394" fill="#4b6065" font-size="13">Modeled deployment scenario</text><text x="630" y="370" text-anchor="end" fill="#1d3034" font-size="18">8,000 t CO₂ / year</text>'
 elif sid in ['fuel','oil-gas','future','distributed','contact']:
  x,y,scale=(0,0,1)
  d='M580 1020C660 820 1020 940 1080 760S1390 870 1550 700'if not mobile else'M-20 1660C260 1560 750 1630 720 1420S430 1270 900 1200'
  content=f'<path d="{d}" stroke="{PAPER}" stroke-width="8" fill="none"/><path d="{d}" stroke="{COPPER}" stroke-width="2" fill="none" class="flow"/>'
  if sid=='future':
   content+='<path d="M1080 760C920 720 920 660 850 670M1230 770C1350 700 1380 670 1400 640" stroke="#af633d" stroke-width="1.5" fill="none"/>' if not mobile else''
 elif sid=='system':
  content='<path data-system="fuel" d="M90 335V210H280V265" stroke="#af633d" stroke-width="3" class="flow system-part"/><path data-system="air" d="M65 390H340V310" stroke="#587078" stroke-width="3" class="flow system-part"/><path data-system="power" d="M440 320V480H680" stroke="#b97a38" stroke-width="3" class="signal system-part"/><path data-system="heat" d="M540 310H700V410H550" stroke="#af633d" stroke-width="1.5" stroke-dasharray="3 4" fill="none" class="system-part"/>'
 return f'<g class="exact-geometry" transform="translate({x} {y}) scale({scale})">{content}</g>'if content else''
extras['research']+=['science-porous-ceramic-electrode-tile','science-dense-ceramic-electrolyte-tile']
configs=[]
for sid in scene_ids:
 conf={'id':sid,'viewBox':{'desktop':[0,0,1600,1000],'mobile':[0,0,900,1800]},'readingPocket':{'desktop':[100,140,550,620],'mobile':[55,200,790,780]},'camera':{'function':'normalized scroll, reversible','rest':[0,.76],'transition':[.76,1]},'transition':(['ridge','aperture','shutters','slab','aperture','column','ridge','column','grid','column','slab','column','column','ridge','ridge','none'][scene_ids.index(sid)]),'logicalDepthGroups':['atmosphere','distant-terrain','distant-infrastructure','primary-environment','central-subject','technical-details','energy-pathways','midground','foreground','near-camera'],'assets':[],'detailAssets':extras[sid]}
 for asset,x,y,w,h,d in core.get(sid,[]):
  # Portrait scenes are regrouped beneath stable copy, not a crop of the desktop stage.
  mx=(x-700)*1.02+25;my=1070+(y-350)*.9;mw=w*1.06;mh=h*1.06
  if sid=='edge':mx=(x+80)*.64;my=1410+(y-535)*.57;mw=w*.78;mh=h*.78
  if sid=='system':my+=145
  if sid=='team':my=1560;mx=0 if x<100 else 650;mw=250;mh=250
  if sid=='contact':mx=(x-650)*1.1;my=1080+(y-460)*1.0
  conf['assets'].append({'id':asset,'depth':d,'desktop':[x,y,w,h],'mobile':[round(mx),round(my),round(mw),round(mh)],'anchor':'bottom-center','role':'narrative primary or framing','status':'available'if asset in assets else'awaiting-generation'})
 configs.append(conf)
for conf in configs:
 sid=conf['id']
 for mobile in [False,True]:
  W,H=(900,1800)if mobile else(1600,1000)
  body=f'<rect width="{W}" height="{H}" fill="{PAPER}"/>'
  if sid=='edge':
   if mobile:
    body+=plane('<image href="/assets/universe/hero-base-mobile.v1.webp" x="-400" y="650" width="1700" height="1150" preserveAspectRatio="xMidYMax slice"/>',.4,-2,0,.01)
    body+=f'<text x="450" y="1170" text-anchor="middle" fill="{INK}" font-family="Commissioner,Arial,sans-serif" font-size="156" font-weight="230" letter-spacing="3">SERENITY</text>'
   else:
    body+=plane('<image href="/assets/universe/hero-base.v1.webp" x="-15" y="0" width="1630" height="1087" preserveAspectRatio="xMidYMax slice"/>',.4,-2,0,.01)
    body+=f'<text x="800" y="670" text-anchor="middle" fill="{INK}" font-family="Commissioner,Arial,sans-serif" font-size="290" font-weight="230" letter-spacing="4">SERENITY</text>'
   horizon='M0 490 70 460 145 500 220 513 305 603 420 661 530 635 610 658 720 735 900 769 1055 680 1160 685 1270 630 1350 602 1450 610 1536 592V1024H0Z'
   if mobile:
    body+='<svg x="-400" y="650" width="1700" height="1150" viewBox="0 0 1536 1024"><defs><clipPath id="hero-ridge"><path d="'+horizon+'"/></clipPath></defs><image href="/assets/universe/hero-base-mobile.v1.webp" width="1536" height="1024" clip-path="url(#hero-ridge)"/></svg>'
   else:
    body+='<svg x="-15" y="0" width="1630" height="1087" viewBox="0 0 1536 1024"><defs><clipPath id="hero-ridge"><path d="'+horizon+'"/></clipPath></defs><image href="/assets/universe/hero-base.v1.webp" width="1536" height="1024" clip-path="url(#hero-ridge)"/></svg>'
  elif sid=='contact':
   if mobile:body+=plane('<image href="/assets/universe/hero-base-mobile.v1.webp" x="-400" y="900" width="1700" height="1130" preserveAspectRatio="xMidYMax slice"/>',.3,-1,0,.004)
   else:body+=plane('<image href="/assets/universe/hero-base.v1.webp" x="600" y="215" width="1200" height="800" preserveAspectRatio="xMidYMax slice"/>',.3,-1,0,.004)
  elif sid in ['team','performance']:
   body+=f'<path d="M0 {H-90}H{W}" stroke="#b9c0b8"/>'
  else:body+=plane(ground(mobile,sid in ['conversion','system','electrochemistry','footprint','data-centres','research']),1,-1,0,.001)
  # Grounding architecture: native construction lines place machinery in a common coordinate system.
  if sid in ['data-centres','research']and not mobile:
   body+=plane('<path d="M725 800V320L1210 40 1650 300V810M725 320 1180 590 1650 300M1180 590V1050" fill="none" stroke="#b9c0b8" stroke-width="1.5"/>',2,-1,0,.001)
  for item in sorted(conf['assets'],key=lambda a:a['depth']):
   asset=item['id'];rect=item['mobile'if mobile else'desktop'];d=item['depth'];extra=''
   if mobile and sid in ['electrochemistry','performance']:continue
   if sid=='electrochemistry'and 'tile'in asset:continue
   if sid=='system':
    if'roof'in asset:extra='data-explode="0,-95"'
    elif'side-panel'in asset:extra='data-explode="75,-10"'
    elif'stack'in asset:extra='data-explode="0,-30"'
   if sid=='distributed':
    app='rental'if'rental'in asset else'mining'if('mine'in asset or'mining'in asset)else'utilities'
    if'landscape'in asset:app=''
    if app:extra=f'data-application="{app}"'+(' hidden=""'if app!='utilities'else'')
   # High foreground layers are rendered last, after precision pathways below.
   body+=image(asset,*rect,d,extra)
  body+=precise(sid,mobile)
  # A small scientific instrument/sample rail gives every secondary component a coherent place.
  group=conf['detailAssets']
  for j,aid in enumerate(group):
   if mobile and sid in ['electrochemistry','performance']:continue
   if mobile:
    cols=6;w=125;h=90;x=50+(j%cols)*135;y=1630+(j//cols)*105
    # Only a bounded subset is mounted in portrait compositions; all assets remain in the desktop atlas.
    if j>=6:continue
   else:
    cols=10;w=72;h=54;x=735+(j%cols)*84;y=877+(j//cols)*57
    if j>=20:y=820+(j%10)*0;x=735+(j%10)*84
   body+=image(aid,x,y,w,h,2,opacity=.88)
  if sid not in ['edge','team','performance']:
   # Construction ticks are exact linework and are never counted as extra assets.
   yy=1730 if mobile else 982;xx=50 if mobile else 730
   body+=f'<path d="M{xx} {yy}H{W-30}" stroke="#b9c0b8" stroke-width="1"/>'+''.join(f'<path d="M{xx+i*28} {yy-3}v6" stroke="#b9c0b8"/>'for i in range(26))
  if mobile and sid in ['research','momentum']:
   background,composition=body.split('/>',1)
   body=background+'/>'+f'<g class="portrait-composition">{composition}</g>'
  svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="{"xMidYMax meet"if mobile else"xMidYMid slice"}" aria-hidden="true" data-scene="{sid}" font-family="Commissioner,Arial,sans-serif">{body}</svg>'
  (OUT/f'{sid}.{"mobile"if mobile else"desktop"}.svg').write_text(svg)
(R/'data/scenes.json').write_text(json.dumps({'version':1,'scenes':configs},indent=2))
actual=set()
for f in OUT.glob('*.svg'):
 import re
 actual.update(re.findall('data-asset="([^"]+)"',f.read_text()))
(R/'artwork/scene-usage.json').write_text(json.dumps({'generatedAssetsMountedInAtLeastOneScene':len(actual),'assetIds':sorted(actual),'plannedCount':len(manifest),'unplaced':[a['id']for a in manifest if a['id']not in actual]},indent=2))
print(f'Compiled32 scene shells; {len(actual)} generated assets referenced; {len(manifest)-len(actual)} pending or unplaced.')
