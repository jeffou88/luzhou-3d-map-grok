module.exports=async({ev,shot,at,walk,perf,log,sl})=>{await walk();
log(await ev(`return JSON.stringify({p:SCENERY.filter(b=>b.kara).map(b=>[b.kind,b.hd,b.blk]),free:walkFree(-37.2,-99.85,-37.2,-99.85)})`));
await at(-34,-77.5,-32.6,-100);await shot('gate');for(const [n,...a] of [['west',-35.8,-87.5,-35.8,-120],['east',-28.2,-88,-28.4,-115]]){await at(...a);log(n,JSON.stringify(await perf()));}
await ev(`POV.a.x=-35.8;POV.a.y=-86;rideStart('gzriki');await new Promise(r=>setTimeout(r,7000));`);await shot('ride');await ev(`WALK.ride=null`);
await ev(`exitPOV();S.clock=600;CAM.scale=0.7;const p=iso(-32,-98);CAM.x=p.x;CAM.y=p.y;await new Promise(r=>setTimeout(r,900));`);await shot('map');await ev(`return JSON.stringify(CAM)`).then(log);};
