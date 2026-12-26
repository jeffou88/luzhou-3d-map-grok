module.exports=async({ev,log,walk})=>{log(await ev(`
const st=0.25,X0=MAP.x0,Y0=MAP.y0,N=Math.round((MAP.x1-X0)/st),M=Math.round((MAP.y1-Y0)/st),V=new Uint8Array(N*M),q=[];
const put=(x,y)=>{const i=Math.round((x-X0)/st),j=Math.round((y-Y0)/st);V[j*N+i]=1;q.push(j*N+i);};put(5,14.5);
while(q.length){const k=q.pop(),i=k%N,j=(k-i)/N,x=X0+i*st,y=Y0+j*st;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=N||v>=M||V[v*N+u])continue;if(walkFree(x,y,X0+u*st,Y0+v*st)){V[v*N+u]=1;q.push(v*N+u);}}}
const dist=(x,y,R)=>{let b=99;const r=Math.ceil(R/st),ci=Math.round((x-X0)/st),cj=Math.round((y-Y0)/st);for(let j=Math.max(0,cj-r);j<=Math.min(M-1,cj+r);j++)for(let i=Math.max(0,ci-r);i<=Math.min(N-1,ci+r);i++)if(V[j*N+i])b=Math.min(b,Math.hypot(X0+i*st-x,Y0+j*st-y));return b;};
window.__V=V;let c=0;for(const v of V)c+=v;
const spots=TOWN_SPOTS.map(s=>[s.label||'?',s.x,s.y,s.r,+dist(s.x,s.y,s.r+4).toFixed(1)]).filter(s=>s[4]>s[3]);
const boxOK=b=>{for(let y=b.y0-3;y<=b.y1+3;y+=.5)for(let x=b.x0-3;x<=b.x1+3;x+=.5){const i=Math.round((x-X0)/st),j=Math.round((y-Y0)/st);if(i<0||j<0||i>=N||j>=M||!V[j*N+i])continue;if(Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.y0-y,0,y-b.y1))<3.1)return 1;}return 0;};
const lm={};SCENERY.forEach(b=>{if(b.landmark)lm[b.landmark]=lm[b.landmark]||boxOK(b);});const st2=Object.keys(lm).filter(k=>!lm[k]);
const sta=ALL_STOPS.filter(s=>dist((s.plat.x0+s.plat.x1)/2,(s.plat.y0+s.plat.y1)/2,4)>2).map(s=>s.name);
const sl=strollList().map(o=>[o.name,o.x,o.y,o.x===undefined?0:+dist(o.x,o.y,8).toFixed(1)]).filter(o=>o[3]>.6);
return JSON.stringify({walk:(c/V.length).toFixed(3),n:TOWN_SPOTS.length,spots,stroll:sl,stamps:st2,sta,nl:Object.keys(lm).length,ex:Object.keys(strollList()[0]).join()})`));};
