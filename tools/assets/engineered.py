#!/usr/bin/env python3
"""Forty small vector-native diagrams: exact relationships, not inferred machine blueprints."""
from __future__ import annotations
from pathlib import Path
import gzip
import hashlib
import io
import json
import math
import subprocess
import xml.etree.ElementTree as ET
from html import escape
import cairosvg
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
P = json.loads((ROOT / 'artwork/visual-constitution.json').read_text())['palette']
G, B, I, M, A, C = (P[n] for n in ('graphite', 'blue', 'ivory', 'mineral', 'amber', 'copper'))
SOURCE = ROOT / 'artwork/geometry'
OUTPUT = ROOT / 'assets/universe/engineered'
SOURCE.mkdir(parents=True, exist_ok=True)
OUTPUT.mkdir(parents=True, exist_ok=True)
ENTRIES = []
NETL = 'https://www.netl.doe.gov/carbon-management/sofc/operating-principle'
COMPANY = 'https://www.serenitypower.ca/#technology'
IMPACT = 'https://www.serenitypower.ca/#impact'


def f(number):
    return f'{number:.2f}'.rstrip('0').rstrip('.')


def line(x1, y1, x2, y2, color=G, width=1.2, extra=''):
    return f'<path d="M{f(x1)} {f(y1)}H{f(x2)}" stroke="{color}" stroke-width="{width}" {extra}/>' if y1 == y2 else f'<path d="M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}" fill="none" stroke="{color}" stroke-width="{width}" {extra}/>'


def path(d, color=G, width=1.2, fill='none', extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{color}" stroke-width="{width}" {extra}/>'


def rect(x, y, width, height, fill=I, stroke=G, sw=1.2, extra=''):
    return f'<rect x="{f(x)}" y="{f(y)}" width="{f(width)}" height="{f(height)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'


def text(x, y, content, size=13, color=G, anchor='middle'):
    # A local/system fallback supports the chemical superscript-minus glyph in
    # standalone SVG images. No font file or network request is embedded.
    return f'<text x="{f(x)}" y="{f(y)}" fill="{color}" stroke="none" font-family="DejaVu Sans,sans-serif" font-size="{size}" text-anchor="{anchor}">{escape(content)}</text>'


def circle(x, y, radius, fill=I, stroke=G, sw=1.2):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(radius)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def arrow(x1, y1, x2, y2, color=A, width=2):
    angle = math.atan2(y2 - y1, x2 - x1)
    length = 7
    a = (x2 - length * math.cos(angle - .42), y2 - length * math.sin(angle - .42))
    b = (x2 - length * math.cos(angle + .42), y2 - length * math.sin(angle + .42))
    return line(x1, y1, x2, y2, color, width) + path(f'M{f(a[0])} {f(a[1])}L{f(x2)} {f(y2)} {f(b[0])} {f(b[1])}', color, width)


def cube(x, y, side, fill=I, accent=B):
    dx, dy = side * .55, -side * .32
    return (path(f'M{f(x)} {f(y)}h{f(side)}v{f(side)}h-{f(side)}Z', G, 1.2, fill)
            + path(f'M{f(x)} {f(y)}l{f(dx)} {f(dy)}h{f(side)}l-{f(dx)} {f(-dy)}Z', G, 1.2, M)
            + path(f'M{f(x+side)} {f(y)}l{f(dx)} {f(dy)}v{f(side)}l-{f(dx)} {f(-dy)}Z', G, 1.2, accent))


def emit(name, title, description, body, *, size=(640, 360), scenes, category='scientific', scale='Conceptual diagram; no engineering dimensions or proprietary configuration implied.', sources=(), claims=(), geometry=None, animation=('transform', 'path-reveal'), dependencies=()):
    asset_id = 'engineered-' + name
    width, height = size
    markup = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc"><title id="title">{escape(title)}</title><desc id="desc">{escape(description)}</desc>{body}</svg>'
    source = SOURCE / f'{asset_id}.svg'
    output = OUTPUT / f'{asset_id}.svg'
    source.write_text(markup)
    subprocess.run(['node', str(ROOT / 'tools/assets/optimize-svg.mjs'), str(source), str(output), asset_id, '2'], check=True)
    binary = output.read_bytes()
    ET.fromstring(binary)
    preview = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=binary, output_width=width, output_height=height))).convert('RGBA')
    bounds = list(preview.getchannel('A').getbbox() or (0, 0, width, height))
    ENTRIES.append({
        'id': asset_id, 'name': title, 'category': category,
        'sourceImage': str(source.relative_to(ROOT)), 'generationPrompt': 'Vector-native geometry authored by tools/assets/engineered.py. ' + description,
        'referenceImage': None, 'intendedScenes': list(scenes), 'viewBox': [0, 0, width, height],
        'anchors': {'center': [width / 2, height / 2], 'ground': [(bounds[0]+bounds[2])/2, bounds[3]]},
        'physicalOrConceptualScale': scale, 'depthPlane': 'technical-details', 'palette': list(P.values()),
        'boundingBox': bounds, 'file': str(output.relative_to(ROOT)), 'fileFormat': 'svg',
        'optimizedBytes': len(binary), 'compressedTransferBytes': len(gzip.compress(binary, mtime=0)),
        'svgPathCount': binary.count(b'<path'), 'animationCapabilities': list(animation),
        'dependencies': list(dependencies), 'reuseOpportunities': list(scenes),
        'sources': list(sources), 'claimIds': list(claims), 'mathematicalGeometry': geometry,
        'provenance': {'method': 'engineered-svg', 'provider': 'authored mathematical geometry', 'authenticity': 'generic educational diagram, not a Serenity proprietary blueprint'},
        'sha256': hashlib.sha256(binary).hexdigest(),
    })


