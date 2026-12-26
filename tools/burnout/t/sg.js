// 攤位招牌近看（拼圖後字有沒有錯位、漏畫）＋繪製次數
module.exports=async({ev,shot,at,walk,perf,log,sl})=>{await walk();await ev(`document.querySelectorAll('#guide,#guide-ring,.stamp-pop,.pov-top').forEach(e=>e.style.opacity=0)`);
for(const [n,...a] of [['縁日1',79,34,95,34],['縁日2',88,34,92,31],['縁日3',92,33.5,88,36.5],['縁日夜',86,34,100,33,20],['福安宮',26,14,33,8],['車站',215,104,205,96],['祭典',60,-22,75,-22]]){await at(...a);await ev(`document.querySelectorAll('.stamp-pop,#confetti').forEach(e=>e.remove())`);const p=await perf();log(n,p.med,p.calls);await shot(n);}
log(await ev(`let n=0,px=0;const s=new Set();POV.scene.traverse(o=>{const i=o.material&&o.material.map&&o.material.map.image;if(i&&!s.has(i)){s.add(i);n++;px+=i.width*i.height}});return '貼圖 '+n+' 共 '+(px*4/1e6).toFixed(0)+' MB'`));};
