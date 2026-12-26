// node run.js <prefix> <port> <scenario.js> [w] [h]
const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
const [,,pre,port='5180',scen,w='375',h='812']=process.argv;
const keep=process.env.KEEP==='1';const dbg=+(process.env.DBG||9400),prof=path.join(__dirname,'profK'+(process.env.DBG||''));let up=false;
const launch=()=>spawn(process.env.CHROME||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'C:/Program Files/Google/Chrome/Application/chrome.exe'),['--headless=new','--remote-debugging-port='+dbg,'--user-data-dir='+prof,'--no-first-run',...(process.platform==='win32'?['--use-angle=d3d11']:[]),'--mute-audio','--window-size='+w+','+h,'about:blank'],{stdio:'ignore',detached:true}).unref();
fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});
const sl=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const T0=Date.now();try{await fetch(`http://127.0.0.1:${dbg}/json`);up=true;}catch(e){launch();}let tg;for(let i=0;i<60;i++){try{tg=(await(await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find(t=>t.type==='page');if(tg)break;}catch(e){}await sl(200);}
 const ws=new WebSocket(tg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const P=new Map(),errs=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){P.get(d.id)(d);P.delete(d.id);}else if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push(d.params.args.map(a=>a.description||a.value).join(' '));};
 const send=(method,params={})=>new Promise(r=>{P.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||'err');return r.result.result.value;};
 const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:82});fs.writeFileSync(path.join(__dirname,'out',pre+'-'+n+'.jpg'),Buffer.from(r.result.data,'base64'));};
 try{await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Emulation.setDeviceMetricsOverride',{width:+w,height:+h,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 const t0=Date.now();const lap=m=>console.log('  ['+m+' '+((Date.now()-t0)/1000).toFixed(1)+'s]');if(!keep)await send('Page.navigate',{url:`http://127.0.0.1:${port}/`});for(let i=0;i<150;i++){if(await ev(`return typeof S!=='undefined'&&!!S&&typeof POV!=='undefined'&&!document.getElementById('loading')`).catch(()=>0))break;await sl(200);}
 const walk=async(gfx='low')=>{if(keep&&await ev('return POV.active'))return;lap('boot');await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='先玩再說')?.click(); S.gfx='${gfx}'; for(let i=0;i<150&&POV.loading;i++)await new Promise(r=>setTimeout(r,100)); await walkEnter(randomLook(),-34,-84,'測試'); for(let i=0;i<150&&(POV.loading||!POV.active);i++)await new Promise(r=>setTimeout(r,100)); document.querySelectorAll('.modal,#modal,#tour,.dialog').forEach(e=>e.style.display='none');`);await ev(`[...document.querySelectorAll('u,a,button,span')].filter(b=>b.textContent.trim()==='自己逛').forEach(b=>b.click())`);await sl(1500);lap('3D');};
 // 站到 (x,y) 面向 (tx,ty)；clk＝遊戲時刻（小時）
 const at=(x,y,tx,ty,clk=10,pitch=0)=>ev(`WALK.ride=null; if(DRONE.on)droneStop(true); if(STROLL.on)strollStop(); S.clock=${clk}*60; if(!POV.a||POV.a.kind!=='walk')setPovActor({kind:'walk',id:0,pax:'測試',look:randomLook(),x:${x},y:${y}}); const w=POV.a; w.x=${x};w.y=${y}; POV.yaw=Math.atan2(-(${tx}-w.x),-(${ty}-w.y)); POV.pitch=${pitch}; POV.lookY=POV.lookP=0; await new Promise(r=>setTimeout(r,800));`);
 const perf=()=>ev(`const L=[];let p=0;await new Promise(r=>{const f=t=>{if(p)L.push(t-p);p=t;L.length<45?requestAnimationFrame(f):r();};requestAnimationFrame(f);});L.sort((a,b)=>a-b);const i=POV.renderer.info.render;return {med:+L[22].toFixed(1),p95:+L[42].toFixed(1),calls:i.calls}`);
 await require(path.resolve(scen))({ev,shot,at,walk,perf,sl,send,log:(...a)=>console.log(...a)});
 console.log('time',((Date.now()-t0)/1000).toFixed(1)+'s','errors',errs.length,[...new Set(errs)].slice(0,6).join('\n'));
 }catch(e){console.log('FAIL',e.message,errs.slice(0,5));}
 if(!keep&&process.env.OPEN!=='1'){send('Browser.close');await sl(400);}   // 測完就關 Chrome：留著會在背景一直畫 3D，拖垮電腦
 ws.close();process.exit(0);
})();