# Generic oxide-ion SOFC. Anode at left, cathode at right: ions go left through
# the electrolyte; electrons go right through the EXTERNAL load circuit.
layers = rect(190, 120, 65, 150, M) + rect(255, 120, 55, 150, I) + rect(310, 120, 65, 150, B)
wire = path('M220 120V55H270l8-10 12 20 12-20 12 20 12-20 8 10H345V120', A, 2)
body = layers + wire + arrow(235, 55, 260, 55) + arrow(345, 85, 345, 115)
body += arrow(345, 185, 220, 185, B, 2) + text(282, 173, 'O²⁻', 18, G)
body += arrow(70, 210, 185, 210, C) + arrow(475, 210, 380, 210, B)
body += text(125, 194, 'Fuel') + text(430, 194, 'Air') + text(295, 28, 'External electron circuit + load')
body += text(222, 294, 'Anode') + text(282, 316, 'Electrolyte') + text(345, 294, 'Cathode') + text(390, 77, 'e⁻', 18, A)
emit('sofc-section', 'Oxide-ion SOFC principle', 'Oxygen ions travel from the cathode through the electrolyte to the anode. Electrons leave the anode through an external load and return to the cathode. Fuel and air are separate.', body, scenes=['conversion', 'system', 'electrochemistry'], sources=[NETL], claims=['sofc-principle', 'sofc-hydrogen-equations'])

for name, title, color, porous, desc in [
    ('cathode-layer', 'Porous oxygen electrode', B, True, 'Conceptual porous cathode. Oxygen is reduced at this electrode; pores allow gas access. This is not a micrograph.'),
    ('electrolyte-layer', 'Dense oxide-ion electrolyte', I, False, 'Dense electrolyte separates the gas streams and conducts oxide ions. This diagram does not specify material, thickness or electronic leakage.'),
    ('anode-layer', 'Porous fuel electrode', M, True, 'Conceptual porous anode where hydrogen oxidation can release electrons. This is not a micrograph or verified proprietary material.')]:
    body = rect(50, 60, 380, 130, color)
    if porous:
        body += ''.join(circle(74 + col * 44 + (row % 2) * 12, 82 + row * 37, 6 + (col % 3), I, G, .8) for row in range(3) for col in range(8))
    else:
        body += ''.join(line(x, 78, x, 172, B, .8) for x in range(80, 420, 32))
        body += arrow(365, 125, 110, 125, B, 2)
    body += text(240, 223, title)
    emit(name, title, desc, body, size=(480, 250), scenes=['system', 'electrochemistry', 'research'], sources=[NETL])

