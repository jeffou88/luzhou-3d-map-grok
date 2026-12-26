module.exports=async({ev,shot,at,walk,log,sl,send})=>{await walk();await sl(1500);await ev(`const s=document.createElement('style');s.textContent='#gemtip,#guide,#modal{display:none!important}';document.head.append(s)`);
await at(97,45,98,45,15);await sl(900);await shot('walk');
await ev(`document.querySelectorAll('#pov button').forEach(b=>{})`);
log(await ev(`const R=[...document.querySelectorAll('#pov button')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [b.id||b.textContent.trim().slice(0,8),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]});return JSON.stringify(R)`));
await ev(`setPovActor(RT.waiters[0])`);await sl(1500);await shot('wait');
await ev(`const st=ALL_STOPS[0];boardTram(st)`);await sl(3500);await shot('tram');};
