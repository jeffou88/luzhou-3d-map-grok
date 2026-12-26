module.exports=async({ev,at,walk,perf,shot,log})=>{await walk();log('spot med p95 calls');
for(const [n,...a] of [['店門口',5,14,5,0],['奈良町',79,34,95,34],['淺草',346.5,40,346,20],['大阪城',299.8,-125,322,-109],['金閣',179,40,190,30],['道頓堀',430,20,440,20],['溫泉街',-35.8,-90,-35.8,-120],['海邊',100,80,120,80]]){await at(...a);const p=await perf();log(n,p.med,p.p95,p.calls);await shot('p'+log.length+n);}};