body = path('M95 205V80H240l10-12 15 24 15-24 15 24 15-24 10 12H505V205', A, 2)
body += rect(65, 205, 60, 25, M) + rect(475, 205, 60, 25, B)
body += arrow(135, 80, 205, 80) + arrow(425, 80, 490, 80)
body += text(95, 260, 'Anode') + text(505, 260, 'Cathode') + text(280, 52, 'Load') + text(320, 180, 'Electrons travel in the wire. Ions do not.', 15)
emit('electron-circuit', 'External electron path', 'Anode electrons pass through an external electrical load to the cathode. The oxide-ion route is inside the separate electrolyte.', body, scenes=['electrochemistry', 'performance'], sources=[NETL])

equations = [
    ('hydrogen-oxidation', 'Hydrogen oxidation at the anode', 'H₂ + O²⁻ → H₂O + 2e⁻', 'One hydrogen molecule reacts with one oxide ion; atoms and charge balance.', C),
    ('oxygen-reduction', 'Oxygen reduction at the cathode', 'O₂ + 4e⁻ → 2O²⁻', 'Molecular oxygen accepts four electrons to form two oxide ions; atoms and charge balance.', B),
    ('net-hydrogen-reaction', 'Net hydrogen reaction', '2H₂ + O₂ → 2H₂O', 'The ideal net reaction for hydrogen fuel. This equation is not a zero-carbon claim for hydrocarbon operation.', G),
]
for name, title, equation, description, color in equations:
    body = text(320, 65, title, 16) + text(320, 155, equation, 34, color) + line(80, 205, 560, 205, color, 1.2)
    emit(name, title, description, body, size=(640, 250), scenes=['electrochemistry', 'research'], sources=[NETL], claims=['sofc-hydrogen-equations'])

for name, title, color, desc in [
    ('fuel-manifold', 'Conditioned fuel distribution', C, 'A conceptual conditioned-fuel supply branches to three stack inlets. No untreated gas compatibility is implied.'),
    ('air-manifold', 'Air distribution', B, 'A separate air supply branches to three cathode inlets. This path does not carry fuel or electrons.'),
    ('exhaust-collector', 'Exhaust collection', G, 'Separate conceptual exhaust outlets join a collection path. Hydrocarbon operation is not zero-emission.')]:
    body = path('M50 130H180M180 55V205M180 55H400M180 130H400M180 205H400', color, 2)
    for y in (55, 130, 205):
        body += rect(400, y - 20, 55, 40, M, color) + (arrow(370, y, 300, y, color) if name=='exhaust-collector' else arrow(300, y, 370, y, color))
    body += text(250, 250, title)
    emit(name, title, desc, body, size=(500, 280), scenes=['fuel', 'system', 'electrochemistry'], sources=[NETL], claims=['fuel-flexibility'])

body = rect(130, 45, 380, 210, I)
for y in (85, 145, 205):
    body += arrow(65, y, 565, y, C)
for y in (115, 175, 235):
    body += arrow(565, y, 65, y, B)
body += text(320, 295, 'Heat exchange across separated channels')
emit('heat-recuperator', 'Separated heat-exchange channels', 'Conceptual counter-flow heat recuperation with separated gas streams. Arrows distinguish opposing flows; no thermal efficiency is asserted.', body, scenes=['system', 'research'], category='machinery')

body = rect(50, 100, 100, 100, M) + rect(260, 100, 100, 100, I) + rect(470, 100, 100, 100, B)
body += arrow(160, 150, 250, 150) + arrow(370, 150, 460, 150)
body += text(100, 235, 'Stack DC') + text(310, 235, 'Power electronics') + text(520, 235, 'Site load')
body += text(310, 62, 'Electrical route; conceptual integration')
emit('dc-power-path', 'Electrical power integration', 'Conceptual DC output from a cell stack passes through power electronics to a site load. No exact conversion architecture or rating is specified.', body, scenes=['system', 'data-centres', 'distributed'], category='energy')

