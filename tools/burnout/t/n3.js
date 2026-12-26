// 新玩家照著教學的亮框一路點到畢業；每換一步拍一張（有進展就往下，不固定等）
module.exports=async({ev,shot,sl,log,send})=>{
const ready=async()=>{for(let i=0;i<150;i++){if(await ev(`return typeof S!=='undefined'&&!!S&&typeof POV!=='undefined'&&!document.getElementById('loading')`).catch(()=>0))return;await sl(150);}};
await send('Page.navigate',{url:'about:blank'});await sl(200);const o='http://127.0.0.1:'+(process.argv[3]||5181);await send('Storage.clearDataForOrigin',{origin:o,storageTypes:'local_storage'});await send('Page.navigate',{url:o+'/'});await ready();
let last='',t0=Date.now(),n=0;while(Date.now()-t0<60000){
const j=JSON.parse(await ev(`const vis=e=>e.offsetParent!==null,m=document.querySelector('#modal:not(.hidden)'),L=[...document.querySelectorAll('button')].filter(vis);
const lg=L.find(b=>b.textContent==='先玩再說');let did='';
if(lg){lg.click();did='login';}else if(m){const b=[...m.querySelectorAll('button')].filter(vis);did='modal:'+m.innerText.replace(/\\s+/g,' ').slice(0,200);window.__mb=b.find(x=>/開店/.test(x.textContent))||b[b.length-1];}
const g=document.getElementById('guide');return JSON.stringify({did,st:JR.step,g:vis(g)?g.innerText.replace(/\\s+/g,' '):'',c:Math.round(S.coins),gems:S.gems,sv:S.stats.served,goal:vis(document.getElementById('goal')),btn:L.filter(b=>!b.closest('#nav,#cookbar,#modal,#sheet,#guide')).length})`));
const k=j.did+'|'+j.st+'|'+j.g;if(k!==last){last=k;log(((Date.now()-t0)/1000).toFixed(1),JSON.stringify(j));await sl(350);await shot(String(n++).padStart(2,'0'));if(n>24)break;}
if(/畢業/.test(j.did)){await ev('__mb.click()');await sl(2500);await shot('99');break;}
await ev(`if(window.__mb){__mb.click();__mb=null}else if(JR.step>=0){const s=steps()[JR.step],t=s.at&&s.at();if(t&&t.click&&!t.disabled)t.click();else if(t){const d=RT.drops.find(o=>!o.done);if(d&&typeof collectDrop==='function')collectDrop(d);}}`);await sl(500);}
log(await ev(`return 'step '+JR.step+' served '+S.stats.served+' coins '+S.coins`));};
