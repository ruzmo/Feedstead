const {launch,sleep}=require('./session.cjs');
async function run(name){
 const {tab,load,close,cmd}=await launch(name);
 const log=(...args)=>console.log(name,...args);
 const wait=async (expr,ms=30000)=>{
   const until=Date.now()+ms;
   while(Date.now()<until){
    if(await tab.run(expr).catch(()=>false))return true;
    await sleep(450);
   }
   return false;
 };
 try{
  const pop=await load();
  const pick=async (id, delay=700)=>{
    await pop.run('document.querySelector("#'+id+'").click()');
    await sleep(delay);
    return pop.run('document.querySelector("#status").textContent');
  };
  const state=()=>tab.run(`(()=>{
    const videos=[...document.querySelectorAll("article video")];
    const main=videos.find(v=>v.getBoundingClientRect().top<innerHeight/2 && v.getBoundingClientRect().bottom>innerHeight/2);
    return {index:main?.closest("article").id,paused:main?.paused,seconds:Math.floor(main?.currentTime||0),playing:videos.filter(v=>!v.paused).length};
  })()`);
  const key=async(key,code,num)=>{
   for(const type of ['keyDown','keyUp']){
    await tab.call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:num,...(type==='keyDown'&&key===' '?{text:' '}:{})});
   }
  };
  await tab.call("Page.navigate",{url:"https://www.tiktok.com/foryou"});
  const ready=await wait('!!document.querySelector("[data-e2e=anchoring-chrome-host] a[data-e2e=video-author-avatar]") && !!document.querySelector("article video")',50000);
  if(!ready){log('No supported player',await tab.run('[location.pathname,document.title,document.querySelectorAll("article").length]'));return}
  await cmd('Target.activateTarget',{targetId:tab.targetId});
  await sleep(1700);
  log('initial',await state(),await tab.run('(()=>{let v=document.querySelector("article video");return [v?.currentTime,v?.readyState,v?.played.length,document.hidden,!!document.querySelector("[data-feedstead=play]"),v?.ended,!!v?.srcObject,location.pathname,document.readyState]})()'));
  if((await state()).paused)await wait('!!document.querySelector("[data-feedstead=play]")',4500);
  log('pin',await pick("pin"));
  const first=await pop.run('document.querySelector("#list a")?.href');
  const pos=await tab.run('(()=>{const r=document.querySelector("[data-feedstead=play]")?.getBoundingClientRect();return r&&{x:r.left+r.width/2,y:r.top+r.height/2}})()');
  const focus=()=>tab.run(`(()=>{
    const b=document.querySelector('[data-feedstead=play]'),box=b?.getBoundingClientRect();
    const c=document.querySelector('[data-e2e=anchoring-playback-control-play]');
    const hit=box&&document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
    return {control:c?.tagName,label:c?.getAttribute('aria-label'),controlParent:c?.parentNode.tagName,hit:hit?.tagName,which:hit?.getAttribute('data-feedstead')||hit?.className?.toString().slice(0,50),dialogs:[...document.querySelectorAll('[role=dialog]')].map(el=>el.innerText.slice(0,22)),time:document.querySelector('article video')?.currentTime}
  })()`);
  log("pre click",await focus());
  if(pos && (await focus()).which==='play')for(const type of ['mousePressed','mouseReleased'])await tab.call('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1});
  await sleep(1900);
  log('play click',!!pos,'button gone',await tab.run('!document.querySelector("[data-feedstead=play]")'),await state());
  if(pos && (await state()).paused){
    log("after click",await focus());
    const point=await tab.run('(()=>{const c=document.querySelector("[data-e2e=anchoring-playback-control-play]"); const r=c?.getBoundingClientRect(); if(r?.width && c.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    if(point)for(const type of ['mousePressed','mouseReleased'])await tab.call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
    await sleep(1700);log("native click",!!point,await state());
  }
  if(first)log('dedupe',await pick('pin'));
  await key("ArrowDown","ArrowDown",40);
  await sleep(2100);
  log('after down',await state(),'pin',await pick('pin'));
  const pins=await pop.run('document.querySelectorAll("#list a").length');
  log('unique pins',pins);
  await tab.run('document.querySelector("[data-e2e=nav-search]")?.click()');
  await sleep(900);
  if(await tab.run('document.activeElement?.placeholder==="Search"')){
   const before=await state();
   await tab.call("Input.insertText",{text:"blue"});
   await key(" ","Space",32);
   await tab.call("Input.insertText",{text:"sky"});
   await sleep(450);
   log('typing',await tab.run('document.activeElement.value === "blue sky"'),'same clip',before.index===(await state()).index);
   await key("Escape","Escape",27);
  }else log('Search box unavailable');
  if(first){
    const u=new URL(first);
    if(u.origin!=='https://www.tiktok.com'||!/^\/@[\w.-]+\/video\/\d+$/.test(u.pathname))throw Error('Bad pin');
    await tab.call("Page.navigate",{url:first});
    const played=await wait('Array.from(document.querySelectorAll("video")).some(v=>v.readyState>=2&&v.clientWidth>150)',35000);
    const correct=await tab.run('location.pathname==='+JSON.stringify(u.pathname));
    log('reopened',correct,'media loaded',played,'clip id matched',await tab.run('Array.from(document.querySelectorAll("video")).some(v=>v.closest("[id]")?.id.endsWith("'+u.pathname.split('/').pop()+'"))'),'direct pin',await pick('pin'));
    await pop.run('document.querySelector("#list button")?.click()');await sleep(400);
    log('remove',await pop.run('document.querySelectorAll("#list a").length')===pins-1);
  }
 }finally{await close()}
}
Promise.allSettled(['Brave','Chrome'].filter(n=>!process.argv[2]||n===process.argv[2]).map(run)).then(results=>results.forEach(r=>{if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}}));