# All three volume shapes share the same parallel projection and cube-root scale.
for name, label, volume, status in [('volume-diesel', 'Diesel', 15, 'Company comparator'), ('volume-conventional-sofc', 'Conventional SOFC', 20, 'Company comparator'), ('volume-serenity-target', 'Serenity target', 1, 'Development target')]:
    side = 44 * volume ** (1 / 3)
    body = cube(55, 170 - side, side, I, B) + text(155, 213, f'{label}: {volume} m³', 16) + text(155, 240, status, 12)
    emit(name, label + ' equivalent volume', 'Equivalent cube, not equipment shape. The comparison refers to the source site’s 300 kW target row.', body, size=(320, 270), scenes=['footprint', 'performance'], category='comparison', sources=[COMPANY], claims=['system-volume', 'volume-baselines'], scale=f'{volume} m³ represented as an equivalent cube with side proportional to cube root of volume.', geometry={'volumeCubicMetres': volume, 'sideCoordinateUnits': side, 'sideFormula': '44 * cbrt(volume)', 'sameProjectionAcrossVolumes': True})

body = ''
for x, label, volume in [(40, 'Conventional SOFC', 20), (280, 'Diesel', 15), (520, 'Serenity target', 1)]:
    side = 44 * volume ** (1 / 3)
    body += cube(x, 225 - side, side, I, B) + text(x + side * .75, 264, label, 12) + text(x + side * .75, 290, f'{volume} m³', 20)
body += text(330, 331, '300 kW comparison. Equivalent cubes; target dimensions unverified.', 12)
emit('volume-comparison', 'Volume comparison with cube-root scaling', 'Conventional SOFC 20 m³, diesel 15 m³, Serenity development target 1 m³. Linear sides scale with the cube root of volume, not with volume itself.', body, size=(680, 360), scenes=['footprint', 'performance'], category='comparison', sources=[COMPANY], claims=['system-volume', 'volume-baselines'], geometry={'volumes': {'conventionalSOFC': 20, 'diesel': 15, 'serenityTarget': 1}, 'linearScaling': 'cube root', 'sameProjection': True})

body = line(60, 230, 580, 230, G, 1.2)
for value in (0, 20, 40, 60, 80, 100):
    x = 60 + value * 5.2
    body += line(x, 223, x, 237, G) + text(x, 260, f'{value}%', 12)
body += rect(164, 165, 52, 28, B) + text(190, 150, 'Diesel 20–30%', 13)
body += path('M372 115V205', A, 2) + arrow(372, 115, 560, 115, A) + text(465, 90, 'Serenity target >60%', 16)
emit('efficiency-threshold', 'Efficiency comparison with open target threshold', 'The diesel comparator spans 20–30%. The Serenity target is greater than 60%, represented as a threshold and direction rather than an invented achieved value.', body, scenes=['performance'], category='comparison', sources=[COMPANY], claims=['efficiency', 'diesel-efficiency'], geometry={'axis': [0, 100], 'dieselRange': [20, 30], 'serenityThreshold': 60, 'comparator': 'greater-than'})

body = line(60, 230, 580, 230, G)
for value in (0, 15, 60, 120, 180):
    x = 60 + value * 520 / 180
    body += line(x, 223, x, 237, G) + text(x, 262, str(value), 12)
body += rect(60, 105, 520, 25, B) + text(320, 85, 'Conventional SOFC: 180 min', 16)
body += rect(60, 175, 520 / 12, 25, A) + text(285, 193, 'Serenity target: <15 min', 16)
body += text(320, 309, 'Minutes. Company comparison; startup conditions unspecified.', 12)
emit('startup-timeline', 'Startup target on a linear time axis', 'The source comparator is 3 hours, converted to 180 minutes. The target is less than 15 minutes, shown at its stated upper bound. This is not a measured startup trace.', body, scenes=['performance'], category='comparison', sources=[COMPANY], claims=['startup', 'startup-baselines'], geometry={'axisMinutes': [0, 180], 'conventionalMinutes': 180, 'targetUpperBoundMinutes': 15, 'comparator': 'less-than'})

