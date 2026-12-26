const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function launch(name){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'feedstead-live-'));
 const browser=spawn(path.join(process.env.ProgramFiles,name==='Chrome'?'Google/Chrome/Application/chrome.exe':'BraveSoftware/Brave-Browser/Application/brave.exe'),['--headless','--window-size=1400,950','--no-first-run','--no-default-browser-check','--mute-audio','--user-data-dir='+profile,'--remote-debugging-pipe','--enable-unsafe-extension-debugging','about:blank'],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
 let next=0,buf='',pending=new Map();
 browser.stdio[4].setEncoding('utf8');
 browser.stdio[4].on('data',chunk=>{
   const lines=(buf+chunk).split('\0'); buf=lines.pop();
   for(const line of lines){const obj=JSON.parse(line);pending.get(obj.id)?.(obj);}
 });
 function cmd(method,params={},sessionId){
   return new Promise((res,rej)=>{
     const id=++next;
     const t=setTimeout(()=>{pending.delete(id);rej(Error(method+' timeout'))},14000);
     pending.set(id,r=>{clearTimeout(t);pending.delete(id);r.error?rej(Error(method+': '+r.error.message)):res(r.result)});
     browser.stdio[3].write(JSON.stringify({id,sessionId,method,params})+'\0');
   });
 }
 async function close(){
  try{await cmd('Browser.close')}catch{}
  await sleep(900);
  if(browser.exitCode===null)browser.kill();
  if(path.dirname(profile)===os.tmpdir()&&path.basename(profile).startsWith('feedstead-live-'))fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});
 }
 async function attach(targetId){
   const {sessionId}=await cmd('Target.attachToTarget',{targetId,flatten:true});
   const call=(method,params)=>cmd(method,params,sessionId);
   const run=async(expression)=>{
    const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
    return result.result.value;
   };
   return {call,run,targetId};
 }
 try {
  const tab=await attach((await cmd('Target.createTarget',{url:'about:blank'})).targetId);
  await sleep(650);
  for(const other of (await cmd('Target.getTargets')).targetInfos){
   if(other.type==='page'&&other.targetId!==tab.targetId&&other.url==='about:blank')await cmd('Target.closeTarget',{targetId:other.targetId});
  }
  await cmd('Target.activateTarget',{targetId:tab.targetId});
  async function load(folder=path.resolve(__dirname,'../extension')){
   const {id}=await cmd('Extensions.loadUnpacked',{path:path.resolve(folder)});
   const pop=await attach((await cmd('Target.createTarget',{url:'chrome-extension://'+id+'/popup.html',background:true})).targetId);
   await cmd('Target.activateTarget',{targetId:tab.targetId});
   await sleep(600);
   return pop;
  }
  return {name,cmd,tab,load,close};
 } catch(e){await close();throw e;}
}
module.exports={launch,sleep};
