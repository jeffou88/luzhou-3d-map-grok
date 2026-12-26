module.exports=async({ev,shot,at,walk,log,sl})=>{await walk();
const L=JSON.parse(await ev(`return JSON.stringify(strollList().map((o,i)=>{const v=strollView(o);return v?[i,o.name,+v.x.toFixed(1),+v.y.toFixed(1),+v.ob.toFixed(1),!!ST_VIEW[o.name]]:[i,o.name]}))`));
log(L.filter(l=>l.length<3).map(l=>l[1]).join());
const A=L.filter(l=>l[4]>=(+process.env.OB||1.1)&&!l[5]).sort((a,b)=>b[4]-a[4]);log(A.length+' '+A.map(l=>l.slice(0,5).join(' ')).join(' | '));
if(process.env.LIST)return;
for(const l of A){await at(l[2],l[3],0,0);await ev(`const o=strollList()[${l[0]}];STROLL.n=0;const q=strollAim(o,${l[2]},${l[3]});POV.yaw=q[0];POV.pitch=q[1];POV.lookY=POV.lookP=0;document.querySelectorAll('.toast,#stamp-pop').forEach(e=>e.style.display='none')`);await sl(250);await shot(String(l[0]).padStart(3,'0'));}};