pattern = f'<defs><pattern id="cells" width="20" height="20" patternUnits="userSpaceOnUse">{rect(1,1,16,16,"none",G,.8)}</pattern><clipPath id="grid-clip"><rect x="1" y="1" width="196" height="196"/></clipPath></defs>'
body = pattern + '<g transform="translate(40 45)">' + rect(0, 0, 200, 200, M, 'none') + rect(0, 0, 200, 140, A, 'none') + rect(0, 140, 140, 20, A, 'none') + rect(0, 0, 200, 200, 'url(#cells)', 'none') + '</g>'
body += text(390, 125, '77%', 54) + text(390, 164, 'Modeled fuel savings', 16) + text(390, 192, 'against diesel', 16)
body += text(320, 305, '77 highlighted cells out of 100. Model inputs unpublished.', 13)
emit('fuel-saving-grid', '77 of 100 modeled fuel-saving units', 'A 10 by 10 grid contains exactly 77 highlighted cells: seven full rows and seven cells in the next row. It illustrates the published modeled 77% reduction, not measured fuel consumption.', body, scenes=['impact', 'performance'], category='comparison', sources=[IMPACT], claims=['fuel-savings'], geometry={'grid': [10, 10], 'highlightedCells': 77, 'totalCells': 100})

body = f'<defs><pattern id="unit-grid" width="12" height="12" patternUnits="userSpaceOnUse">{rect(2,2,6,6,B,"none")}</pattern></defs>'
body += rect(0, 0, 480, 300, 'url(#unit-grid)', 'none') + text(240, 336, '1,000-unit modeled scenario', 18)
emit('deployment-grid', 'A hypothetical 1,000-unit grid', '40 columns by 25 rows show exactly 1,000 conceptual units. This represents a scenario, never an installed base or order book.', body, size=(480, 360), scenes=['impact', 'future'], category='comparison', sources=[IMPACT], claims=['deployment-scenario'], geometry={'columns': 40, 'rows': 25, 'units': 1000}, scale='A count grid: one cell represents one hypothetical unit; no geographical or system size scale.')

body = rect(80, 100, 110, 100, M) + circle(470, 150, 8, A) + line(195, 240, 470, 240, G)
body += line(195, 230, 195, 250) + line(470, 230, 470, 250) + text(332, 271, '1 m', 20)
body += text(450, 86, '<40 dB target', 23) + text(320, 321, 'Weighting, operating load and test protocol unspecified.', 12)
emit('noise-distance', 'Noise target measurement distance', 'A receiver is shown at the stated distance of 1 metre. The source target is less than 40 dB; no diesel baseline or sound-pressure decay is invented.', body, scenes=['impact'], category='comparison', sources=[IMPACT], claims=['noise'], geometry={'measurementDistanceMetres': 1, 'targetDecibels': 40, 'comparator': 'less-than', 'soundDecayModel': None})

body = ''.join(path(f'M{30+i*18} {260-i*14}C{110+i*8} {35+i*10} {370-i*9} {70+i*6} {560-i*20} {230-i*12}S{200+i*12} {320-i*8} {30+i*18} {260-i*14}Z', B, .8) for i in range(7))
emit('topographic-contours', 'Geological contour field', 'Closed conceptual contours supply terrain alignment and transitions. No contour interval, real place or measured elevation is asserted.', body, scenes=['edge', 'fuel', 'oil-gas', 'distributed', 'future'], category='landscape', animation=['transform', 'path-reveal'])

