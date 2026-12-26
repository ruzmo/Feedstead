const {launch,sleep}=require('./session.cjs');
async function check(name) {
 const {load,tab,cmd,close}=await launch(name);
 try {
  const pop=await load();
  const shot=async()=>{
    const result=await tab.run('('+describe.toString()+')()');
    console.log(name,JSON.stringify(result));
  };
  function describe(){
    const dock=document.querySelector('[data-feedstead=dock]');
    const rect=dock?.firstChild.getBoundingClientRect();
    const main=document.querySelector('main:has([data-e2e=anchoring-player-column])');
    const v=[...document.querySelectorAll('article video')].find(v=>v.getBoundingClientRect().top<innerHeight/2 && v.getBoundingClientRect().bottom>innerHeight/2);
    return {width:innerWidth,main:main?.clientWidth,videoX:Math.round(v?.getBoundingClientRect().left+v?.clientWidth/2),
      fs:!!document.fullscreenElement,dock:dock?.firstChild.textContent,hit:rect&&document.elementFromPoint(rect.x+10,rect.y+10)===dock.firstChild,
      index:v?.closest('article').id,level:v?.volume,muted:v?.muted,ready:v?.readyState,blocked:!!document.querySelector('[role=dialog][aria-modal=true]')};
  }
  await tab.call('Page.navigate',{url:'https://www.tiktok.com/foryou'});
  await cmd('Target.activateTarget',{targetId:tab.targetId});
  for(let i=0;i<80;i++){await sleep(850);if(await tab.run('!!document.querySelector("[data-e2e=anchoring-chrome-host] a")').catch(()=>false))break}
  await sleep(2100);
  await shot();
  await pop.run('document.getElementById("theater").click()');
  await sleep(950);
  await shot();
  const point=await tab.run('(()=>{const b=document.querySelector("[data-feedstead=dock] button");const r=b?.getBoundingClientRect();if(r&&document.elementFromPoint(r.x+10,r.y+10)===b)return {x:r.x+10,y:r.y+10}})()');
  if(point)for(const type of ['mousePressed','mouseReleased'])await tab.call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  await sleep(1000);await shot();
  if(await tab.run('!!document.fullscreenElement'))await tab.run('document.exitFullscreen()');
  await pop.run('document.getElementById("theater").click()');
  await sleep(900);
  for(let k=0;k<3;k++){
   await tab.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:740,y:360,deltaX:0,deltaY:550});
   await sleep(110);
  }
  await sleep(1600);
  await shot();
  await pop.run('(()=>{let s=document.querySelector("#level");s.value=37;s.dispatchEvent(new Event("change"))})()');
  await sleep(1000);await shot();
  await tab.call('Page.reload');
  for(let i=0;i<55;i++){await sleep(850);if(await tab.run('!!document.querySelector("article video")').catch(()=>false))break}
  await sleep(2200);
  console.log(name,'reload');await shot();
 }finally{await close()}
}
Promise.all(['Brave','Chrome'].map(check)).catch(e=>{console.error(e);process.exitCode=1});
