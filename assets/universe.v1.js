/* Serenity Power: deterministic, reversible, demand-driven scene compositor. */
(() => {
'use strict';
const root=document.documentElement, qs=new URLSearchParams(location.search);
const chapters=[...document.querySelectorAll('.chapter')], ids=chapters.map(el=>el.dataset.scene);
const stage=document.getElementById('cinematic-stage'), slots=[document.getElementById('scene-a'),document.getElementById('scene-b')];
const transition=document.getElementById('transition-mask'), header=document.getElementById('site-header');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), narrow=matchMedia('(max-width:700px), (max-width:1100px) and (orientation:portrait)');
const transitions=['ridge','aperture','shutters','slab','aperture','column','ridge','column','grid','column','slab','column','column','ridge','ridge'];
const sceneCache=new Map(), imageCache=new Map();
let isCinema=false, progress=0, lastScene=-1, requestedFrame=0, loadSerial=0, mountedKey='', pointerX=0, pointerY=0;
let activeSystem='fuel',activeApplication='utilities', navigationSerial=0;
let deterministicProgress=qs.has('screenshot')?0:null;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>n*n*(3-2*n);
const getMax=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight);
const isReduced=()=>reduce.matches||qs.get('reducedMotion')==='1';
const sceneMap=ids.map((id,i)=>({id,start:i/16,end:(i+1)/16,rest:(i+.42)/16,transitionStart:i<15?(i+.76)/16:null,transitionEnd:i<15?(i+1)/16:null}));
function warmImage(url){
 if(imageCache.has(url))return imageCache.get(url);
 const p=new Promise(resolve=>{const img=new Image();img.onload=()=>{if(img.decode)img.decode().catch(()=>{}).then(()=>resolve(true));else resolve(true)};img.onerror=()=>resolve(false);img.src=url;});imageCache.set(url,p);return p;
}
async function loadScene(index){
 if(index<0||index>=ids.length)return null;
 const key=ids[index]+(narrow.matches?'.mobile':'.desktop');
 if(!sceneCache.has(key))sceneCache.set(key,(async()=>{
  const response=await fetch('/assets/scenes/'+key+'.svg');if(!response.ok)throw new Error('Scene unavailable: '+key);
  const markup=await response.text();const doc=new DOMParser().parseFromString(markup,'image/svg+xml');
  const svg=doc.documentElement;if(svg.nodeName==='parsererror'||svg.querySelector('script'))throw new Error('Invalid scene');
  const urls=[...svg.querySelectorAll('image')].map(el=>el.getAttribute('href')).filter(Boolean);
  const loaded=await Promise.all(urls.map(warmImage));
  if(loaded.some(v=>!v))throw new Error('Artwork unavailable: '+key);
  return {key,markup,urls};
 })());
 return sceneCache.get(key);
}
async function mount(index){
 const key=index+':'+narrow.matches;
 if(mountedKey===key)return;
 const serial=++loadSerial;
 const current=await loadScene(index);
 if(serial!==loadSerial)return;
 slots[0].innerHTML=current.markup;slots[0].dataset.index=index;slots[0].style.visibility='visible';slots[0].style.clipPath='none';
 slots[1].innerHTML='';slots[1].style.visibility='hidden';
 mountedKey=key;
 root.classList.remove('booting','boot-jump');document.getElementById('stage-boot')?.remove();clearTimeout(window.__SERENITY_BOOT_TIMER__);
 applyChoice();render();
 if(index<15){
  const next=await loadScene(index+1);
  if(serial!==loadSerial)return;
  slots[1].innerHTML=next.markup;slots[1].dataset.index=index+1;applyChoice();render();
 }
 // Cache only nearby SVG strings. Browser resource cache retains reused image files.
 for(const k of sceneCache.keys())if(![ids[index-1],ids[index],ids[index+1]].some(id=>id&&k.startsWith(id+'.')))sceneCache.delete(k);
}
function setActive(index,local){
 const hideCopy=index<15&&local>.82;
 if(index!==lastScene){
  chapters.forEach((chapter,i)=>{chapter.classList.toggle('is-active',i===index);chapter.inert=isCinema&&i!==index;});
  lastScene=index;document.getElementById('scene-status').textContent=chapters[index].getAttribute('aria-label');
  document.querySelectorAll('.site-header nav a').forEach(a=>{if(a.hash==='#'+chapters[index].id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
 }
 const copy=chapters[index].querySelector('.chapter-content');copy.style.visibility=hideCopy?'hidden':'';copy.style.pointerEvents=hideCopy?'none':'';
 root.classList.toggle('at-cover',index===0&&local<.045);
 header.inert=index===0&&local<.045;
 root.classList.toggle('at-end',index===15);
}
function transformScene(slot,local,index){
 if(!slot.firstElementChild)return;
 const p=smooth(clamp(local/.76)),mobile=narrow.matches;
 for(const el of slot.querySelectorAll('[data-depth]')){
  const d=Number(el.dataset.depth||0), x=Number(el.dataset.pan||0),travel=Number(el.dataset.rise||0);
  const tx=(p-.4)*x*d+(mobile?0:pointerX*d*2);
  const ty=(p-.4)*travel*d+(mobile?0:pointerY*d*1.2);
  const scale=1+(p-.4)*Number(el.dataset.zoom||.015)*d;
  el.setAttribute('transform',`translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})`);
 }
 for(const el of slot.querySelectorAll('[data-explode]')){
  const [x,y]=el.dataset.explode.split(',').map(Number);el.style.transform=`translate(${(x*p).toFixed(1)}px,${(y*p).toFixed(1)}px)`;
 }
 slot.style.setProperty('--flow-offset',String(-p*160));
 for(const el of slot.querySelectorAll('[data-ion]')){el.setAttribute('transform',`translate(0 ${((p+Number(el.dataset.ion))%1)*105})`);}
 for(const el of slot.querySelectorAll('[data-electron]')){el.setAttribute('transform',`translate(${((p+Number(el.dataset.electron))%1)*190} 0)`);}
}
function render(){
 if(!isCinema)return;
 const scaled=clamp(progress)*16, index=Math.min(15,Math.floor(scaled)),local=index===15?clamp(scaled-15):scaled-index;
 setActive(index,local);root.style.setProperty('--progress',String(progress));
 if(mountedKey!==index+':'+narrow.matches){mount(index).catch(fallback);return;}
 transformScene(slots[0],local,index);transformScene(slots[1],0,index+1);
 const t=index<15?clamp((local-.76)/.24):0, ready=Boolean(slots[1].firstElementChild);
 transition.style.display='none';slots[0].style.clipPath='none';slots[0].style.transform='none';slots[1].style.transform='none';
 slots[0].style.visibility='visible';slots[1].style.visibility=t>0&&ready?'visible':'hidden';
 slots[1].style.clipPath='inset(0 100% 0 0)';
 if(t>0&&ready){
  const q=smooth(t),type=transitions[index];
  transition.dataset.type=type;
  if(type==='aperture'){
   const cx=narrow.matches?72:75,cy=narrow.matches?78:65,r=q*Math.hypot(innerWidth,innerHeight)*1.1;
   slots[1].style.clipPath=`circle(${r}px at ${cx}% ${cy}%)`;
   // A structural ring sits on the edge of the aperture; no cross-fade.
   transition.style.display='block';const wall=transition.firstElementChild;
   wall.style.cssText=`width:${r*2}px;height:${r*2}px;left:${cx}%;top:${cy}%;transform:translate(-50%,-50%);border:12px solid #1d3034;border-radius:50%;background:transparent;box-shadow:none;`;
  }else if(type==='shutters'){
   const close=1-Math.abs(2*q-1);slots[1].style.clipPath=q<.5?'inset(0 100% 0 0)':'none';
   transition.style.display='block';transition.firstElementChild.style.cssText=`width:100%;height:100%;top:0;left:0;background:linear-gradient(90deg,#1d3034 0%,#1d3034 ${close*50}%,transparent ${close*50}%,transparent ${100-close*50}%,#1d3034 ${100-close*50}%);box-shadow:none;`;
  }else if(type==='ridge'){
   const bottom=-.34+q*1.5;slots[1].style.clipPath=`inset(${clamp(1-bottom-.12)*100}% 0 0 0)`;
   transition.style.display='block';transition.firstElementChild.style.cssText=`width:140%;height:38%;left:-20%;top:auto;bottom:${bottom*100}%;background:#102b35;`;
  }else{
   const left=-.30+q*1.6,boundary=clamp(left+.15);
   slots[1].style.clipPath=`inset(0 ${(1-boundary)*100}% 0 0)`;
   transition.style.display='block';transition.firstElementChild.style.cssText=`width:30%;height:140%;top:-20%;left:${left*100}%;`;
  }
 }
 window.__SERENITY_QA__.p=progress;window.__SERENITY_QA__.sceneIndex=index;
 updateTextBoxes();
}
function updateTextBoxes(){
 const boxes=[];
 for(const el of document.querySelectorAll('.chapter.is-active h1,.chapter.is-active h2,.chapter.is-active p,.chapter.is-active .metric span,.chapter.is-active .metric strong,.site-header a,.site-header button')){
  const rect=el.getBoundingClientRect(),style=getComputedStyle(el);
  if(el.closest('.reading-extra')||el.classList.contains('hero-wordmark')||style.visibility==='hidden'||!rect.width||rect.bottom<0||rect.top>innerHeight)continue;
  if(el.closest('header')&&root.classList.contains('at-cover'))continue;
  if(rect.left<0||rect.right>innerWidth||rect.bottom>innerHeight)continue;
  boxes.push({label:el.className||el.tagName,color:style.color,fontSize:parseFloat(style.fontSize),fontWeight:parseInt(style.fontWeight)||400,x0:rect.x,y0:rect.y,x1:rect.right,y1:rect.bottom});
 }
 window.__QA_TEXT_BOXES__=boxes;
}
function queue(){if(requestedFrame)return;requestedFrame=requestAnimationFrame(()=>{requestedFrame=0;progress=deterministicProgress===null?clamp(scrollY/getMax()):deterministicProgress;render();});}
function applyChoice(){
 for(const el of stage.querySelectorAll('[data-system]'))el.classList.toggle('active',el.dataset.system===activeSystem);
 for(const el of stage.querySelectorAll('[data-application]'))el.toggleAttribute('hidden',el.dataset.application!==activeApplication);
}
async function setProgress(value){
 const token=++navigationSerial;
 window.__SERENITY_QA__.ready=false;document.body.removeAttribute('id');
 const p=clamp(Number(value)||0);progress=p;if(qs.has('screenshot'))deterministicProgress=p;
 if(isCinema){window.scrollTo({top:p*getMax(),behavior:'instant'});await mount(Math.min(15,Math.floor(p*16)));if(token!==navigationSerial)return;progress=p;render();}
 await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 if(token!==navigationSerial)return;
 updateTextBoxes();document.body.id='screenshot-ready';window.__SERENITY_QA__.ready=true;
}
function scrollToChapter(hash,update=true){
 const index=chapters.findIndex(el=>'#'+el.id===hash||'#'+el.dataset.scene===hash);
 if(index<0)return false;
 if(update)history.pushState(null,'',hash);
 if(isCinema){setProgress((index+(index===0?0:.12))/16).catch(fallback);}else document.getElementById(chapters[index].id).scrollIntoView();
 return true;
}
async function changeMode(cinema){
 const targetIndex=isCinema?Math.min(15,Math.floor(progress*16)):Math.max(0,chapters.findIndex(el=>el.getBoundingClientRect().bottom>130));
 if(cinema){
  await loadScene(targetIndex);isCinema=true;root.classList.add('cinema');lastScene=-1;mountedKey='';
  document.getElementById('reading-toggle').textContent='Reading view';document.getElementById('reading-toggle').setAttribute('aria-pressed','false');
  await setProgress((targetIndex+.12)/16);
 }else{
  isCinema=false;root.classList.remove('cinema','at-cover','at-end','booting','boot-jump');header.inert=false;clearTimeout(window.__SERENITY_BOOT_TIMER__);
  chapters.forEach(el=>{el.inert=false;el.querySelector('.chapter-content').style.cssText='';el.classList.remove('is-active');});
  slots.forEach(el=>el.replaceChildren());mountedKey='';++loadSerial;
  document.getElementById('reading-toggle').textContent='Cinematic view';document.getElementById('reading-toggle').setAttribute('aria-pressed','true');
  chapters[targetIndex]?.scrollIntoView();
 }
}
function fallback(error){console.warn('Cinematic artwork could not be loaded; complete reading view remains available.',error);changeMode(false);document.body.id='screenshot-ready';window.__SERENITY_QA__.ready=true;}
window.__SERENITY_QA__={setProgress,p:0,sceneIndex:0,ready:false,scenes:sceneMap,get mode(){return isCinema?'cinematic':'reading'},get activeSlots(){return slots.filter(s=>s.firstElementChild&&s.style.visibility!=='hidden').length}};
addEventListener('scroll',queue,{passive:true});
addEventListener('resize',()=>{mountedKey='';queue();},{passive:true});
addEventListener('pointermove',event=>{if(!isCinema||isReduced()||narrow.matches||qs.has('screenshot')||event.pointerType!=='mouse')return;pointerX=(event.clientX/innerWidth-.5);pointerY=(event.clientY/innerHeight-.5);queue();},{passive:true});
reduce.addEventListener('change',()=>{if(reduce.matches&&isCinema)changeMode(false);});
narrow.addEventListener('change',()=>{mountedKey='';queue();});
addEventListener('hashchange',()=>scrollToChapter(location.hash,false));
document.addEventListener('click',event=>{const a=event.target.closest('a[href^="#"]');if(a&&a.hash&&a.hash!=='#main-content'&&scrollToChapter(a.hash)){event.preventDefault();document.getElementById('site-menu').close();}});
const menu=document.getElementById('site-menu'),menuButton=document.getElementById('menu-toggle');
menuButton.addEventListener('click',()=>{menu.showModal();menuButton.setAttribute('aria-expanded','true');});
menu.addEventListener('close',()=>menuButton.setAttribute('aria-expanded','false'));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.getElementById('reading-toggle').addEventListener('click',()=>changeMode(!isCinema));
document.getElementById('menu-reading').addEventListener('click',()=>{menu.close();changeMode(false);});
document.getElementById('open-comparison').addEventListener('click',()=>document.getElementById('comparison-dialog').showModal());
const systems={fuel:'Fuel conditioning prepares a suitable feed for the stack. Requirements depend on composition and contaminants.',air:'Air supply delivers oxygen to the air electrode. Flow and pressure are controlled for the operating point.',heat:'Thermal management recovers and distributes heat while controlling temperature gradients across the ceramic stack.',power:'Power electronics and controls convert stack output into useful electricity and coordinate safe operation.'};
document.querySelectorAll('button[data-system]').forEach(b=>b.addEventListener('click',()=>{activeSystem=b.dataset.system;document.querySelectorAll('button[data-system]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.getElementById('system-description').textContent=systems[activeSystem];applyChoice();}));
const applications={utilities:['Remote utilities & microgrids','Distributed generation for communities and infrastructure beyond dependable grid access.'],rental:['Rental power providers','Portable and temporary power for changing sites, with fuel suitability and practical logistics established for each application.'],mining:['Mining & industrial operations','Local electricity for remote worksites and industrial loads. Site conditions determine the system requirements.']};
document.querySelectorAll('button[data-application]').forEach(b=>b.addEventListener('click',()=>{activeApplication=b.dataset.application;document.querySelectorAll('button[data-application]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const block=document.getElementById('application-copy');block.querySelector('h3').textContent=applications[activeApplication][0];block.querySelector('p').textContent=applications[activeApplication][1];applyChoice();}));
const metrics={efficiency:{values:['20–30%','>60%','>60% target'],widths:[30,60,60],note:'Electrical efficiency. Threshold bars end at 60%; “greater than” values are not exact measurements.'},startup:{values:['Seconds','3 hours','<15 min target'],widths:[1,100,8.3333],note:'Start-up time. The axis extends to 180 minutes. “Seconds” has no published exact duration; its marker is qualitative. Serenity targets less than 15 minutes.'},volume:{values:['15 m³','20 m³','1 m³ target'],widths:[75,100,5],note:'System volume in the published 300 kW comparison. Bars encode volume, not linear dimensions. All Serenity values remain development targets.'},fuel:{values:['Diesel only','Limited','Natural gas, H₂, biogas'],note:'Published fuel-flexibility comparison. Fuel quality and conditioning matter. The class-level “Limited” label is reproduced from Serenity, not a general limit on all SOFCs.'},emissions:{values:['High CO₂ / NOₓ / SOₓ','Low','Low'],note:'Qualitative company comparison. Fuel and operating conditions determine emissions. “Low” does not mean zero.'}};
document.querySelectorAll('button[data-metric]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('button[data-metric]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const m=metrics[b.dataset.metric],chart=document.getElementById('comparison-chart');chart.replaceChildren();['Diesel','Conventional SOFC','Serenity SOFC'].forEach((label,i)=>{const row=document.createElement('div');row.className='chart-row'+(i===2?' target':'')+(!m.widths?' textual':'');const name=document.createElement('span');name.textContent=label;row.append(name);if(m.widths){const track=document.createElement('div');track.className='bar-track';const bar=document.createElement('i');bar.style.width=m.widths[i]+'%';track.append(bar);row.append(track);}const value=document.createElement('b');value.textContent=m.values[i];row.append(value);chart.append(row);});document.getElementById('chart-note').textContent=m.note;}));
const inquiry=document.getElementById('inquiry-dialog'),form=document.getElementById('inquiry-form');
document.getElementById('open-inquiry').addEventListener('click',()=>{document.getElementById('dialog-form-home').append(form);inquiry.showModal();});
inquiry.addEventListener('close',()=>document.getElementById('form-home').append(form));
form.hidden=false;
form.querySelector('button[type=submit]').disabled=false;
let draft='';
form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;const data=new FormData(form);const name=String(data.get('name')).trim(),email=String(data.get('email')).trim(),company=String(data.get('company')||'').trim(),industry=String(data.get('industry')).trim(),message=String(data.get('message')).trim();draft=`Name: ${name}\nEmail: ${email}\nCompany: ${company}\nIndustry: ${industry}\n\n${message}`;const subject=`Serenity Power Inquiry${company?' — '+company:''}`;document.getElementById('email-link').href='mailto:contact@serenitypower.ca?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(draft);document.getElementById('draft-preview').textContent=draft;document.getElementById('inquiry-result').hidden=false;document.getElementById('email-link').focus();});
document.getElementById('copy-inquiry').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(draft);document.getElementById('copy-status').textContent='Draft copied.';}catch{const selection=getSelection(),range=document.createRange();range.selectNodeContents(document.getElementById('draft-preview'));selection.removeAllRanges();selection.addRange(range);document.getElementById('copy-status').textContent='Select and copy the highlighted draft.';}});
(async()=>{
 const start=qs.has('p')?clamp(Number(qs.get('p'))):Math.max(0,chapters.findIndex(el=>'#'+el.id===location.hash))/16;
 if(qs.get('view')==='reading'||isReduced()){
  document.getElementById('reading-toggle').textContent='Cinematic view';document.getElementById('reading-toggle').setAttribute('aria-pressed','true');
  await document.fonts.ready;document.body.id='screenshot-ready';window.__SERENITY_QA__.ready=true;return;
 }
 try{await loadScene(Math.min(15,Math.floor(start*16)));isCinema=true;root.classList.add('cinema');await setProgress(start);if(location.hash&&!qs.has('p'))scrollToChapter(location.hash,false);}
 catch(error){fallback(error);}
})();
})();
