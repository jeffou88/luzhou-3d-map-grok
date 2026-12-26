module.exports=async({ev,shot,log,sl,send})=>{
await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;setPaused(false);S.level=45;S.coins=3e7;S.clock=600;if(!S.shops.noodle)buyShop('noodle');S.fund=FUND.map(f=>f.id);fundSync();while(SHOP_LEVELS[S.shopLv])expandShop();setFocus('noodle');syncShopBtn();goShop('noodle')`);
for(const [n,h] of [['a',600],['b',1100],['c',1290]]){await ev(`S.clock=${h};for(let i=0;i<300;i++)updateWorld(.1)`);await sl(700);await shot(n);}
for(const p of ['menu','staff','missions']){await ev(`document.querySelector('#nav [data-panel=${p}]').click();finTab='missions'`);await sl(400);await shot('p'+p);await ev('closePanel()');}};
