const fs=require("node:fs"),path=require("node:path");
const dir=path.resolve(process.argv[2]||'results');
const rows=['Brave','Chrome'].map(n=>JSON.parse(fs.readFileSync(path.join(dir,n+'-0.3.0.json'),'utf8')));
const baseline=['Brave','Chrome'].map(n=>JSON.parse(fs.readFileSync(path.join(dir,'first',n+'-0.2.0.json'),'utf8')));
const chartColors=['#97edab','#84caff'];
function stats(d){
 const r=d.rows, v=r.filter(x=>x.b.level!==undefined);
 const bursts=r.filter(x=>x.gesture==='burst');
 const range=(a,f)=>a.filter(f).length;
 return [
 d.durationSec+' s',r.length,range(r,x=>x.delta===1),range(r,x=>x.delta===0),range(r,x=>Math.abs(x.delta)>1),
 range(bursts,x=>x.delta===1)+' / '+bursts.length,range(v,x=>x.b.ready>=2)+' / '+v.length,
 range(v,x=>x.b.level===.37)+' / '+v.length,range(r,x=>x.b.playing>1),
 d.memory.at(-1).privateMiB+' MiB'];
}
const labels=['Time on feed','Inputs','Exactly one clip','No change','Skipped clips (events)','Bursts moving one clip','Video ready at 3 s','Volume at 37%','Multiple videos playing','Private memory at end'];
const statsRows=rows.map(stats);
const max=Math.max(1400,...rows.flatMap(d=>d.memory.map(m=>Math.ceil(m.privateMiB/200)*200)));
const x=n=>74+n/60*796,y=m=>225-m/max*200;
const h=[];
h.push('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Feedstead • Live test</title><style>');
h.push('body{margin:0;background:#101716;color:#f5faf9;font:16px/1.55 system-ui}main{max-width:920px;margin:auto;padding:36px 5%}b{color:#97edab}h1{font-size:clamp(27px,5vw,50px);letter-spacing:-.045em;line-height:1.15;margin:12px 0}p{color:#b6c7c3;margin:8px 0 18px}section{border-top:1px solid #34403c;padding:16px 0;margin-top:16px}h2{font-weight:600;font-size:21px;margin:0}small,svg text{color:#9db0aa;fill:#9db0aa;font-size:14px}table{width:100%;border-collapse:collapse}th,td{text-align:right;font-variant-numeric:tabular-nums;padding:7px;border-bottom:1px solid #263734}td:first-child,th:first-child{text-align:left}th:nth-child(2){color:#97edab}th:nth-child(3){color:#84caff}button{border:0;padding:0;border-radius:2px;cursor:pointer;height:26px}button:hover,button:focus{outline:2px solid white;outline-offset:1px}.track{display:grid;grid-template-columns:repeat(60,1fr);gap:3px;margin:7px 0 12px}output{color:#d7e9e1;display:block;min-height:3.5em;font-size:14px}@media(max-width:600px){.track{grid-template-columns:repeat(20,1fr)}table{font-size:14px}td,th{padding:5px}}');
h.push('</style><main><b>FEEDSTEAD &nbsp; / &nbsp; 0.3</b><h1>Scrolling on TikTok for PC</h1><p>December 26, 2026 · Signed-out Windows browsers · Live For You feed</p><table><tr><th>Final live run</th><th>Brave</th><th>Chrome</th></tr>');
labels.forEach((l,i)=>h.push('<tr><td>'+l+'</td><td>'+statsRows[0][i]+'</td><td>'+statsRows[1][i]+'</td></tr>'));
h.push('</table><small>Video readiness and volume use only samples with a video element. Ready means at least one current frame was available, even if playback later stalled.</small>');
h.push('<section><h2>One mark per input</h2><p>Hover, tap or focus a mark to see the result. <b>Green</b> moved one clip. <span style="color:#f3bc72">Amber</span> stayed in place. <span style="color:#ff8686">Red</span> skipped or moved backward. Gray means no measurement.</p>');
rows.forEach(d=>{
 h.push('<strong>'+d.name+'</strong><div class="track">');
 d.rows.forEach(r=>{
  const label=d.name+' · '+r.n+' · '+r.gesture+' '+(r.direction===1?'down':'up')+' · '+(r.delta===null?'unknown':r.delta===1?'1 step':r.delta+' steps')+' · '+(r.b.ready===undefined?'no player':r.b.ready>=2?'frame ready':'waiting for video')+' · '+(r.b.level===undefined?'volume unavailable':Math.round(r.b.level*100)+'% volume');
  h.push('<button type="button" aria-label="'+label+'" style="background:'+(r.delta===1?'#97edab':r.delta===0?'#f3bc72':r.delta===null?'#72817e':'#ff8686')+'"></button>');
 });
 h.push('</div>');
});
h.push('<output aria-live="polite">Select a mark to inspect the sample.</output></section><section><h2>Browser private memory · MiB</h2><p>Samples every ten inputs. <b>Brave</b> and <span style="color:#84caff">Chrome</span> each ran in a separate temporary profile.</p><svg viewBox="0 0 920 263" width="100%" role="img" aria-label="Browser private memory by input count">');
for(let i=0;i<=4;i++){
 const m=max*i/4;
 h.push('<path stroke="#354642" d="M74 '+y(m)+' H870"/><text text-anchor="end" x="63" y="'+(y(m)+4)+'">'+m+'</text>');
}
for(let n=0;n<=60;n+=10)h.push('<text text-anchor="middle" x="'+x(n)+'" y="251">'+n+'</text>');
rows.forEach((d,i)=>{
 h.push('<polyline fill="none" stroke="'+chartColors[i]+'" stroke-width="3" points="'+d.memory.map(m=>x(m.n)+','+y(m.privateMiB)).join(' ')+'"/>');
 d.memory.forEach(m=>h.push('<circle fill="'+chartColors[i]+'" cx="'+x(m.n)+'" cy="'+y(m.privateMiB)+'" r="5"><title>'+d.name+' · '+m.n+' inputs · '+m.privateMiB+' MiB</title></circle>'));
});
h.push('</svg><small>Private bytes across each test browser’s processes include the page, video, browser and extension. These measurements cover the entire test profile.</small></section>');
h.push('<section><h2>What changed since v0.2?</h2>');
baseline.forEach((p,i)=>{
 const a=p.rows.filter(r=>r.gesture==="burst"), b=rows[i].rows.filter(r=>r.gesture==="burst");
 h.push('<p>'+p.name+' skipped more than one clip on '+a.filter(r=>r.delta>1).length+' of '+a.length+' rapid bursts with v0.2 and '+b.filter(r=>r.delta>1).length+' of '+b.length+' with v0.3.</p>');
});
h.push('<small>Each burst used three wheel events about 110 ms apart. The new runs went back and forth across the first 11 positions. The older runs ended early at a prompt and covered a different range. Clips, loading times and browser memory vary between runs. The comparison shows how the controls behaved under varying conditions.</small></section></main><script>for(const b of document.querySelectorAll("button"))for(const ev of ["focus","pointerenter","click"])b.addEventListener(ev,()=>document.querySelector("output").textContent=b.getAttribute("aria-label"))</script></html>');
fs.writeFileSync('Performance.html',h.join('\n'));
