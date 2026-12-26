// 比例檢查：量 3D 裡人物、車、電車、桌椅、建築的外框（公尺），除以大人身高；再拍有人站在旁邊的對照圖
module.exports=async({ev,shot,at,walk,sl,log})=>{await walk();await ev(`document.querySelectorAll('#guide,#guide-ring,.pov-top').forEach(e=>e.style.opacity=0)`);await sl(500);
log(await ev(`const out=[];const bx=o=>{o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o);return b.getSize(new THREE.Vector3())};let H=1;const say=(n,s)=>out.push(n+' 長'+s.x.toFixed(2)+' 高'+s.y.toFixed(2)+' 寬'+s.z.toFixed(2)+'　＝人高的 長'+(s.x/H).toFixed(2)+' 高'+(s.y/H).toFixed(2));
const V=crowdLooks().find(l=>!l.vox.hat&&!l.vox.kid&&!l.vox.head).vox;const pp=bx(buildVox3(V).g);H=pp.y;out.push('EYE '+EYE);say('大人',pp);
['van','kei','kei2','truck','bus'].forEach(k=>say(k,bx(buildCar3(k))));say('電車一節',bx(buildTram3(0,0,false)));
const near=(x,y,r,min)=>{const L=[];POV.scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.visible)return});return L};
[['櫃檯後牆 WALL',typeof WALL_H!=='undefined'?WALL_H/PX_PER_M:0]].forEach(([n,h])=>out.push(n+' 高'+h.toFixed(2)+'＝人高的'+(h/H).toFixed(2)));
return out.join('\\n')`));
for(const [n,x,y,tx,ty] of [['店門',3,13,3,8],['車道',-6,9.2,4,11.5],['車站',10,18,5,15.5],['奈良',79,34,88,31],['站牌側',2,15.2,9,16]]){await at(x,y,tx,ty,10);await shot(n);}};
