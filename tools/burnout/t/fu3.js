module.exports=async({ev,shot,at,walk,log,sl,send})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.fund=FUND.map(f=>f.id);S.level=30;S.clock=600;fundSync()`);
await ev(`const p=iso(21,14);CAM.zoom=1.1;CAM.scale=CAM.fit*1.1;CAM.panX=-p.x*CAM.scale;CAM.panY=-p.y*CAM.scale;applyCam()`);await sl(600);await shot('02d');
await walk();await sl(1500);
const V=[['1pond',3.6,20.6,3.6,16.5,10],['2azuma',11,21.6,11,16.7,10],['3clock',20,20,17.5,16.4,15.2,.2],['4cup',27.6,21.4,27.6,16.5,11,.1],['5stage',-6.2,21.6,-6.2,16.5,20,.05],['6tower',16.8,22.6,22.2,19,17,.35]];
for(const v of V){await at(...v.slice(1,6),v[6]||0);await sl(800);await shot(v[0]);}
await at(3.6,18.9,3.6,16,10);await sl(500);log(await ev(`const b=document.getElementById('walk-act');const o=[b.textContent,walkFree(3.6,16.5,3.6,16.5)];const F=[];let p=performance.now();for(let i=0;i<60;i++)await new Promise(r=>requestAnimationFrame(()=>{F.push(performance.now()-p);p=performance.now();r()}));F.sort((a,b)=>a-b);return JSON.stringify([o,F[30],POV.renderer.info.render.calls])`));};
