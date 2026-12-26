// 精緻畫質跑一輪（招牌解析度不同、有影子）：看有沒有錯、招牌對不對
module.exports=async({ev,shot,at,walk,perf,log})=>{await walk('high');await ev(`document.querySelectorAll('#guide,#guide-ring,.pov-top').forEach(e=>e.style.opacity=0)`);
for(const [n,...a] of [['縁日',88,34,92,31],['福安宮',26,14,33,8],['金閣',179,40,190,30],['夜',86,34,100,33,20]]){await at(...a);const p=await perf();log(n,p.med,p.calls);await shot(n);}};
