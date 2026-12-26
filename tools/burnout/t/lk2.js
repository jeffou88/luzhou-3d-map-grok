module.exports=async({ev,shot,at,walk,log,sl})=>{
await ev(`const s=document.createElement('style');s.textContent='#login,#gemtip,#guide,#pause,#modal{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.jr.day=dayKey();S.level=20;S.coins=5e6;S.clock=700;setPaused(false);S.decor.push('tv','window','menuboard')`);await sl(800);
await ev(`openPanel('furniture');document.querySelector('.look').closest('.card').scrollIntoView()`);await sl(500);await shot('0');
log(await ev(`const c=S.coins,b=balanceSheet(),d=b.totalLE-b.totalA;for(const l of LOOKS)lookUse(l.id);const e=balanceSheet();return [c-S.coins,Math.abs(e.totalLE-e.totalA-d)<.01,S.shops.soy.looks,S.shops.soy.look].join()`));await ev(`closePanel();confetti=()=>{};goShop('soy')`);await sl(900);
for(const id of ['mach','ice','sakura','sea','yoru','gold']){await ev(`S.shops.soy.look='${id}';lookSync();document.querySelectorAll('.toast').forEach(t=>t.remove());for(let i=0;i<20;i++)updateWorld(.1)`);await sl(500);await shot('a'+id);}
await ev(`S.shops.soy.look='';S.shops.soy.looks=[];lookSync();openPanel('furniture');lookTry('yoru')`);await sl(500);log(await ev(`return [SHOP_DEFS.soy.board,panel,S.shops.soy.look].join()`));await sl(6200);log(await ev(`return [SHOP_DEFS.soy.board,panel,LOOK_TRY.soy].join()`));
};
