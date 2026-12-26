const path = require("node:path"), os = require("node:os"), fs = require("node:fs");
const {spawn} = require("node:child_process");
const temp = fs.mkdtempSync(path.join(os.tmpdir(),"feedstead-smoke-"));
const copy = path.join(temp,"extension");
fs.cpSync(path.resolve(__dirname,"../extension"),copy,{recursive:true});
const manifest = require(path.join(copy,"manifest.json"));
manifest.content_scripts[0].matches=["http://127.0.0.1/*"];
manifest.content_scripts[0].js.push("smoke.js");
fs.writeFileSync(path.join(copy,"manifest.json"),JSON.stringify(manifest));
fs.writeFileSync(path.join(copy,"smoke.js"),"("+probe.toString()+")()");
async function probe(){
 await new Promise(r=>document.addEventListener("DOMContentLoaded",r,{once:true}));
 const txt=document.querySelector("textarea");
 const key=()=>txt.dispatchEvent(new KeyboardEvent("keydown",{key:" ",bubbles:true,cancelable:true}));
 let count=0;
 document.addEventListener("keydown",()=>count++);
 const native=key();
 const protectedSpace=count===0;
 await chrome.storage.local.set({typing:false});
 await new Promise(r=>setTimeout(r,200));
 key();
 document.body.dataset.result=(native&&protectedSpace&&count===1)?"PASS":"FAIL";
}
const server=require("node:http").createServer((req,res)=>{
 if(req.url==="/"){
 res.setHeader("Content-Type","text/html");
 res.end('<textarea></textarea><script>setTimeout(()=>fetch("/result/"+(document.body.dataset.result||"missing")),1800)</script>');
 }else{res.end();if(req.url.startsWith("/result/"))complete(req.url.slice(8));}
});
let complete;
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const result=new Promise(r=>complete=r);
 const child=spawn(path.join(process.env.ProgramFiles,"BraveSoftware/Brave-Browser/Application/brave.exe"),["--headless","--no-first-run","--disable-background-networking","--no-default-browser-check","--user-data-dir="+path.join(temp,"profile"),"--load-extension="+copy,"http://127.0.0.1:"+server.address().port+"/"],{stdio:"ignore",windowsHide:true});
 const timer=setTimeout(()=>complete("timeout"),9500);
 const msg=await result;
 console.log("Brave extension smoke",msg);
 if(msg!=="PASS")process.exitCode=1;
 clearTimeout(timer);
 server.close();server.closeAllConnections();
 if(child.pid&&child.exitCode===null){const stopped=new Promise(r=>child.once("exit",r));child.kill();await stopped;}
 await new Promise(r=>setTimeout(r,750));
 if(path.dirname(temp)===os.tmpdir()&&path.basename(temp).startsWith("feedstead-smoke-"))fs.rmSync(temp,{recursive:true,force:true,maxRetries:4});
})();
