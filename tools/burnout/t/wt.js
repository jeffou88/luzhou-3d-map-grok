// 水面合併前後比對：固定時間、固定畫面，輸出每個地點的繪製次數和水面片數，截圖給 diff 用
module.exports=async({ev,shot,at,walk,log,sl})=>{await walk();
for(const [n,...a] of [['金閣',179,40,190,30],['大湖',246,110,258,90],['大阪城河',299.8,-125,322,-109],['奈良池',79,34,95,34],['海邊',100,80,120,110]]){await at(...a);
log(n,await ev(`let c=0;POV.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.uniforms&&o.material.uniforms===POV.waterU)c++});let w=0;const r=POV.renderer,q=r.renderBufferDirect;r.renderBufferDirect=function(a,b,g,m){if(m.uniforms===POV.waterU)w++;return q.apply(this,arguments)};await new Promise(s=>requestAnimationFrame(()=>requestAnimationFrame(s)));r.renderBufferDirect=q;return 'total '+r.info.render.calls+' 水片 '+c+' 本格水 '+w/2`));await shot(n);}};
