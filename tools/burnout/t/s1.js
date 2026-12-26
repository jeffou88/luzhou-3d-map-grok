module.exports=async({ev,shot,at,walk,perf,log})=>{await walk();log(await ev(`return JSON.stringify([POV.active,GFX.cur.id,POV.a&&POV.a.kind])`));
const V=[['gate',-34,-79.5,-32.6,-100],['west',-35.4,-86.8,-35.4,-120],['west2',-35.4,-95,-36,-104],['east',-28.6,-88,-28.6,-115],['porch',-33.6,-100.6,-42,-95],['north',-35,-118,-34,-90]];
for(const [n,...a] of V){await at(...a);await shot(n);log(n,JSON.stringify(await perf()));}
await at(-35.4,-93,-35.8,-104,20);await shot('night');};
