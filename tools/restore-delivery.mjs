#!/usr/bin/env node
/** Restore exact binary source paths from checked-in archives. No network or dependencies. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';

const defaultRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const hash=data=>createHash('sha256').update(data).digest('hex');
const utf8=new TextDecoder('utf-8',{fatal:true});
function safeRelative(value){
 if(typeof value!=='string'||!value||value.includes('\\')||value.includes(':')||value.includes('\0')||value.startsWith('/')||value.split('/').some(x=>!x||x==='.'||x==='..'))throw new Error('Unsafe archive path: '+value);
 return value;
}
function textField(buffer){const zero=buffer.indexOf(0);return utf8.decode(zero<0?buffer:buffer.subarray(0,zero));}
function octal(buffer){const value=textField(buffer).trim();if(!/^[0-7]+$/.test(value))throw new Error('Invalid tar number');return Number.parseInt(value,8);}
async function checkedPath(root,relative,createParents=false){
 const parts=safeRelative(relative).split('/');let current=root;
 for(let i=0;i<parts.length;i++){
  current=path.join(current,parts[i]);let stat;
  try{stat=await fs.lstat(current)}catch(error){
   if(error.code!=='ENOENT')throw error;
   if(i<parts.length-1&&createParents){await fs.mkdir(current);stat=await fs.lstat(current)}
  }
  if(stat?.isSymbolicLink())throw new Error('Refusing symbolic-link path: '+relative);
  if(i<parts.length-1&&stat&&!stat.isDirectory())throw new Error('Non-directory parent: '+relative);
  if(i===parts.length-1&&stat&&!stat.isFile())throw new Error('Non-file destination: '+relative);
 }
 return current;
}
async function existingMatches(root,file){
 const filename=await checkedPath(root,file.path);
 try{const data=await fs.readFile(filename);return {exists:true,matches:data.length===file.bytes&&hash(data)===file.sha256}}
 catch(error){if(error.code==='ENOENT')return {exists:false,matches:false};throw error}
}
function unpackVerified(tar,group){
 const wanted=new Map(group.files.map(x=>[x.path,x]));const entries=[];let offset=0;
 while(offset+512<=tar.length){
  const header=tar.subarray(offset,offset+512);if(header.every(x=>x===0))break;
  const sum=header.reduce((n,x,i)=>n+(i>=148&&i<156?32:x),0);
  if(sum!==octal(header.subarray(148,156)))throw new Error('Tar header checksum mismatch');
  if(textField(header.subarray(257,263))!=='ustar')throw new Error('Only USTAR archives are supported');
  if(header[156]!==0&&header[156]!==48)throw new Error('Only regular files are permitted in delivery archives');
  const prefix=textField(header.subarray(345,500)),name=safeRelative((prefix?prefix+'/':'')+textField(header.subarray(0,100)));
  const expected=wanted.get(name),size=octal(header.subarray(124,136));
  if(!expected||size!==expected.bytes)throw new Error('Unexpected archive member or size: '+name);
  const start=offset+512,end=start+size;if(end>tar.length)throw new Error('Truncated tar member: '+name);
  const data=tar.subarray(start,end);if(hash(data)!==expected.sha256)throw new Error('File checksum mismatch: '+name);
  entries.push({file:expected,data});wanted.delete(name);offset=start+Math.ceil(size/512)*512;
 }
 if(wanted.size)throw new Error('Archive is missing '+wanted.size+' manifest files');
 if(tar.subarray(offset).some(x=>x!==0))throw new Error('Unexpected data after tar members');
 return entries;
}

export async function restoreDelivery({root=defaultRoot,groups=['public'],force=false,verifyOnly=false}={}){
 root=await fs.realpath(root);
 const manifest=JSON.parse(await fs.readFile(await checkedPath(root,'delivery/manifest.json'),'utf8'));
 if(manifest.schemaVersion!==1||manifest.format!=='ustar+gzip')throw new Error('Unsupported delivery manifest');
 const allowed={public:'assets/',artwork:'artwork/',qa:'docs/'};const result=[];
 for(const id of groups){
  if(!allowed[id])throw new Error('Unknown delivery group: '+id);
  const group=manifest.groups.find(x=>x.id===id);if(!group)throw new Error('Missing delivery group: '+id);
  if(group.fileCount!==group.files.length||new Set(group.files.map(x=>x.path)).size!==group.files.length)throw new Error('Invalid manifest file inventory');
  for(const file of group.files){safeRelative(file.path);if(!file.path.startsWith(allowed[id])||!Number.isSafeInteger(file.bytes)||file.bytes<0||!/^[a-f0-9]{64}$/.test(file.sha256))throw new Error('Invalid delivery file metadata');}
  const chunks=[];
  for(const part of group.parts){
   if(!safeRelative(part.path).startsWith('delivery/'))throw new Error('Part path must be inside delivery/');
   const data=await fs.readFile(await checkedPath(root,part.path));
   if(data.length!==part.bytes||data.length>manifest.partSizeLimit||hash(data)!==part.sha256)throw new Error('Delivery part checksum/size mismatch: '+part.path);
   chunks.push(data);
  }
  const zipped=Buffer.concat(chunks);if(zipped.length!==group.gzipBytes||hash(zipped)!==group.gzipSha256)throw new Error('Combined archive checksum mismatch: '+id);
  const tar=gunzipSync(zipped,{maxOutputLength:group.tarBytes});
  if(tar.length!==group.tarBytes||hash(tar)!==group.tarSha256)throw new Error('Expanded archive checksum mismatch: '+id);
  const entries=unpackVerified(tar,group);let restored=0,unchanged=0;
  for(const {file,data} of entries){
   if(verifyOnly)continue;
   const state=await existingMatches(root,file);
   if(state.matches){unchanged++;continue;}
   if(state.exists&&!force)throw new Error('Local binary differs from delivery manifest: '+file.path+'. Repack intentional edits; use --force only to restore the archived version.');
   const destination=await checkedPath(root,file.path,true),temporary=destination+'.restore-'+process.pid+'.tmp';
   try{await fs.writeFile(temporary,data,{flag:'wx',mode:0o644});await fs.rename(temporary,destination)}
   finally{await fs.rm(temporary,{force:true});}
   restored++;
  }
  result.push({group:id,verified:entries.length,restored,unchanged});
 }
 return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {values}=parseArgs({options:{all:{type:'boolean'},force:{type:'boolean'},'verify-only':{type:'boolean'},root:{type:'string'},help:{type:'boolean',short:'h'}}});
 if(values.help)console.log('Usage: node tools/restore-delivery.mjs [--all] [--verify-only] [--force] [--root DIRECTORY]\nDefault restores public assets only. --all additionally restores original artwork and QA evidence.');
 else console.log(JSON.stringify(await restoreDelivery({root:values.root||defaultRoot,groups:values.all?['public','artwork','qa']:['public'],force:values.force,verifyOnly:values['verify-only']}),null,2));
}
