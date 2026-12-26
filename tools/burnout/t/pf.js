module.exports=async({ev,log,sl,walk,send})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.level=30;S.clock=600;setPaused(false)`);
await walk();await sl(1500);
const go=(q)=>ev(`const p=TOWN_SPOTS.find(p=>(p.label||'').includes('${q}'));POV.a.x=p.x;POV.a.y=p.y;await new Promise(r=>setTimeout(r,1500));return p.x+','+p.y`);
log(await go('日本橋'));await go('摸招福貓');await go('抽籤');await go('摸招福貓');
await send('Profiler.enable');await send('Profiler.setSamplingInterval',{interval:500});await send('Profiler.start');await go('日本橋');
const r=await send('Profiler.stop');const p=(r.result||r).profile;const N={};p.nodes.forEach(n=>N[n.id]=n);const par={};p.nodes.forEach(n=>(n.children||[]).forEach(c=>par[c]=n.id));
const self={};p.samples.forEach((s,i)=>self[s]=(self[s]||0)+p.timeDeltas[i]/1e3);const tot={};for(const id in self){const seen=new Set();for(let k=+id;k;k=par[k]){const c=N[k].callFrame,f=c.functionName+' '+c.url.split('/').pop()+':'+c.lineNumber;if(!seen.has(f)){seen.add(f);tot[f]=(tot[f]||0)+self[id];}}}
Object.entries(tot).sort((a,b)=>b[1]-a[1]).slice(0,32).forEach(([k,v])=>log(v.toFixed(0)+'ms',k));};
