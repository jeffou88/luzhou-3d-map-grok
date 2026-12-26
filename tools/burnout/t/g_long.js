module.exports=async({ev,log,send,sl})=>{const reset=async()=>{await send('Page.navigate',{url:'about:blank'});await sl(400);await send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:5181',storageTypes:'local_storage'});await send('Page.navigate',{url:'http://127.0.0.1:5181/'});for(let i=0;i<60;i++){await sl(250);if(await ev(`return typeof S!=='undefined'&&!!S&&!document.getElementById('loading')`).catch(()=>0))break;}};await reset();for(const bot of ['smart']){
const r=await ev(`
if(!window.__0)window.__0=JSON.stringify(S);
[...document.querySelectorAll('button')].find(b=>b.textContent==='先玩再說')?.click();
requestAnimationFrame=()=>0;window.__tt=[]; toast=m=>{/周轉|午夜|💢/.test(m)&&__tt.push(S.day+' '+m)};confetti=()=>{};showModal=()=>{};saveGame=()=>{};Object.keys(SFX).forEach(k=>SFX[k]=()=>{});
const D0=Date.now;let v=D0();Date.now=()=>v;
S.jr.shop=1;S.jr.t=99;try{JR.step=-1}catch(e){}
const out=[];let day=S.day,lv=S.level,LV=[];let t=0,ang=0,srv=0,mn=1e9,tot=0;
if('${bot}'==='broke'){S.coins=0;Object.values(S.stations).forEach(s=>s.stock=0);}const smart=${bot==='smart'};const keepc=()=>300+S.level*40;
const act=()=>{const nx=SHOP_LEVELS[S.shopLv];if(nx&&S.level>=nx.needLv&&S.coins>nx.price+keepc()){expandShop();LV.push('店'+S.shopLv+'@day'+S.day);}if(!S.shops.noodle&&S.level>=SHOP_DEFS.noodle.buy.lv&&S.coins>SHOP_DEFS.noodle.buy.price+keepc()){buyShop('noodle');setFocus('soy');LV.push('麵店@day'+S.day);}if(S.staff.cook<staffCap('cook')&&S.day>4)hire('cook');if(S.day>2&&S.staff.waiter<staffCap('waiter')){hire('waiter');}(S.missions||[]).forEach((m,i)=>{try{claimMission(m.id)}catch(e){}});
 const o=[];Object.keys(S.stations).forEach(id=>S.prodLv[id]<10&&o.push([upgradeCost(id)*1.2,()=>upgradeProduct(id)]));
 if(S.tables<shopDef().tables)o.push([TABLE_PRICES[S.tables]*.6,()=>buyTable(),TABLE_PRICES[S.tables]]);
 DECOR.filter(d=>!(S.decor||{})[d.id]&&!(S.decor.includes&&S.decor.includes(d.id))).forEach(d=>o.push([d.price,()=>buyDecor(d.id)]));
 o.sort((a,b)=>a[0]-b[0]);if(o[0]&&S.coins>(o[0][2]||o[0][0])+keepc())o[0][1]();};
const dt=.1;while(t<1440*${bot==='smart'?20:3}){t+=dt;v+=dt*1000;updateWorld(dt);mn=Math.min(mn,S.coins);if(smart&&Math.abs(t%4)<dt)act();
 if(S.level!==lv){lv=S.level;lv%5===0&&LV.push('Lv'+lv+'@day'+S.day);}
 if(S.day!==day){day=S.day;out.push({shop:S.shopLv,ni:Math.round(netIncome(S.fin.days[0]||emptyPL())),day:day-1,lv:S.level,coins:Math.round(S.coins),gems:S.gems,served:S.stats.served-srv,angry:S.stats.angry-ang,min:mn,tables:S.tables});srv=S.stats.served;ang=S.stats.angry;mn=1e9;}}
Date.now=D0;return JSON.stringify({out,LV:LV.join(' '),bal:(b=>[b.totalLE,b.total||b.totalA||0].map(Math.round))(balanceSheet())})`);log(bot,r.replace(/\},\{/g,'},\n{'));await reset();}};