body = path('M60 250L230 90H570L400 250Z', G, 1.2, M)
for x in range(110, 401, 58): body += line(x, 250, x+170, 90, B, .8)
for ratio in (.2,.4,.6,.8): body += line(60+170*ratio,250-160*ratio,400+170*ratio,250-160*ratio,B,.8)
emit('foundation-grid', 'Industrial foundation plane', 'An orthographic construction plane anchors modular illustrations. It is a compositional aid, not a structural engineering plan.', body, scenes=['system', 'oil-gas', 'data-centres', 'research'], category='infrastructure')

body = rect(85, 45, 470, 240, 'none', B) + rect(110, 75, 180, 180, I) + rect(325, 75, 200, 100, M)
body += path('M290 165H325M425 175V255H290', A, 1.2)
body += line(110, 310, 525, 310, B, .8) + line(110, 300, 110, 320, B, .8) + line(525, 300, 525, 320, B, .8)
body += text(320, 342, 'Conceptual assembly study. No dimensions specified.', 12)
emit('blueprint-section', 'Conceptual assembly study', 'A simple integration drawing indicates distinct subsystems and interfaces without implying a verified Serenity proprietary arrangement or dimensions.', body, scenes=['system', 'research'], category='machinery')

body = circle(320, 165, 22, A)
for x,y,name in [(90,75,'Oil & gas'),(545,75,'Data centres'),(90,270,'Microgrids'),(320,300,'Rental power'),(550,270,'Mining')]:
    body += path(f'M320 165Q{x} 165 {x} {y}', A, 1.2) + circle(x,y,12,I,B) + text(x,y-22,name,12)
body += text(320,32,'Potential applications',16)
emit('branching-network', 'Potential distributed applications', 'Five branches represent the five published application categories. No branch is an actual deployment, partner or customer.', body, scenes=['distributed', 'future', 'contact'], category='energy', claims=['application-oil-gas','application-data-centers','application-utilities','application-rental','application-mining'])

networks = [
    ('microgrid-bus','Conceptual microgrid bus',['Source','Local utility','Site loads'],'Potential local electricity distribution; not a contracted or certified microgrid.'),
    ('data-centre-bus','Conceptual data-centre power path',['Source','Switchgear','Modular load'],'Illustrates a possible modular or auxiliary application, not hyperscale supply or a rated capacity.'),
    ('rental-connectors','Conceptual rental power connections',['Portable unit','Connection','Temporary load'],'Temporary-power connections are illustrative; connector standard, rating and deployment are unspecified.'),
    ('mine-distribution','Conceptual industrial distribution',['Site source','Distribution','Industrial load'],'Potential electricity distribution at a mine or industrial site; no installed project is represented.')]
for name,title,labels,desc in networks:
    if name=='microgrid-bus':
        body=rect(55,120,100,90,M)+path('M155 165H580M260 165V220M400 165V220M540 165V220',A,2)
        for x in (260,400,540):
            body+=path(f'M{x-35} 245L{x} 215 {x+35} 245V295H{x-35}Z',G,1.2,I)+rect(x-8,268,16,27,M)
        body+=text(105,245,'Site source',13)+text(400,330,'Conceptual local loads',13)
    elif name=='data-centre-bus':
        body=rect(45,100,95,130,M)+path('M140 165H205V100H575',A,2)
        for x in (260,390,520):
            body+=line(x,100,x,130,A,2)+rect(x-38,130,76,140,I)
            for y in (145,175,205,235):body+=rect(x-27,y,54,17,M,B,.8)
        body+=text(92,265,'Switchgear',12)+text(390,310,'Modular rack loads',13)
    elif name=='rental-connectors':
        body=rect(55,125,160,95,M)+circle(90,230,15,G)+circle(180,230,15,G)
        body+=path('M215 170H285V135H365',A,2)+rect(365,122,35,26,I)+line(400,128,415,128,A,2)+line(400,144,415,144,A,2)
        body+=rect(490,115,95,115,I)+arrow(425,136,480,136,A)+path('M530 145h-15v25h25v25',B,1.2)
        body+=text(135,275,'Portable unit',13)+text(537,275,'Temporary load',13)
    else:
        body=path('M60 250L250 65 440 250',B,1.2,M)+path('M95 250L250 100 405 250',B,.8)
        body+=rect(450,140,115,85,I)+path('M450 180H360L280 240H160',A,2)
        body+=path('M160 240v55h120v-55',G,1.2)+line(180,295,180,265,G)+line(260,295,260,265,G)
        body+=text(510,260,'Site source',13)+text(220,330,'Underground loads',13)
    body += text(320,55,title,17)
    scene = 'data-centres' if name=='data-centre-bus' else 'distributed'
    emit(name,title,desc,body,scenes=[scene,'future'],category='energy')

