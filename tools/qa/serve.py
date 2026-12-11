#!/usr/bin/env python3
"""Small local preview server with real gzip transfers for reproducible QA.
Starts inside the QA invocation because some hosted executors isolate command sockets.
Use --directory dist to inspect exactly the deployment output. No API or form endpoints.
"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,unquote
import argparse,gzip,mimetypes,threading,json,re

def start_server(directory,port=8124):
 root=Path(directory).resolve()
 config=root/'vercel.json'
 if not config.exists():config=root.parent/'vercel.json'
 production_headers=json.loads(config.read_text()).get('headers',[]) if config.exists() else []
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_HEAD(self):self.respond(False)
  def do_GET(self):self.respond(True)
  def respond(self,body=True):
   path=(root/unquote(urlsplit(self.path).path).lstrip('/')).resolve()
   if not path.is_relative_to(root):self.send_error(403);return
   if path.is_dir():path=path/'index.html'
   if not path.is_file():self.send_error(404);return
   payload=path.read_bytes();kind=mimetypes.guess_type(str(path))[0] or 'application/octet-stream'
   compressed=path.suffix.lower() in {'.html','.css','.js','.svg','.json','.txt'} and 'gzip' in self.headers.get('Accept-Encoding','')
   if compressed:payload=gzip.compress(payload,compresslevel=6,mtime=0)
   self.send_response(200);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(payload)));self.send_header('Vary','Accept-Encoding')
   if compressed:self.send_header('Content-Encoding','gzip')
   headers={'Cache-Control':'no-cache' if path.suffix=='.html' else 'public,max-age=3600'}
   for rule in production_headers:
    if re.fullmatch(rule['source'],urlsplit(self.path).path):
     for item in rule['headers']:headers[item['key']]=item['value']
   for key,value in headers.items():self.send_header(key,value)
   self.end_headers()
   if body:
    try:self.wfile.write(payload)
    except (BrokenPipeError,ConnectionResetError):pass # Normal navigation can cancel a pending response.
 server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--directory',type=Path,default=Path('.'));p.add_argument('--port',type=int,default=8124);a=p.parse_args()
 s=start_server(a.directory,a.port)
 print(f'Serving {a.directory.resolve()} at http://127.0.0.1:{a.port}/',flush=True)
 threading.Event().wait()
