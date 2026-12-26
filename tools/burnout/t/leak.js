module.exports=async({ev,log,sl,walk,send})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.level=30;S.fund=FUND.map(f=>f.id);setPaused(false);fundSync()`);
const M=async n=>{await send('HeapProfiler.collectGarbage');log(n,await ev(`const m=POV.ren?POV.ren.info.memory:{};return [Math.round(performance.memory.usedJSHeapSize/1e6)+'MB',m.geometries,m.textures,document.querySelectorAll('*').length].join(' ')`));};
await M('2d');
for(let i=0;i<5;i++){await walk();await sl(1200);await ev(`S.clock=${[600,1100,1290,400,800][i]}`);await sl(2200);await M('3d-'+i);await ev('exitPOV()');await sl(500);await ev(`for(let k=0;k<1500;k++)updateWorld(.1)`);await M('out-'+i);}};