body = rect(40,110,125,85,M)+rect(250,110,140,85,I)+rect(475,110,125,85,M)
body += arrow(175,152,240,152,C)+arrow(400,152,465,152,C)
body += text(102,147,'Sample',15)+text(102,170,'the fuel',15)+text(320,147,'Assess and',15)+text(320,170,'condition',15)+text(537,147,'Confirm site',15)+text(537,170,'suitability',15)
body += text(320,265,'Fuel flexibility does not mean any untreated gas.',16)
emit('gas-conditioning-gate','Site fuel qualification','A qualitative intake sequence distinguishes gas availability from fuel suitability. Composition and contaminants require assessment and conditioning.',body,scenes=['fuel','system','oil-gas'],category='energy',sources=[COMPANY],claims=['fuel-flexibility'])

body = rect(70,105,120,95,I)+rect(435,105,120,95,M)+arrow(200,153,425,153,C)+text(130,160,'H₂',30)+text(495,160,'Cell',22)+text(320,260,'Hydrogen fuel route; conceptual',16)
emit('hydrogen-route','Hydrogen fuel route','A conceptual hydrogen supply path to an SOFC fuel electrode. Balance-of-plant requirements and operating conditions are intentionally unspecified.',body,scenes=['fuel','electrochemistry','research'],category='energy',sources=[NETL],claims=['fuel-flexibility'])

body = text(320,100,'CH₄ + 2O₂ → CO₂ + 2H₂O',30)+text(320,170,'Carbon-containing fuel can produce CO₂.',17)+text(320,220,'Net stoichiometry; internal reaction routes vary.',13)
emit('hydrocarbon-carbon-path','Hydrocarbon carbon accounting','Balanced ideal net methane oxidation. It is overall carbon accounting, not a mechanistic claim about direct methane electrochemistry. Hydrocarbon operation is not zero-carbon.',body,size=(640,280),scenes=['electrochemistry','impact'],category='scientific',sources=[NETL],claims=['emissions-baselines'],geometry={'carbonAtomsInput':1,'carbonAtomsOutput':1,'hydrogenAtomsInput':4,'hydrogenAtomsOutput':4,'oxygenAtomsInput':4,'oxygenAtomsOutput':4})

body = rect(240,105,160,130,M)+path('M400 140H520V85',A,2)+arrow(520,85,560,85,A)+text(520,56,'Electricity',15)
body += path('M400 205Q455 165 480 205T560 205',C,2)+arrow(540,205,580,205,C)+text(500,260,'Recoverable heat',15)
body += text(320,180,'System',24)+text(320,320,'Separate outputs. No combined efficiency value asserted.',12)
emit('heat-electricity-separation','Electrical and thermal outputs','A conceptual split distinguishes electrical power from thermal energy. No combined heat-and-power efficiency or claimed delivered output is supplied.',body,scenes=['system','performance'],category='energy')

body = ''
for i in range(6):
    body += path(f'M120 {80+i*30}L310 {40+i*30}H510L320 {80+i*30}Z',G,1.2,I if i%2 else M)
body += text(320,300,'Repeated cells, conceptual stack',16)+text(320,329,'Layer count and dimensions are illustrative.',12)
emit('cell-stack-repetition','Conceptual repeated cell stack','Six schematic layers illustrate repetition only. They do not specify the number of cells, interconnect design or output of a Serenity product.',body,scenes=['system','electrochemistry','research'],category='machinery')

