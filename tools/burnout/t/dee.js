// 小鹿：近看四種姿勢、餵鹿、晚上、背後裁切；印出畫了幾隻與每格時間。舊版也能跑（用來對照）
module.exports=async({ev,shot,at,walk,perf,log,sl})=>{await walk();await ev(`document.querySelectorAll('#guide,#guide-ring,.pov-top').forEach(e=>e.style.opacity=0)`);await sl(800);
log(await ev(`window.__c=DEER.reduce((b,d)=>{const n=DEER.filter(q=>Math.hypot(q.x-d.x,q.y-d.y)<9).length;return n>b.n?{n,d}:b},{n:0});DEER.forEach((d,i)=>{d.state=['idle','walk','eat','look'][i%4];d.t=99;d.ph=i});deerUpdate=()=>{};return '共 '+DEER.length+' 隻，這群 '+__c.n+' @'+__c.d.x.toFixed(1)+','+__c.d.y.toFixed(1)`));
const c=JSON.parse(await ev('return JSON.stringify([__c.d.x,__c.d.y])'));
for(const [n,dx,dy,h] of [['近',2.2,1.2,10],['群',7,4,10],['反',-6,-3,15],['夜',4,2,20]]){await at(c[0]+dx,c[1]+dy,c[0],c[1],h,-.12);const p=await perf();log(n,p.med,p.calls,await ev(`return (POV.deer.ims?POV.deer.ims[0][0].count+' 隻':'-')+' 三角 '+Math.round(POV.renderer.info.render.triangles/1000)+'k'`));await shot(n);}
await ev(`feedDeer(__c.d,POV.a.x,POV.a.y)`);await sl(500);await shot('餵');};
