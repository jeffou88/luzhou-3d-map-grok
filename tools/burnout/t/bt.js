module.exports=async({ev,log,sl,walk})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;setPaused(false)`);
await walk();await sl(1500);
log(await ev(`window.__h={};const R=[],St={};window.requestAnimationFrame=()=>0;tileFinish();
for(const t of TILES.M.values()){ if(t.g)tileFree(t); tileStart(t);const J=TILES.job;
 while(TILES.job){const i=J.i,s=J.s,inB=i<t.L.length,a=performance.now();tileStep(0);const d=performance.now()-a;if(inB)R.push([d,t.L[i].kind+(t.L[i].hd?'/'+t.L[i].hd:''),(t.L[i].x0|0)+','+(t.L[i].y0|0)]);else R.push([d,'STEP'+s,(t.x0|0)+','+(t.y0|0)+' n'+t.L.length]);}
 {let n=0,h=0;t.g.traverse(o=>{if(o.geometry&&o.geometry.attributes.position){const a=o.geometry.attributes.position.array;n+=a.length;for(let q=0;q<a.length;q+=7)h=(h*31+Math.round(a[q]*1e4))|0;}});__h[t.x0+','+t.y0]=n+':'+h;} tileFree(t); if(R.length%200===0)await new Promise(r=>setTimeout(r));}
const k={};R.forEach(([d,n])=>{const o=k[n]||(k[n]=[0,0,0]);o[0]++;o[1]+=d;o[2]=Math.max(o[2],d);});
R.sort((a,b)=>b[0]-a[0]);return 'HASH'+JSON.stringify(__h)+'\\nover50:'+R.filter(r=>r[0]>50).length+' over25:'+R.filter(r=>r[0]>25).length+' n'+R.length+'\\n'+R.slice(0,40).map(r=>r[0].toFixed(0)+' '+r[1]+' '+r[2]).join('\\n')+'\\n'+Object.entries(k).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14).map(([n,o])=>n+' x'+o[0]+' avg'+(o[1]/o[0]).toFixed(1)+' max'+o[2].toFixed(0)).join('\\n')`));};
