#!/usr/bin/env node
/** Dependency-free production packager. Artwork sources and private tools never enter dist. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {brotliCompressSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {restoreDelivery} from './restore-delivery.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'dist');
await restoreDelivery({root,groups:['public']});
async function exists(p){try{await fs.access(p);return true}catch{return false}}
async function copy(rel){const src=path.join(root,rel);if(!await exists(src))return false;const dst=path.join(out,rel);await fs.mkdir(path.dirname(dst),{recursive:true});await fs.cp(src,dst,{recursive:true});return true}
await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
for(const f of ['index.html','404.html','robots.txt','sitemap.xml','news','careers','it'])await copy(f);
for(const f of ['boot.v1.js','universe.v1.css','universe.v1.js','documents.v1.css','documents.v1.js'])await copy('assets/'+f);
for(const d of ['fonts','team','brand','news','scenes'])await copy('assets/'+d);
for(const f of await fs.readdir(path.join(root,'assets/universe')))if(f.endsWith('.webp'))await copy('assets/universe/'+f);
let entries=[];
for(const file of ['artwork/registry.json','artwork/engineered-registry.json'])if(await exists(path.join(root,file))){const d=JSON.parse(await fs.readFile(path.join(root,file),'utf8'));entries.push(...(Array.isArray(d)?d:d.assets));}
for(const a of entries){const file=a.file||a.outputPath;if(file?.startsWith('assets/')&&!await copy(file))throw new Error('Missing registered asset '+file);}
await copy('assets/universe/engineered');
for(const f of await fs.readdir(path.join(root,'assets/scenes'))){if(!f.endsWith('.svg'))continue;const source=await fs.readFile(path.join(root,'assets/scenes',f),'utf8');for(const match of source.matchAll(/(?:href|xlink:href)="(\/assets\/[^\"]+)"/g)){if(!await copy(match[1].slice(1)))throw new Error('Missing scene asset '+match[1]);}}
async function walk(dir){let files=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);files.push(...(e.isDirectory()?await walk(p):[p]));}return files}
// Generated HTML and scene shells keep reviewable source paths in the repository.
// Deploy immutable, content-addressed image/font leaves and rewrite only the build.
const assetMap={};
for(const file of await walk(path.join(out,'assets'))){
 const rel=path.relative(out,file).replaceAll(path.sep,'/');
 if(rel.startsWith('assets/scenes/')||! /\.(?:svg|png|jpe?g|webp|avif|woff2?)$/i.test(file))continue;
 const data=await fs.readFile(file),hash=createHash('sha256').update(data).digest('hex').slice(0,12);
 const next='assets/cache/'+hash+'-'+path.basename(file);
 await fs.mkdir(path.dirname(path.join(out,next)),{recursive:true});await fs.rename(file,path.join(out,next));
 assetMap['/'+rel]='/'+next;
}
for(const file of await walk(out)){
 if(!/\.(?:html|css|js|svg)$/.test(file))continue;
 let source=await fs.readFile(file,'utf8');
 for(const [from,to] of Object.entries(assetMap)){
  source=source.replaceAll(from,to);
  if(file.endsWith('.css')&&from.startsWith('/assets/fonts/'))source=source.replaceAll(from.slice('/assets/'.length),to);
 }
 await fs.writeFile(file,source);
}
// CSS is fingerprinted after its font URLs, then entry points are rewritten.
for(const file of await walk(path.join(out,'assets'))){
 if(!/\.(?:css|js)$/.test(file))continue;
 const rel=path.relative(out,file).replaceAll(path.sep,'/'),data=await fs.readFile(file);
 const hash=createHash('sha256').update(data).digest('hex').slice(0,12),next='assets/cache/'+hash+'-'+path.basename(file);
 await fs.rename(file,path.join(out,next));assetMap['/'+rel]='/'+next;
}
for(const file of await walk(out)){
 if(!file.endsWith('.html'))continue;
 let source=await fs.readFile(file,'utf8');
 for(const [from,to] of Object.entries(assetMap))source=source.replaceAll(from,to);
 await fs.writeFile(file,source);
}
const files=await walk(out),rows=[];
for(const f of files){const b=await fs.readFile(f),compressible=/\.(?:html|css|js|svg|json|txt|xml)$/.test(f);rows.push({path:path.relative(out,f),bytes:b.length,br:compressible?brotliCompressSync(b).length:b.length,gzip:compressible?gzipSync(b).length:b.length});}
const sum=(predicate,key='bytes')=>rows.filter(predicate).reduce((n,f)=>n+f[key],0);
const report={generatedAt:new Date().toISOString(),publicFiles:files.length,totalBytes:sum(()=>true),totalCompressedBytes:sum(()=>true,'br'),javascriptBrotliBytes:sum(f=>f.path.endsWith('.js'),'br'),javascriptGzipBytes:sum(f=>f.path.endsWith('.js'),'gzip'),publicAssetBytes:sum(f=>f.path.startsWith('assets/')),registeredAssetCount:entries.length,sourceArtworkExcluded:!(await exists(path.join(out,'artwork'))),privateGalleryExcluded:!(await exists(path.join(out,'dev'))),files:rows};
await fs.mkdir(path.join(root,'reports'),{recursive:true});await fs.writeFile(path.join(root,'reports/build-inventory.json'),JSON.stringify(report,null,2)+'\n');
await fs.writeFile(path.join(root,'reports/production-asset-map.json'),JSON.stringify(assetMap,null,2)+'\n');
console.log(`Built ${files.length} files, ${report.totalBytes.toLocaleString()} bytes; JS ${report.javascriptGzipBytes.toLocaleString()} bytes gzip. Registered illustration assets: ${entries.length}.`);
if(report.javascriptGzipBytes>50000)throw new Error('JavaScript transfer budget exceeded');
if(report.publicAssetBytes>5000000)throw new Error('Complete public asset library exceeds 5 MB');
