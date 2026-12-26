module.exports=async({ev,shot,at,walk,perf,log,sl})=>{
for(const [n,x,y] of [['map1',-32,-88],['map2',-32,-112]]){await ev(`if(POV.active)exitPOV();S.clock=600;const p=iso(${x},${y});CAM.panX=-(p.x-CAM.cx)*CAM.scale;CAM.panY=-(p.y-CAM.cy)*CAM.scale;await new Promise(r=>setTimeout(r,1200));`);await shot(n);}
await ev(`CAM.panX=CAM.panY=0`);await walk();await ev(`droneStart&&0`).catch(()=>0);
await at(-32,-79,-32,-100);await ev(`WALK.keys={};window.__pf=povFrame;povFrame=function(dt,T){__pf(dt,T);POV.cam.position.set(-32,17,-74);POV.cam.lookAt(-32,2,-100);POV.renderer.render(POV.scene,POV.cam);};await new Promise(r=>setTimeout(r,900));`);await shot('air');await ev(`povFrame=__pf`);};
