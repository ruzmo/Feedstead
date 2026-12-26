const {launch,sleep}=require('./session.cjs');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const steps=Number(process.env.STEPS||60);
const directory=path.resolve(process.argv[2]||'extension');
const version=require(path.join(directory,'manifest.json')).version;
const results=path.resolve(process.env.FEEDSTEAD_RESULTS||'results');
fs.mkdirSync(results,{recursive:true});
function snapshot(){
 const nodes=[...document.querySelectorAll('article[id^="one-column-item-"]')];
 const card=nodes.find(n=>{const r=n.getBoundingClientRect();return r.top<innerHeight/2&&r.bottom>innerHeight/2});
 const v=card?.querySelector('video');
 const all=[...document.querySelectorAll('video')];
 const quality=v?.getVideoPlaybackQuality();
 return {i:card?Number(card.id.split('-').pop()):null,cards:nodes.length,videos:all.length,playing:all.filter(n=>!n.paused).length,
  paused:v?.paused,ready:v?.readyState,t:v&&+v.currentTime.toFixed(2),level:v?.volume,muted:v?.muted,err:v?.error?.code,
  frames:quality?.totalVideoFrames,dropped:quality?.droppedVideoFrames,
  blocked:[...document.querySelectorAll('dialog[open],[role=dialog][aria-modal=true],#captcha_container')].some(e=>{
   const r=e.getBoundingClientRect();
   if(e.id==='loginModalContentContainer'&&r.height<=70&&r.bottom>=innerHeight-2)
    return /What would you like to watch on TikTok/i.test(document.body.innerText.replace(/\s+/g,' '));
   return r.width>0 && e.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }),
  target:document.elementFromPoint(740,360)?.closest('[data-e2e]')?.getAttribute('data-e2e')};
}
async function bench(name){
 const {tab,cmd,load,close}=await launch(name);
 const log=(...args)=>console.log(name,...args);
 const out={name,version,steps,rows:[],memory:[]};
 const save=()=>fs.writeFileSync(path.join(results,name+'-'+version+'.json'),JSON.stringify(out,null,2));
 const state=()=>tab.run('('+snapshot.toString()+')()');
 const start=Date.now();
 const memory=async n=>{
  const ids=(await cmd("SystemInfo.getProcessInfo")).processInfo.map(p=>p.id).filter(x=>Number.isInteger(x)&&x>0);
  const priv=Number(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Measure-Object -Property PrivateMemorySize64 -Sum).Sum'],{windowsHide:true,encoding:'utf8'}).trim());
  const {usedSize}=await tab.call('Runtime.getHeapUsage');
  const {nodes}=await tab.call('Memory.getDOMCounters');
  const m={n,privateMiB:Math.round(priv/1048576),heapMiB:Math.round(usedSize/1048576),nodes};out.memory.push(m);log(m);
 };
 try{
  const pop=await load(directory);
  out.browser=(await cmd('Browser.getVersion')).product;
  const url="https://www.tiktok.com/foryou";
  await tab.call('Page.navigate',{url});
  await cmd('Target.activateTarget',{targetId:tab.targetId});
  for(let n=0;n<80;n++){
   await sleep(900);
   if(await tab.run('!!document.querySelector("[data-e2e=anchoring-chrome-host] [data-e2e=video-author-avatar]") && !!document.querySelector("article video")').catch(()=>false))break;
  }
  await sleep(2200);
  out.loadedSec=Math.round((Date.now()-start)/1000);
  const point=await tab.run('(()=>{const btn=document.querySelector("[data-feedstead=play]");const r=btn?.getBoundingClientRect();if(r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===btn)return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  if(point)for(const type of ['mousePressed','mouseReleased'])await tab.call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  await sleep(1100);
  const initial=await state();
  log(version,'ready',out.loadedSec,initial);out.initial=initial;
  if(initial.i==null){
   log('page',await tab.run('[location.pathname,document.title,document.readyState,document.body.innerText.slice(0,100)]'));
   out.stop='Feed unavailable';return
  }
  if(await pop.run('!!document.querySelector("#level")')){
    await pop.run('(()=>{const slider=document.querySelector("#level");slider.value=37;slider.dispatchEvent(new Event("input"));slider.dispatchEvent(new Event("change"))})()');
    await sleep(900);out.volumeTest=await state();
  }
  const begin=Date.now();
  let direction=1,stuck=0;
  await memory(0);
  for(let n=1;n<=steps;n++){
   let before=await state();
   if(before.blocked || !before.target){
    // Only dismiss the visible optional topic chooser and captions help in our test window.
    await sleep(1200);
    const point=await tab.run(`(()=>{
     if(document.querySelector('#captcha_container'))return;
     if(/What would you like to watch on TikTok/i.test(document.body.innerText.replace(/\\s+/g," ")) || document.querySelector("#loginModalContentContainer")){
      for(const y of [169,172,165]){
       const hit=document.elementFromPoint(894,y);
       if(hit?.closest('svg') && innerWidth===1384 && !hit.closest("article,main") && !document.elementFromPoint(740,360)?.closest("article")) return {x:894,y};
      }
     }
     const channel=document.querySelector('[data-e2e="channel-item"]')?.closest('[role="dialog"]');
     const b=channel?.querySelector('[aria-label="Close" i],[aria-label="Close_button"],[data-e2e*="close"]') ||
       document.querySelector('[data-e2e="desktop-playback-caption-modal"] [aria-label="Close_button"]');
     const r=b?.getBoundingClientRect();
     if(r?.width&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    if(point){
      await tab.call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
      for(const type of ['mousePressed','mouseReleased'])await tab.call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
      await sleep(1050);
      out.prompts=(out.prompts||0)+1;
    }
    before=await state();
   }
   if(before.blocked){
    const obstruction=await tab.run(`(()=>{
     if(document.querySelector("#captcha_container"))return "Verification";
     const middle=document.elementFromPoint(740,360);
     if(middle?.closest('article,[data-e2e=anchoring-chrome-host],[data-e2e=anchoring-player-column]'))return null;
     return [middle?.tagName,middle?.closest('[data-e2e]')?.dataset.e2e,document.body.innerText.includes("What would you like"),document.elementFromPoint(894,169)?.tagName];
    })()`);
    if(obstruction && obstruction!=="Verification"){
     log("dialog",obstruction);
     for(const type of ['keyDown','keyUp'])await tab.call('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
     await sleep(1500);
     before=await state();
     if(before.blocked&&!await tab.run('!!document.elementFromPoint(740,360)?.closest("article,[data-e2e=anchoring-chrome-host],[data-e2e=anchoring-player-column]")')){out.stop='Dialog';break}
    }else if(obstruction){out.stop='Verification';break}
   }
   if(before.i===0)direction=1;
   if(before.i>=10)direction=-1;
   const gesture=n%5===0?'burst':n%2?'wheel':'key';
   const t0=Date.now();
   if(gesture==='key'){
    const key=direction>0?'ArrowDown':'ArrowUp';
    for(const type of ['keyDown','keyUp'])await tab.call('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:direction>0?40:38});
   }else{
    for(let j=0;j<(gesture==='burst'?3:1);j++){
     if(j)await sleep(110);
     await tab.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:740,y:360,deltaX:0,deltaY:direction*550});
    }
   }
   await sleep(Math.max(0,1050-(Date.now()-t0)));
   const a=await state();
   await sleep(1900);
   const b=await state();
   const delta=b.i!=null&&before.i!=null?(b.i-before.i)*direction:null;
   const row={n,gesture,direction,from:before.i,delta,a,b,elapsed:Math.round((Date.now()-begin)/1000)};
   out.rows.push(row);
   if(n<=5||n%10===0||delta!==1)log(n,gesture,b.i,delta,b.t,b.ready,b.playing,b.level);
   stuck=delta===0||delta==null?stuck+1:0;
   if(stuck===2&&b.i>0){direction=-direction}
   if(n%10===0)await memory(n);
   save();
   if(stuck>=5){out.stop='Feed stopped advancing';break}
  }
  out.durationSec=Math.round((Date.now()-begin)/1000);
  if(out.rows.length%10)await memory(out.rows.length);
  log('finished',out.durationSec,out.stop);
 }catch(e){log(e.message);out.error=e.message;process.exitCode=1}
 finally{save();await close()}
}
Promise.allSettled(['Chrome','Brave'].filter(n=>!process.argv[3]||n===process.argv[3]).map(bench)).then(rs=>rs.forEach(r=>{if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}}));