body = rect(215,95,200,145,M)+arrow(60,170,205,170,C)+path('M315 95V45H510V170H425',A,2)
body += circle(510,90,20,I,G)+text(510,96,'V',16)+text(315,174,'Test article',22)
body += line(315,240,315,280,B,1.2)+circle(315,294,12,I,B)+text(160,150,'Fuel',14)+text(315,332,'Conceptual instrumented test boundary',14)
emit('research-test-boundary','Instrumented development test','A conceptual test article with fuel input, electrical observation and temperature probe. No measured result, facility photograph or certification is implied.',body,scenes=['research'],category='scientific')

body = line(100,170,540,170,B,1.2)
for x,label,status in [(100,'100 W','Reported integrated generator'),(320,'1 kW class','Planned station'),(540,'300 kW','Larger-platform target')]:
    body+=circle(x,170,8,A,G)+text(x,115,label,25)+text(x,225,status,11)
body+=text(320,290,'Development stages; horizontal spacing is not a power scale.',12)
emit('power-scale-roadmap','Different stages of development','The company reports an existing 100 W integrated generator, plans a 1 kW-class station, and publishes a separate compact 300 kW platform target. Spacing is categorical, not proportional to power or time.',body,scenes=['research','momentum'],category='editorial',sources=['https://www.serenitypower.ca/news/dair-aviation-funding',COMPANY],claims=['dair-system','system-volume'],geometry={'stagesWatts':[100,1000,300000],'spacing':'categorical, not quantitative'})

body = text(320,90,'1,000 × 8 = 8,000',38)+text(320,140,'units × tonnes CO₂ per unit per year',16)+text(320,205,'Modeled tonnes of CO₂ avoided per year',17)+text(320,272,'Underlying operating assumptions are not published.',13)
emit('emissions-scenario','Published emissions scenario arithmetic','The source model multiplies 1,000 hypothetical units by 8 tonnes per unit per year to give 8,000 tonnes per year. The model does not establish actual deployments or a link to the 300 kW target.',body,scenes=['impact','future'],category='comparison',sources=[IMPACT],claims=['co2-per-unit','deployment-scenario','scenario-co2'],geometry={'unitCount':1000,'tonnesPerUnitYear':8,'tonnesPerYear':8000})

body = line(40,120,600,120,G,1.2)
for value in range(0,101,5):
    x=40+value*5.6;major=value%20==0
    body+=line(x,120,x,120-(16 if major else 7),G,.8)
    if major:body+=text(x,150,f'{value}%',12)
emit('percentage-axis','Exact percentage scale','A reusable 0–100 percent linear scale for sourced comparisons. No indicator value is specified in this standalone asset.',body,size=(640,190),scenes=['performance','impact'],category='comparison',geometry={'min':0,'max':100,'majorTickStep':20,'minorTickStep':5})

body=path('M0 0H640V360H0ZM105 65V295H535V65Z',G,1.2,G,extra='fill-rule="evenodd"')
body+=path('M85 45H555V315H85Z',B,.8)+path('M105 65H535V295H105Z',A,.8)
emit('enclosure-aperture','Machinery enclosure transition aperture','A solid outer bulkhead with a transparent central aperture supports physical scene occlusion. It is a transition element, not a depicted product enclosure.',body,scenes=['conversion','system','research'],category='transition',animation=['scale','clip-window','foreground-occlusion'])

assert len(ENTRIES)==40, f'Expected exactly 40 distinct engineered assets, got {len(ENTRIES)}'
registry={'schemaVersion':1,'assets':ENTRIES,'count':len(ENTRIES),'method':'vector-native authored mathematical geometry; not raster generated'}
(ROOT/'artwork/engineered-registry.json').write_text(json.dumps(registry,indent=2,ensure_ascii=False)+'\n')
print(json.dumps({'assets':len(ENTRIES),'rawBytes':sum(e['optimizedBytes']for e in ENTRIES),'gzipBytes':sum(e['compressedTransferBytes']for e in ENTRIES),'largestBytes':max(e['optimizedBytes']for e in ENTRIES),'registry':'artwork/engineered-registry.json'}))
