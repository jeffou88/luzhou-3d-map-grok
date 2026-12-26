module.exports=async({ev,shot,sl,log,send})=>{
await send('Page.navigate',{url:'about:blank'});await sl(300);await send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:5181',storageTypes:'local_storage'});await send('Page.navigate',{url:'http://127.0.0.1:5181/'});
for(let i=0;i<150;i++){if(await ev(`return typeof S!=='undefined'&&!!S&&typeof POV!=='undefined'&&!document.getElementById('loading')`).catch(()=>0))break;await sl(200);}await shot('00');await sl(2500);await shot('01');
await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='先玩再說')?.click()`);await sl(1200);await shot('02');
for(let i=3;i<12;i++){const t=await ev(`const vis=e=>e.offsetParent!==null;const m=document.querySelector('#modal:not(.hidden)');const b=m?[...m.querySelectorAll('button')].filter(vis):[];const g=document.querySelector('#guide');return JSON.stringify({m:m&&m.innerText.slice(0,160),b:b.map(x=>x.textContent),g:g&&g.innerText,st:JR.step,shop:S.jr.shop,pov:POV.active})`);log(i,t);
const j=JSON.parse(t);if(j.b.length)await ev(`const m=document.querySelector('#modal:not(.hidden)');const b=[...m.querySelectorAll('button')].filter(e=>e.offsetParent!==null);(b.find(x=>/開店|豆漿店|知道|好|開始/.test(x.textContent))||b[b.length-1]).click()`);await sl(1500);await shot(String(i).padStart(2,'0'));}
};
