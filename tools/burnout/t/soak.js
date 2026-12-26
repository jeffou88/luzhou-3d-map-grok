module.exports=async({ev,log,sl,walk,send})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.level=30;S.fund=FUND.map(f=>f.id);S.clock=600;setPaused(false);fundSync()`);
await walk();await sl(1500);
const P=JSON.parse(await ev(`return JSON.stringify(TOWN_SPOTS.map(p=>[p.n||p.name||p.label||'',p.x,p.y]).filter(p=>p[1]!=null).filter((p,i)=>i%5===0))`));log(P.length,JSON.stringify(P[0]));
for(let lap=0;lap<2;lap++){for(const p of P){if(p[1]==null)continue;const r=await ev(`POV.a.x=${p[1]};POV.a.y=${p[2]};const T=[];let l=performance.now();for(let k=0;k<40;k++){await new Promise(requestAnimationFrame);const n=performance.now();T.push(n-l);l=n;}const s=T.slice(10).sort((a,b)=>a-b);const i=POV.renderer.info;return ['${p[0]}',s[15].toFixed(0)+'ms','max'+s[29].toFixed(0),i.render.calls,(i.render.triangles/1e3|0)+'k',i.memory.geometries,i.memory.textures].join(' ')`);log(lap,r);}
await send('HeapProfiler.collectGarbage');log('heap',await ev('return Math.round(performance.memory.usedJSHeapSize/1e6)'));}
};
