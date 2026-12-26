const fs=require('fs');module.exports=async({ev,log,sl})=>{
const mk=async(n,code)=>{const r=await ev(`JR.step=-1;S.jr.shop=1;S.jr.st=-1;setPaused(false);${code};for(let i=0;i<4000;i++){S.clock=S.clock;updateWorld(.1)}saveGame();return localStorage.getItem('doujiang-tycoon-v1')`);fs.writeFileSync('sv_'+n+'.json',r);const s=JSON.parse(r);log(n,'lv'+s.level,'day'+s.day,'coins'+(s.coins|0),'gems'+s.gems,Object.keys(s.shops),'g'+s.jr.g,r.length);};
await mk('new','S.level=3;S.stats.served=12;S.jr.g=1');
await mk('mid','S.level=14;S.coins=90000;expandShop();while(S.tables<6)buyTable();S.staff.waiter=4;S.staff.cook=2;S.jr.g=9;S.jr.stp=["湧蓮寺","通天閣"];S.day=9');
await mk('late','S.level=42;S.coins=2e7;buyShop("noodle");while(SHOP_LEVELS[S.shopLv]&&S.level>=SHOP_LEVELS[S.shopLv].needLv)expandShop();DECOR.forEach(d=>{if(!S.decor.includes(d.id))S.decor.push(d.id)});S.jr.g=GOALS.length;S.jr.stp=stampList().map(s=>s.id);S.day=60;S.gems=300;S.stats.served=9000');
await mk('paused','setPaused(true)');};
