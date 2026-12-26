// 某個地點每一次繪製是誰畫的：依材質種類、合併與否、所屬群組統計（找還能合併的）
module.exports=async({ev,at,walk,log})=>{await walk();
for(const [n,...a] of [['奈良町',79,34,95,34],['金閣',179,40,190,30]]){await at(...a);
log(n,await ev(`const r=POV.renderer,scene=POV.scene,M=new Map();let tot=0;const orig=r.renderBufferDirect;r.renderBufferDirect=function(c,f,g,m,o,gr){tot++;let p=o,ch=[];while(p&&p.parent&&ch.length<5){ch.push(p.name||p.userData.k||p.type+(p.parent===scene?'@'+scene.children.indexOf(p):''));p=p.parent;}
const k=[o.isInstancedMesh?'I'+(o.count<4?'<4':''):o.isSprite?'S':o.isPoints?'P':'M',m.type.replace('Mesh','').replace('Material',''),m.transparent?'透':'',m.map?'圖':'',ch.slice(-3).join('<')].join(' ');const e=M.get(k)||{n:0,tri:0};e.n++;e.tri+=(g.index?g.index.count:g.attributes.position?g.attributes.position.count:0)/3*(o.count||1);M.set(k,e);return orig.apply(this,arguments);};
await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));r.renderBufferDirect=orig;return tot+'\\n'+[...M].sort((a,b)=>b[1].n-a[1].n).slice(0,16).map(([k,e])=>e.n+' tri'+Math.round(e.tri)+' '+k).join('\\n')`));}};
