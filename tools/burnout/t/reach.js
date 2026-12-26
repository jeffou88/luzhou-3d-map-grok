module.exports=async({ev,log,walk})=>{await walk();log(await ev(`
const st=0.2,X0=-45,X1=-15,Y0=-131,Y1=-76,N=Math.round((X1-X0)/st),M=Math.round((Y1-Y0)/st),V=new Uint8Array(N*M),q=[[Math.round((-32-X0)/st),Math.round((-78-Y0)/st)]];V[q[0][1]*N+q[0][0]]=1;
while(q.length){const [i,j]=q.pop(),x=X0+i*st,y=Y0+j*st;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=N||v>=M||V[v*N+u])continue;if(walkFree(x,y,X0+u*st,Y0+v*st)){V[v*N+u]=1;q.push([u,v]);}}}
const near=(x,y,r)=>{for(let j=0;j<M;j++)for(let i=0;i<N;i++)if(V[j*N+i]&&Math.hypot(X0+i*st-x,Y0+j*st-y)<r)return 1;return 0;};
const bad=TOWN_SPOTS.filter(s=>s.x<-15&&s.x>-46&&s.y<-76).filter(s=>!near(s.x,s.y,s.r)).map(s=>s.label);
const wid=y=>{const j=Math.round((y-Y0)/st);let o=[0,0];for(let i=0;i<N;i++){const x=X0+i*st;if(V[j*N+i]){if(x<-34&&x>-38.6)o[0]+=st;if(x>-30&&x<-26)o[1]+=st;}}return o.map(v=>+v.toFixed(1));};
const crowd=touristSpots().filter(o=>o.x<-20&&o.y<-80&&!o.soak).filter(o=>!walkFree(o.x,o.y,o.x,o.y)||(o.to&&!walkFree(...o.to,...o.to))).map(o=>[o.x,o.y,o.to]);
let ride=[];for(let s=0;s<GZ_RIDE_LEN;s+=.3){const p=gzRidePath(s);if(!walkFree(p[0],p[1],p[0],p[1]))ride.push(p.map(v=>+v.toFixed(1)));}
return JSON.stringify({bad,w:[-88,-90,-95,-98.4,-105,-110,-118,-124].map(y=>[y,...wid(y)]),crowd,ride,pillar:SCENERY.filter(b=>b.kind==='gzinn'&&b.kara).map(b=>b.blk)});`));};
