const {launch,sleep}=require('./session.cjs');
async function baseline(name){
 const {tab,close}=await launch(name);
 try{
  await tab.call("Page.navigate",{url:"https://www.tiktok.com/foryou"});
  for(let n=0;n<38;n++){await sleep(1000);if(await tab.run("!!document.querySelector('[data-e2e=anchoring-chrome-host] a, [data-e2e=video-author-uniqueid]')").catch(()=>false))break}
  await sleep(1700);
  const state=()=>tab.run(`(()=>{
   let host=document.querySelector('[data-e2e=anchoring-chrome-host]')||document.querySelector('main')||document;
   return {
    elements:[...host.querySelectorAll('[data-e2e]')].slice(0,45).map(i=>i.getAttribute('data-e2e')).join(','),
    anchors:[...host.querySelectorAll('a')].slice(0,10).map(i=>[i.getAttribute('data-e2e'),i.pathname.replace(/@[^/]+/,'@user').slice(0,12),i.getBoundingClientRect().width]),
    player:[...document.querySelectorAll('article video')].map(v=>[v.paused,Math.round(v.getBoundingClientRect().top),Math.round(v.currentTime),v.readyState]),
    dialogs:[...document.querySelectorAll('[role=dialog]')].map(v=>v.innerText.slice(0,30))
   }
  })()`);
  console.log(name,await state());
  await tab.call("Input.dispatchMouseEvent",{type:"mouseWheel",x:700,y:350,deltaY:350,deltaX:0});
  await sleep(2300); console.log(name,'scroll',(await state()).player);
  await tab.run('document.querySelector("[data-e2e=nav-search]")?.click()');
  await sleep(900); console.log(name,'search',await tab.run('Array.from(document.querySelectorAll("input")).map(i=>[i.placeholder,i.clientWidth,i===document.activeElement])'));
 }finally{await close()}
}
Promise.all(['Brave','Chrome'].map(baseline)).catch(console.error);
