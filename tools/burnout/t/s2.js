module.exports=async({ev,shot,at,walk,perf,log})=>{await walk();
const V=[['gate',-34,-79,-32.6,-100],['west',-35.8,-87.5,-35.8,-120],['west2',-35.8,-95,-36.2,-104],['east',-28.2,-88,-28.4,-115],['porch',-34.6,-101,-42,-95],['north',-35.6,-118,-34.4,-90],['hall',-39.4,-98.4,-43,-98],['fall',-33.5,-117,-32,-128],['yu',-28.6,-104.5,-23,-109],['roten',-41.5,-79,-42.6,-84]];
for(const [n,...a] of V){await at(...a);await shot(n);}
await at(-35.8,-93,-35.8,-104,20);await shot('night');};
