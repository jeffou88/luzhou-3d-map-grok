module.exports=async({ev,shot,log,sl})=>{
log(await ev(`JR.step=-1;S.jr.shop=1;S.jr.st=-1;setPaused(false);const r=[];
S.jr.g=0;S.jr.gx=[];S.stats.served=0;S.jr.best=0;S.jr.stp=[];S.level=1;S.reg={};S.fund=[];S.stats.hi=0;const seen=[];const gem=S.gems;const c0=S.coins;
for(let i=0;i<60;i++){const g=goalNow();if(!g)break;seen.push((g.long?'*':'')+g.t);const v=g.v;g.v=()=>g.n;goalClaim();g.v=v;}
r.push(seen.length+'/'+GOALS.length+' uniq '+new Set(seen).size,'g='+S.jr.g,'gx='+S.jr.gx.length,'gem '+(S.gems-gem),'coins '+(S.coins-c0),seen.slice(-14).join(','));
S.jr.g=18;S.jr.gx=[];S.stats.served=1200;r.push('stuck-old:'+goalNow().t);goalClaim();r.push('then:'+goalNow().t+' g'+S.jr.g+JSON.stringify(S.jr.gx));
S.jr.g=GOALS.length;S.jr.gx=[];goalUI();r.push('end '+goalNow()+goalDone()+document.getElementById('goal').className);journeyOpen();[...document.querySelectorAll('#modal button')].pop().click();
S.jr.g=24;goalUI();return r.join(' | ')`));await sl(600);await shot('a');await ev('journeyOpen()');await sl(500);await shot('b');};
