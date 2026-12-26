const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const {spawnSync} = require("node:child_process");
const {pathToFileURL} = require("node:url");
const ext = path.resolve(__dirname,"../extension");
const temp = fs.mkdtempSync(path.join(os.tmpdir(),"feedstead-test-"));
const manifest = JSON.parse(fs.readFileSync(path.join(ext,"manifest.json")));
if (manifest.permissions.join() !== "storage") throw Error("unexpected permissions");
const fixture = path.join(temp,"test.html");
const script = name => '<script src="'+pathToFileURL(path.join(ext,name))+'"></script>';
const popup = fs.readFileSync(path.join(ext,"popup.html"),"utf8").split("<header>")[1].split("<script")[0];
fs.writeFileSync(fixture, '<!doctype html><meta charset="utf-8"><style>video{position:absolute;width:160px;height:200px;left:0;top:0}#other{left:180px;width:130px}#away{top:1800px}</style>' +
'<script>let values={}, change, listener; const api=window.chrome; api.storage={local:{get:async d=>({...d,...values}),set:async o=>{Object.assign(values,o);for(let fn of changeHandlers)fn(Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{newValue:v}])),"local")}},onChanged:{addListener:f=>changeHandlers.push(f)}};const changeHandlers=[];api.runtime={id:"test",onMessage:{addListener:fn=>listener=fn}};api.tabs={query:async()=>[{id:1}],sendMessage:(_,m)=>new Promise(resolve=>listener(m,{id:"test"},resolve))}</script>'+
script("common.js")+script("tools.js")+script("feed.js")+
'<article><video id="main"></video><a href="https://www.tiktok.com/@sample/video/123456789?ref=test">link</a></article><video id="other"></video><video id="away"></video><textarea></textarea><div contenteditable="true" id="edit"></div><header>'+popup+script("popup.js")+
'<pre id="out"></pre><script>('+test.toString()+')().catch(e=>document.querySelector("#out").textContent=e.stack)</script>');
async function test(){
 const checks=[];
 function check(value,label){if(!value) throw Error(label);checks.push(label)}
 const tick = ms => new Promise(resolve=>setTimeout(resolve,ms));
 await tick(10);
 let seen=0;
 document.addEventListener("keydown",()=>seen++);
 const key=(el,opts={})=>el.dispatchEvent(new KeyboardEvent("keydown",{key:" ",bubbles:true,cancelable:true,...opts}));
 check(key(document.querySelector("textarea"))&&seen===0,"textarea");
 check(key(document.querySelector("#edit"))&&seen===0,"editor");
 key(document.body);key(document.querySelector("textarea"),{ctrlKey:true});key(document.querySelector("textarea"),{isComposing:true});
 check(seen===3,"normal controls");
 byId("typing").click();await tick(10);key(document.querySelector("textarea"));check(seen===4,"switch");
 check(!canonicalClip("https://example.com/@abc/video/123"),"domain check");
 byId("pin").click();await tick(320);
 check(!values.pins?.length,"two similarly sized players");
 byId("other").style.width="80px";
 byId("pin").click();await tick(320);
 check(values.pins?.[0]==="https://www.tiktok.com/@sample/video/123456789","pin and strip query");
 byId("pin").click();await tick(320);check(values.pins.length===1,"deduplication");
 byId("list").querySelector("button").click();await tick(10);check(values.pins.length===0,"remove");
 document.querySelector("article").appendChild(document.createElement("a")).href="https://www.tiktok.com/@other/video/987";
 byId("pin").click();await tick(320);check(!values.pins.length,"ambiguous clip");
 const article=document.querySelector("article");
 article.querySelectorAll("a").forEach(a=>a.remove());
 const column=document.createElement("main");
 column.dataset.e2e="anchoring-player-column";
 document.body.append(column);
 column.append(article);
 article.id="xgwrapper-0-1234567890123456789";
 const overlay=document.createElement("div");
 overlay.dataset.e2e="anchoring-chrome-host";
 overlay.innerHTML='<a style="position:fixed;top:10px" data-e2e="video-author-avatar" href="https://www.tiktok.com/@sample">Author</a>';
 document.body.append(overlay);
 byId("pin").click();await tick(320);
 check(values.pins[0]==="https://www.tiktok.com/@sample/video/1234567890123456789","separate creator overlay");
 article.id="xgwrapper-1-2234567890123456789";
 byId("pin").click();await tick(80);
 overlay.firstChild.href="https://www.tiktok.com/@newauthor";
 await tick(240);check(values.pins.length===1,"changing overlay");
 history.replaceState(null,"","/foryou");
 article.id="one-column-item-0";
 const playButton=()=>document.querySelector("[data-feedstead=play]");
 Object.defineProperty(byId("main"),"readyState",{value:4, configurable:true});
 let played=0;
 byId("main").play=()=>{played++;return Promise.resolve()};
 Object.defineProperty(byId("main"),"currentTime",{value:0.133,configurable:true});
 byId("main").dispatchEvent(new Event("playing"));
 byId("main").dispatchEvent(new Event("pause"));await tick(520);
 check(playButton(),"play offered on paused first clip");
 byId("starter").click();await tick(520);
 check(!playButton(),"play switch off");
 byId("starter").click();await tick(520);
 playButton().click();
 check(!playButton()&&played===1,"play button sends one request");
 const paused=[];
 for(const v of document.querySelectorAll("video")){
   Object.defineProperties(v,{paused:{value:false,configurable:true},readyState:{value:4}});
   v.pause=()=>paused.push(v.id);
 }
 byId("main").dispatchEvent(new Event("playing"));await tick(500);
 check(paused.join()==="away","only offscreen paused ("+paused.join()+")");
 byId("quiet").click();await tick(10);byId("main").dispatchEvent(new Event("playing"));await tick(500);
 check(paused.length===1,"playback switch");
 const mainVideo=byId("main");
 byId("level").value="37";
 const wasMuted=mainVideo.muted;
 byId("level").dispatchEvent(new Event("change"));
 await tick(50);
 check(mainVideo.volume===0.37&&mainVideo.muted===wasMuted,"volume retains mute");
 mainVideo.volume=0.9;
 mainVideo.dispatchEvent(new Event("play"));
 check(mainVideo.volume===0.37,"new playback volume");
 mainVideo.volume=.7;mainVideo.dispatchEvent(new Event("volumechange"));await tick(210);
 check(mainVideo.volume===.37,"late site volume reset");
 byId("remember").click();await tick(30);mainVideo.volume=.4;
 mainVideo.dispatchEvent(new Event("play"));check(mainVideo.volume===.4,"volume opt out");
 byId("theater").click();await tick(50);
 check(document.documentElement.hasAttribute("data-feedstead-theater")&&document.querySelector("[data-feedstead=dock]"),"theater");
 document.querySelector("[data-feedstead=dock] button:last-child").click();await tick(50);
 check(!document.documentElement.hasAttribute("data-feedstead-theater"),"exit theater");
 const nav=document.createElement("button");nav.dataset.e2e="feed-navigation-next";let jumps=0;
 nav.onclick=()=>jumps++;column.append(nav);
 const wheel=(target,options={})=>target.dispatchEvent(new WheelEvent("wheel",{bubbles:true,cancelable:true,deltaY:100,...options}));
 wheel(mainVideo);wheel(mainVideo);wheel(mainVideo);
 check(jumps===1,"one burst one click");
 await tick(420);wheel(mainVideo);check(jumps===2,"separate gestures");
 check(wheel(mainVideo,{ctrlKey:true})&&wheel(document.querySelector("textarea"))&&jumps===2,"native zoom and editor");
 key(document.body,{key:"ArrowDown"});key(document.body,{key:"ArrowDown",repeat:true});key(document.querySelector('textarea'),{key:"ArrowDown"});
 check(jumps===3,"one step per press and no typing conflicts");
 const banner=document.createElement("div");
 banner.style.cssText="position:fixed;inset:auto auto 0 0;width:550px;height:64px";
 banner.setAttribute("aria-modal","true");
 banner.setAttribute("role","dialog");
 banner.id="loginModalContentContainer";document.body.append(banner);
 key(document.body,{key:"ArrowDown"});check(jumps===4,"collapsed banner");
 banner.style.height="400px";key(document.body,{key:"ArrowDown"});check(jumps===4,"modal respected");banner.remove();
 byId("oneStep").click();await tick(30);check(wheel(mainVideo)&&jumps===4,"scroll opt out");
 const away=byId("away");column.append(away);away.preload="auto";away.style.top="4000px";
 Object.defineProperty(away,"paused",{value:true});
 window.dispatchEvent(new Event("resize"));await tick(400);
 check(away.preload==="none","far player preload");
 byId("economy").click();await tick(40);check(away.preload==="auto","preload restored");
 byId("recovery").click();await tick(50);byId("recovery").click();await tick(5100);
 const retryButton=document.querySelector("[data-feedstead=retry]");
 check(retryButton,"frozen playback detected");
 retryButton.click();check(played===2&&!document.querySelector("[data-feedstead=retry]"),"manual retry");
 Object.defineProperty(mainVideo,"paused",{value:true});mainVideo.dispatchEvent(new Event("pause"));
 await tick(4850);check(!document.querySelector("[data-feedstead=retry]")&&played===2,"preserve deliberate pause");
 byId("out").textContent="PASS "+checks.length+" "+checks.join(", ");
}
const {spawn} = require("node:child_process");
const http = require("node:http");
async function run(browser){
 let done;
 const result=new Promise(resolve=>done=resolve);
 const page=fs.readFileSync(fixture,"utf8").replace(/<script src="file:[^"]+\/(\w+\.js)"><\/script>/g,(_,name)=>"<script>"+fs.readFileSync(path.join(ext,name),"utf8")+"</script>") +
 '<script>const t=setInterval(()=>{const report=document.querySelector("#out").textContent;if(report){clearInterval(t);fetch("/result",{method:"POST",body:report})}},100)</script>';
 const server=http.createServer((req,res)=>{
   if(req.url==="/result"&&req.method==="POST"){let data="";req.on("data",b=>data+=b);req.on("end",()=>{res.end();done(data)});}
   else if(req.url==="/"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(page);}
   else{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const profile=path.join(temp,browser.split("/")[0]);
 const child=spawn(path.join(process.env.ProgramFiles,browser),["--headless","--no-first-run","--disable-extensions","--no-default-browser-check","--disable-background-networking","--user-data-dir="+profile,"http://127.0.0.1:"+server.address().port+"/"],{windowsHide:true,stdio:"ignore"});
 child.once("error",e=>done(e.message));
 const timer=setTimeout(()=>done("TIMEOUT"),26000);
 const msg=await result;
 clearTimeout(timer);server.close();server.closeAllConnections();
 console.log(browser,msg);
 if(!msg.startsWith("PASS"))process.exitCode=1;
 if(child.exitCode===null&&child.pid){const stopped=new Promise(r=>child.once("exit",r));child.kill();await stopped;}
}
(async()=>{
 try {
 for(const browser of ["Google/Chrome/Application/chrome.exe","BraveSoftware/Brave-Browser/Application/brave.exe"])await run(browser);
 } finally {
 await new Promise(r=>setTimeout(r,700));
 if(path.dirname(temp)===os.tmpdir()&&path.basename(temp).startsWith("feedstead-test-"))fs.rmSync(temp,{recursive:true,force:true,maxRetries:4});
 }
})();
