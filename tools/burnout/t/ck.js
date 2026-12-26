// 備料列：Lv12 八樣設備，後面兩樣賣完；看邊緣按鈕、點了有沒有捲到、菜單淨賺
module.exports=async({ev,shot,sl,log})=>{
await ev(`const s=document.createElement('style');s.textContent='#login,#gemtip,#guide,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.jr.day=dayKey();S.level=12;ensureStations();S.coins=42000;S.clock=560;S.staff.cook=0;RT.cooks.length=0;setPaused(false);Object.keys(S.stations).forEach((id,i)=>{S.stations[id].stock=i>5?0:12;S.prodLv[id]=4});document.getElementById('modal').classList.add('hidden')`);
const st=()=>ev(`return JSON.stringify({L:$('#cook-l').className+$('#cook-l').textContent,R:$('#cook-r').className+$('#cook-r').textContent,x:Math.round($('#cookbar').scrollLeft)})`);
await sl(900);await shot('0');log(await st());await ev(`$('#cook-r').click()`);await sl(1200);await shot('1');log(await st());await ev(`$('#cook-l').click()`);await sl(1000);log(await st());
await ev(`openPanel('menu')`);await sl(500);await shot('2');};
