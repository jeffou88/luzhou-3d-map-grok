// 兩家店：另一家賣完時切換鈕的數字（補滿後要消失、切過去後換邊），裝潢頁排序
module.exports=async({ev,shot,sl,log})=>{
await ev(`const s=document.createElement('style');s.textContent='#login,#gemtip,#guide,#pause{display:none!important}';document.head.append(s);JR.step=-1;S.jr.shop=1;S.jr.st=-1;S.jr.day=dayKey();S.level=32;S.coins=3.2e6;S.clock=700;S.shopLv=2;applyShopSize();ensureStations();rebuildLayout();S.decor=['mat','plant','tv'];rebuildLayout();buyShop('noodle');syncShopBtn();setFocus('soy');goShop('soy');syncShopBtn();window.__f=(id,n)=>withShop(id,()=>Object.keys(S.stations).forEach(k=>{S.stations[k].stock=n}));__f('soy',14);__f('noodle',0);withShop('noodle',()=>{S.staff.cook=0;RT.cooks.length=0});setPaused(false);document.getElementById('modal').classList.add('hidden')`);
const st=()=>ev(`return S.focus+' n='+$('#btn-shop').dataset.n+' '+$('#btn-shop').className+' '+$('#btn-shop').textContent`);
log('剛賣完',await st());await sl(5200);log('5 秒後',await st());await ev(`document.querySelectorAll('.toast').forEach(t=>t.remove())`);await shot('0');
await ev(`$('#btn-shop').click()`);await sl(1500);log('切過去',await st());await ev(`$('#btn-shop').click();__f('noodle',14)`);await sl(1500);log('補滿後',await st());
await ev(`furTab='decor';openPanel('furniture')`);await sl(400);await shot('1');};
