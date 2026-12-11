#!/usr/bin/env python3
"""Local-only asset inspection gallery. Deliberately absent from the production build."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
HTML = r'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Serenity asset inspection</title>
<style>*{box-sizing:border-box}body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f5f2e8;color:#1b2d36}header{padding:28px 4vw 18px;border-bottom:1px solid #b7bebc}h1{font-weight:500;margin:0;font-size:28px}p{margin:8px 0}form{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}input,select{font:inherit;padding:10px;background:transparent;border:1px solid #829098;max-width:100%}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:20px;padding:28px 4vw}article{border:1px solid #b7bebc;padding:14px;overflow:hidden}img{display:block;width:100%;height:200px;object-fit:contain;background:repeating-conic-gradient(#eee 0 25%,#ddd 0 50%) 50%/18px 18px}.id{font-weight:600;overflow-wrap:anywhere}small{display:block;color:#465d67}details{margin-top:12px}summary{cursor:pointer}pre{font:11px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}a{color:#6c4226}#status{font-variant-numeric:tabular-nums}button{font:inherit;cursor:pointer}footer{padding:0 4vw 32px}.dark img{background:#1b2d36}@media(prefers-color-scheme:dark){body{background:#182a33;color:#f5f2e8}input,select{color:inherit}option{color:#1b2d36}small{color:#c4d1d5}a{color:#e6b184}}</style>
<header><h1>Serenity illustration atlas</h1><p>Local inspection of source provenance, scene assignments, transfer size and rendering cost.</p><form id="filters"><input id="query" placeholder="Search asset ID or description" aria-label="Search assets"><select id="category" aria-label="Category"><option value="">All categories</option></select><select id="scene" aria-label="Scene"><option value="">All scenes</option></select><select id="order" aria-label="Sort order"><option value="id">Name</option><option value="bytes">Largest file first</option><option value="paths">Most paths first</option></select><label><input type="checkbox" id="dark"> Dark preview</label></form><p id="status" role="status">Loading registry…</p></header><main id="grid"></main><footer>Development tool. Server binds to 127.0.0.1 and serves only registered image files.</footer>
<script>
const $=id=>document.getElementById(id);let assets=[];
const number=x=>Number(x||0).toLocaleString();
function addOptions(id,values){[...new Set(values)].sort().forEach(value=>{const o=document.createElement('option');o.value=value;o.textContent=value;$(id).append(o)})}
function render(){let selected=assets.filter(a=>(!$('category').value||a.category===$('category').value)&&(!$('scene').value||(a.intendedScenes||a.scenes||[]).map(String).includes($('scene').value))&&JSON.stringify(a).toLowerCase().includes($('query').value.toLowerCase()));selected.sort((a,b)=>$('order').value==='bytes'?(b.optimizedBytes||b.bytes||0)-(a.optimizedBytes||a.bytes||0):$('order').value==='paths'?(b.svgPathCount||b.pathCount||0)-(a.svgPathCount||a.pathCount||0):a.id.localeCompare(b.id));$('grid').replaceChildren();document.body.classList.toggle('dark',$('dark').checked);for(const a of selected){const card=document.createElement('article');const img=new Image();img.loading='lazy';img.src='/asset/'+encodeURIComponent(a.id);img.alt=a.name||a.id;const title=document.createElement('p');title.className='id';title.textContent=a.name||a.id;const desc=document.createElement('small');desc.textContent=`${a.category} · ${a.fileFormat||a.format||'svg'} · ${number(a.optimizedBytes||a.bytes)} bytes · ${number(a.svgPathCount||a.pathCount)} paths`;const scenes=document.createElement('small');scenes.textContent='Scenes: '+(a.intendedScenes||a.scenes||[]).join(', ');const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Provenance and geometry';const pre=document.createElement('pre');pre.textContent=JSON.stringify(a,null,2);details.append(summary,pre);const link=document.createElement('a');link.href=img.src;link.target='_blank';link.rel='noopener';link.textContent='Open optimized asset';card.append(img,title,desc,scenes,link,details);$('grid').append(card)}$('status').textContent=`${selected.length} of ${assets.length} assets · ${number(selected.reduce((sum,a)=>sum+(a.optimizedBytes||a.bytes||0),0))} uncompressed bytes`}
$('filters').addEventListener('submit',e=>e.preventDefault());$('filters').addEventListener('input',render);fetch('/registry').then(r=>r.json()).then(data=>{assets=Array.isArray(data)?data:data.assets;addOptions('category',assets.map(a=>a.category));addOptions('scene',assets.flatMap(a=>a.intendedScenes||a.scenes||[]).map(String));render()}).catch(error=>{$('status').textContent='Registry could not load: '+error.message});
</script></html>'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--registry', default='art/asset-registry.json')
    parser.add_argument('--extra-registry', action='append', default=[], help='Additional registry to merge by unique asset ID.')
    parser.add_argument('--port', type=int, default=8190)
    args = parser.parse_args()
    registry_path = Path(args.registry).resolve()
    extra_paths = [Path(p).resolve() for p in args.extra_registry]
    sibling = registry_path.parent / 'engineered-registry.json'
    if registry_path.name == 'registry.json' and sibling.exists() and sibling not in extra_paths:
        extra_paths.append(sibling)

    def read_registry():
        by_id = {}
        for filename in [registry_path, *extra_paths]:
            document = json.loads(filename.read_text())
            for asset in document if isinstance(document, list) else document['assets']:
                by_id[asset['id']] = asset
        return {'schemaVersion': 1, 'assets': sorted(by_id.values(), key=lambda asset: asset['id'])}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            try:
                request = urlparse(self.path).path
                if request == '/':
                    body = HTML.encode()
                    content_type = 'text/html; charset=utf-8'
                elif request == '/registry':
                    body = json.dumps(read_registry()).encode()
                    content_type = 'application/json'
                elif request.startswith('/asset/'):
                    assets = read_registry()['assets']
                    asset_id = unquote(request.removeprefix('/asset/'))
                    asset = next((a for a in assets if a['id'] == asset_id), None)
                    if asset is None:
                        self.send_error(404)
                        return
                    filename = asset.get('file') or asset.get('path') or asset.get('src')
                    target = (ROOT / filename).resolve()
                    if not target.is_relative_to(ROOT) or target.suffix.lower() not in {'.svg', '.png', '.webp', '.jpg', '.jpeg', '.avif'}:
                        self.send_error(403)
                        return
                    body = target.read_bytes()
                    content_type = mimetypes.guess_type(target)[0] or 'application/octet-stream'
                else:
                    self.send_error(404)
                    return
                self.send_response(200)
                self.send_header('Content-Type', content_type)
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', 'no-store')
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.send_header('X-Robots-Tag', 'noindex, nofollow')
                self.end_headers()
                self.wfile.write(body)
            except (OSError, KeyError, ValueError) as error:
                self.send_error(500, str(error))

    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    print(f'Asset gallery: http://127.0.0.1:{args.port} (registry: {registry_path})', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == '__main__':
    main()
