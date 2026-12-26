const fs=require('node:fs'),path=require('node:path');
const folder=path.resolve(process.argv[2]||'results');
const count=(rows,fn)=>rows.filter(fn).length;
const table=[];
for(const file of fs.readdirSync(folder).filter(f=>/^(Brave|Chrome)-[\d.]+\.json$/.test(f))){
 const data=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'));
 const {name,version,rows,memory}=data;
 const intervals=rows.filter(r=>r.a.i!==null && r.a.i===r.b.i && r.a.t!==undefined && r.b.t!==undefined);
 const moving=count(intervals,r=>r.a.t!==r.b.t);
 const ready=rows.filter(r=>r.b.ready!==undefined);
 const direction=rows.filter(r=>r.delta===1);
 const total=f=>intervals.reduce((value,r)=>value+Math.max(0,(r.b[f]||0)-(r.a[f]||0)),0);
 const frames=total('frames');
 const stats={browser:name,version,seconds:data.durationSec??rows.at(-1)?.elapsed,
   attempts:rows.length,one:direction.length,multi:count(rows,r=>Math.abs(r.delta)>1),noMove:count(rows,r=>r.delta===0),
   readyAt3s:count(ready,r=>r.b.ready>=2)+'/'+ready.length,
   timeMoved:moving+'/'+intervals.length,overlap:count(rows,r=>r.b.playing>1),
   matchedVolume:version==='0.3.0'?count(ready,r=>r.b.level===.37)+'/'+ready.length:'-',
   frameDrop:frames?(100*total('dropped')/frames).toFixed(1)+'%':'-',
   memMiB:memory.map(m=>m.privateMiB).join(' '),heapMiB:memory.map(m=>m.heapMiB).join(' ')};
 console.log(name,version,data.stop||data.error||'', 'prompts',data.prompts??0);
 for (const gesture of ['wheel','burst','key']){
  const sub=rows.filter(r=>r.gesture===gesture);
  console.log(' ',gesture,sub.map(r=>r.delta??'?').join(','));
 }
 table.push(stats);
}
console.table(table);
