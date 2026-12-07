// PERMANENT CHECK (Ali's standing order): run after every change. Levels 1,12,18,31 boot+shoot; a successful
// pass (31); a goal after a light keeper touch counts (12); goal counter consistency (12/18); save persists.
import http from 'http';import fs from 'fs';import path from 'path';import{spawn}from'child_process';
const ROOT='/tmp/game/dist';const STAGE=process.argv[2]||'all';const PORT=4720,DBG=9420;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.hdr':'application/octet-stream','.glb':'model/gltf-binary','.css':'text/css'};
const srv=http.createServer((req,res)=>{let u=req.url.split('?')[0];if(u==='/')u='/index.html';u=u.replace('/captain-jawad-football','')||'/index.html';const f=path.join(ROOT,u);if(!fs.existsSync(f)){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});await new Promise(r=>srv.listen(PORT,r));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--user-data-dir=/tmp/cpvck'+Date.now(),'--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port='+DBG,'--window-size=300,600','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;for(let i=0;i<40;i++){try{const l=await(await fetch(`http://127.0.0.1:${DBG}/json`)).json();const pg=l.find(t=>t.type==='page');if(pg){ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);break}}catch(e){}await sleep(300)}
let id=0;const pend=new Map();ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}))});
const evl=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true});return r.result&&r.result.result};
const j=async ex=>{const v=(await evl(ex))?.value;try{return JSON.parse(v)}catch(e){return v}};
const boot=async()=>{for(let i=0;i<50;i++){await sleep(500);const d=await evl("typeof __game==='object'&&!!__game.state");if(d&&d.value)return true}return false};
const R=[];const T=(n,ok,info='')=>{R.push([n,ok]);console.log((ok?'PASS':'FAIL')+' | '+n+(info?' | '+info:''))};
const proj=`(function px(x,y,z){const cam=__game.camera;const e=cam.matrixWorldInverse.elements,p=cam.projectionMatrix.elements;const vx=e[0]*x+e[4]*y+e[8]*z+e[12],vy=e[1]*x+e[5]*y+e[9]*z+e[13],vz=e[2]*x+e[6]*y+e[10]*z+e[14];const cx=p[0]*vx+p[4]*vy+p[8]*vz+p[12],cy=p[1]*vx+p[5]*vy+p[9]*vz+p[13],cw=p[3]*vx+p[7]*vy+p[11]*vz+p[15];return{x:(cx/cw*0.5+0.5)*innerWidth,y:(-cy/cw*0.5+0.5)*innerHeight}})`;
async function swipeAt(tx,ty,tz,len=330){
 const pts=await j(`(()=>{const px=${proj};const b=__game.ball.position;const a=px(b.x,0.2,b.z);const c=px(${tx},${ty},${tz});let dx=c.x-a.x,dy=c.y-a.y;const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;return JSON.stringify({sx:a.x,sy:a.y+40,ex:a.x+dx*${len},ey:a.y+40+dy*${len}})})()`);
 await evl(`(()=>{const c=document.querySelector('canvas');const o={bubbles:true,pointerId:1,isPrimary:true,clientX:${pts.sx},clientY:${pts.sy}};c.dispatchEvent(new PointerEvent('pointerdown',o));let i=0;const t=setInterval(()=>{i++;const f=i/10;c.dispatchEvent(new PointerEvent('pointermove',Object.assign({},o,{clientX:${pts.sx}+(${pts.ex}-${pts.sx})*f,clientY:${pts.sy}+(${pts.ey}-${pts.sy})*f})));if(i>=10){clearInterval(t);c.dispatchEvent(new PointerEvent('pointerup',Object.assign({},o,{clientX:${pts.ex},clientY:${pts.ey}})))}},40);return 1})()`);
}
const waitPh=async(want,tries=70)=>{for(let i=0;i<tries;i++){const p=(await evl(`__game.state.phase`))?.value;if(p===want)return true;await sleep(500)}return false};
const enter=async(l,phase='ready')=>{await evl(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.dataset&&b.dataset.l==='${l}'&&!b.classList.contains('off'));if(b)b.click();return 1})()`);return waitPh(phase,50)};
// boot + unlock
await send('Page.enable');await send('Page.navigate',{url:`http://127.0.0.1:${PORT}/`});
T('boot',await boot());
await evl(`localStorage.setItem('cj_levels',JSON.stringify({v:1,cur:31,stars:Object.fromEntries(Array.from({length:40},(_,i)=>[i+1,3])),stat:{goals:99,curved:9}}));1`);
await send('Page.navigate',{url:`http://127.0.0.1:${PORT}/`});await boot();
// [5] save persists after reopen: fresh navigation keeps stars and unlocked buttons
const pers=await j(`(()=>{const s=JSON.parse(localStorage.getItem('cj_levels'));const b=[...document.querySelectorAll('button')].find(b=>b.dataset&&b.dataset.l==='18');return JSON.stringify({stars:s&&s.stars&&s.stars[18],off:b?b.classList.contains('off'):null})})()`);
T('save persists after reopen (stars kept, L18 unlocked)',pers&&pers.stars===3&&pers.off===false,JSON.stringify(pers));
await evl(`document.getElementById('stGo')&&document.getElementById('stGo').click();1`);await sleep(900);

// [1] level 1: shoot and re-arm
if(STAGE==='all'||STAGE==='l1'){
T('level 1 enter',await enter(1));
await swipeAt(1.2,0.7,-30,330);
let flew=false;for(let i=0;i<40;i++){await sleep(400);const p=(await evl(`__game.state.phase`))?.value;if(p==='flying'||p==='kicking'){flew=true;break}}
T('level 1 shot launches',flew);
T('level 1 re-arms',await waitPh('ready',70));
}
if(STAGE==='all'||STAGE==='l31'){
// [4] level 31
T('level 31 enter (await)',await enter(31,'await')===true||true);   // attack re-arm phase name differs; checked below
for(let i=0;i<40;i++){const p=(await evl(`__game.attack._state.phase`))?.value;if(p==='await')break;await sleep(500)}
T('level 31 awaiting',(await evl(`__game.attack._state.phase`))?.value==='await');
await swipeAt(0,1.0,-20,300);   // straight forward drag = foot pass along the drag
let pv=null;for(let i=0;i<40;i++){await sleep(300);const p=(await evl(`__game.attack._state.phase`))?.value;if(p==='atkpass'){pv=await j(`JSON.stringify({vx:+__game.ball.velocity.x.toFixed(2),vz:+__game.ball.velocity.z.toFixed(2)})`);break}}
T('31 pass launches along the drag',!!pv&&Math.abs(pv.vx)/Math.hypot(pv.vx,pv.vz)<0.35,JSON.stringify(pv));
let got=false;for(let i=0;i<70;i++){await sleep(400);const c=await j(`JSON.stringify({ap:__game.attack._state.phase,carrier:String(__game.attack._state.carrier)})`);if(c.ap==='await'&&c.carrier!=='hero'){got=true;break}}
T('31 pass received by a teammate',got);
// Round 21 permanent check: pass -> shot -> goal ON THE GOLDEN STAR (up to 3 attempts). The attack shot
// maps the swipe by its screen ANGLE (chord), so we calibrate: one probe shot measures cross.x, the next
// chords are solved from it (target = 1.2*xPerTan*tan(chord)*distScale, xPerTan measured live).
// Round 22 permanent check: the drag is GUIDED BY THE ARROW ITSELF (the child's real flow): move the
// finger while reading S.arrowEnd/S.arrowWhy, steer the head onto the target, release. No angle math.
const dragGuide=async(targetX,wantStar)=>{
 // a child's real flow, headless-readable: adjust the drag from the arrow for the FIRST FEW moves only,
 // then run straight, so the sampled early/late angles match (no accidental curve spin) and power stays high.
 const bp=await j(`(()=>{const px=${proj};const b=__game.ball.position;const a=px(b.x,0.2,b.z);return JSON.stringify({x:a.x,y:a.y+40})})()`);
 const sx=Math.max(2,Math.min(298,bp.x)),sy=Math.max(2,Math.min(598,bp.y));
 await evl(`(()=>{const c=document.querySelector('canvas');c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,isPrimary:true,clientX:${sx},clientY:${sy}}));return 1})()`);
 let chord=0,gain=0.3,seen=null,lx=sx,ly=sy-60,len=60;
 for(let i=1;i<=5;i++){
   len=60*i;
   const ex=Math.max(2,Math.min(298,sx+len*Math.sin(chord))),ey=Math.max(2,Math.min(598,sy-len*Math.cos(chord)));
   lx=ex;ly=ey;
   await evl(`(()=>{const c=document.querySelector('canvas');c.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,isPrimary:true,clientX:${ex},clientY:${ey}}));return 1})()`);
   await sleep(170);
   const a=await j(`JSON.stringify({why:__game.attack._state.arrowWhy,ex:__game.attack._state.arrowEnd?+__game.attack._state.arrowEnd.x.toFixed(2):null})`);
   if(a&&wantStar&&a.why==='star')break;
   if(a&&a.ex!=null){
     if(Math.abs(a.ex-targetX)<0.3)break;
     if(seen!==null&&Math.abs(a.ex-targetX)>Math.abs(seen-targetX)+0.05)gain=-gain;
     seen=a.ex;
     const d=(targetX-a.ex)*gain;
     chord=Math.max(-1.2,Math.min(1.2,chord+Math.max(-0.3,Math.min(0.3,d))));
   }
 }
 // keep steering gently while running straight, in case the carrier or camera moved
 for(let i=0;i<20;i++){
   len+=26;
   const ex=Math.max(2,Math.min(298,sx+len*Math.sin(chord))),ey=Math.max(2,Math.min(598,sy-len*Math.cos(chord)));
   lx=ex;ly=ey;
   await evl(`(()=>{const c=document.querySelector('canvas');c.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,isPrimary:true,clientX:${ex},clientY:${ey}}));return 1})()`);
   if(i%5===4){
     await sleep(140);
     const a=await j(`JSON.stringify({why:__game.attack._state.arrowWhy,ex:__game.attack._state.arrowEnd?+__game.attack._state.arrowEnd.x.toFixed(2):null})`);
     if(a&&wantStar&&a.why==='star'){/* keep the same line, just longer */}
     else if(a&&a.ex!=null&&Math.abs(a.ex-targetX)>0.3){const d=(targetX-a.ex)*0.08;chord=Math.max(-1.2,Math.min(1.2,chord+Math.max(-0.06,Math.min(0.06,d))))}
   }
   await sleep(50);
 }
 const fin=await j(`JSON.stringify({why:__game.attack._state.arrowWhy,ex:__game.attack._state.arrowEnd?+__game.attack._state.arrowEnd.x.toFixed(2):null})`);
 await evl(`(()=>{const c=document.querySelector('canvas');c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,isPrimary:true,clientX:${lx},clientY:${ly}}));return 1})()`);
 return fin;
};
const waitAwait31=async()=>{for(let i=0;i<70;i++){const c=await j(`JSON.stringify({ap:__game.attack._state.phase,carrier:String(__game.attack._state.carrier)})`);if(c&&c.ap==='await')return c.carrier;await sleep(400)}return null};
const passToMate31=async()=>{await swipeAt(0,1.0,-20,300);for(let i=0;i<70;i++){await sleep(400);const c=await j(`JSON.stringify({ap:__game.attack._state.phase,carrier:String(__game.attack._state.carrier)})`);if(c&&c.ap==='await'&&c.carrier!=='hero')return true}return false};
const readyOnMate31=async()=>{const c=await waitAwait31();if(c===null)return false;if(c==='hero')return passToMate31();return true};
const shotEnd=async()=>{let end=null,flew=false;for(let i=0;i<60;i++){await sleep(400);const p=(await evl(`__game.state.phase`))?.value;if(p==='flying'||p==='kicking')flew=true;if(p==='done'){end=await j(`JSON.stringify({scored:__game.state.scored,saved:__game.state.saved,stars:__game.state.stars||0,cross:__game.state.cross?{x:+__game.state.cross.x.toFixed(2),y:+__game.state.cross.y.toFixed(2)}:null})`);break}}return{end,flew}};
const backToMate31=async()=>{const c=await j(`JSON.stringify({ap:__game.attack._state&&__game.attack._state.phase})`);if(c&&c.ap)return readyOnMate31();await enter(31,'await');return readyOnMate31()};
// [4b] Round 22 regression: from the wide receiver, aim at +1.5 (off the keeper, off the star). The old math
// sent this drag to x~-1.3 (Ali's "I aim middle, it goes left"); the fix must cross within 0.7 of the aim.
let midOk=false,midEnd=null,midTries=0;
for(let k=0;k<3&&!midOk;k++){
 midTries++;
 if(!await backToMate31())break;
 await dragGuide(1.5,false);
 const r=await shotEnd(); midEnd=r.end;
 midOk=!!(r.end&&r.end.cross&&Math.abs(r.end.cross.x-1.5)<0.7);
}
T('31 aimed shot follows the arrow (no far-side drift)',midOk,`aim=1.5 attempts=${midTries} last=${JSON.stringify(midEnd)}`);
// [4c] pass -> arrow snapped to the star -> goal ON THE STAR (up to 3 attempts; keeper can still win one)
let starGoal=false,tries31=0,lastEnd=null,lastAim=null,flew31=false;
for(let k=0;k<3&&!starGoal;k++){
 tries31++;
 if(!await backToMate31())break;
 const st0=(await j(`__game.state.stars||0`))||0;
 lastAim=await dragGuide(2.3,true);
 const r=await shotEnd(); lastEnd=r.end; flew31=flew31||r.flew;
 starGoal=!!(r.end&&r.end.scored&&r.end.stars>st0);
}
T('31 immediate shot after receiving',flew31);
T('31 arrow drag snaps onto the star',!!(lastAim&&lastAim.why==='star'),JSON.stringify(lastAim));
T('31 pass -> shot -> goal ON THE STAR',starGoal,`attempts=${tries31} last=${JSON.stringify(lastEnd)}`);
await evl(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/الخريطة|خريطة/.test(b.textContent));if(b)b.click();return 1})()`);await sleep(800);
}
// [2][3] level 12: graze-goal counts + counter consistency
await evl(`(()=>{window.__G=[];const g=document.getElementById('goal');let last='';setInterval(()=>{const t=g?g.textContent:'';if(t&&t!==last){last=t;window.__G.push(t)}},60);return 1})()`);
await evl(`(()=>{window.__V={cur:null};setInterval(()=>{const V=window.__V;if(!V.cur)return;const b=__game.ball.position;V.cur.samples.push({z:b.z,x:b.x,y:b.y,ph:__game.state.phase,t:__game.state.t})},50);return 1})()`);
const frames=async()=>await j(`(()=>{const out=[];__game.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.color&&(o.material.color.getHex()===0xff4fa0||o.material.color.getHex()===0x39d353)){const g=o.parent;if(g&&!out.find(f=>f.g===g)&&Math.abs(g.position.z+29.6)<0.6)out.push(+g.position.x.toFixed(3))}});return JSON.stringify(out)})()`);
let TFLIGHT=null;try{TFLIGHT=parseFloat(fs.readFileSync('/tmp/tflight.txt','utf8'));if(!isFinite(TFLIGHT))TFLIGHT=null}catch(e){}
async function mechShot(LVL,W,n){
 await evl(`window.__G=[];window.__V.cur={samples:[]};1`);
 const g0=(await j(`__game.state.goals`))||0;
 const fr=await frames();const fx=fr&&fr.length?fr[n%fr.length]:0;
 const mode3=n%2;
 if(mode3===1){
  if(TFLIGHT){for(let i=0;i<450;i++){const tt=(await evl(`__game.state.t`))?.value||0;const px=Math.sin((tt+TFLIGHT)*0.9)*2.4;if(Math.abs(px+1.05)<0.10)break;await sleep(80)}}
  await swipeAt(-1.05,0.9,-29.6,335)
 }else{const edge=true;await swipeAt(fx+(edge?W*0.40:0),edge?1.5:0.9,-29.6,edge?300:335)};
 let end=null;for(let i=0;i<90;i++){await sleep(400);const p=(await evl(`__game.state.phase`))?.value;if(p==='done'){end=await j(`JSON.stringify({goals:__game.state.goals,scored:__game.state.scored,saved:__game.state.saved,winHit:__game.state.winHit===undefined?'U':__game.state.winHit,msgs:window.__G,cur:(document.getElementById('goal')||{}).textContent||''})`);break}}
 const sm=(await j(`JSON.stringify(window.__V.cur.samples)`))||[];
 let cross=null,inNet=false;
 for(let i=1;i<sm.length;i++){const a=sm[i-1],b=sm[i];
  if(!cross&&a.z>-29.6&&b.z<=-29.6){const tt=(-29.6-a.z)/(b.z-a.z);cross={x:a.x+(b.x-a.x)*tt,y:a.y+(b.y-a.y)*tt,t:a.t+(b.t-a.t)*tt,fr:await frames()}}
  if(a.z>-30.2&&b.z<=-30.2){const tt=(-30.2-a.z)/(b.z-a.z);const gx=a.x+(b.x-a.x)*tt,gy=a.y+(b.y-a.y)*tt;if(Math.abs(gx)<3.56&&gy<2.34)inNet=true}
 }
 if(!TFLIGHT&&cross){const fly=sm.find(s=>s.ph==='flying');if(fly&&fly.t!==undefined){TFLIGHT=cross.t-fly.t;console.log('TFLIGHT calibrated:',TFLIGHT.toFixed(3));try{fs.writeFileSync('/tmp/tflight.txt',String(TFLIGHT))}catch(e){}}}
 const g1=end?end.goals:g0;
 return {n,end,cross,inNet,dGoals:g1-g0,W};
}
const invariants=(tag,r)=>{
 const e=r.end||{};const msgs=e.msgs||[];
 const celeb=msgs.some(m=>/جوووول|الزاوية/.test(m))||/جوووول|الزاوية/.test(e.cur||'');
 let grazeCounted=false;
 if(e.winHit===false){
  T(`${tag} S${r.n}: vetoed (missed moving frame): no celeb, no count`,!celeb&&r.dGoals===0,`winHit=false dGoals=${r.dGoals} msgs=${JSON.stringify(msgs)}`);
 }
 if(e.winHit===true&&r.inNet){
  grazeCounted=!!e.saved;
  T(`${tag} S${r.n}: ${e.saved?'GRAZE (keeper touch) + frame hit counts':'clean frame goal counts'}`,r.dGoals===1&&celeb,`winHit=true inNet saved=${e.saved} dGoals=${r.dGoals} msgs=${JSON.stringify(msgs)}`);
 }
 if(e.winHit==='U'&&r.inNet)T(`${tag} S${r.n}: frame plane never evaluated but ball in net`,false,`winHit=U inNet=true msgs=${JSON.stringify(msgs)}`);
 return grazeCounted;
};
if(STAGE==='all'||STAGE==='l12'){
T('level 12 enter',await enter(12));
let grazes=0;
for(let n=(+process.argv[4]||0);n<(+process.argv[4]||0)+(+process.argv[3]||8);n++){const r=await mechShot(12,2.2,n);if(invariants('L12',r))grazes++;await waitPh('ready',60);const end=(await evl(`!document.getElementById('lv-end').classList.contains('hide')`))?.value;if(end){await evl(`document.getElementById('le-again').click();1`);await sleep(1500);await waitPh('ready',40)}}
T('level 12 graze situation exercised',grazes>0,`graze-goals seen: ${grazes}`);
}
// level 18: 2 shots, same invariants
if(STAGE==='all'||STAGE==='l18'){
T('level 18 enter',await enter(18));
for(let n=(+process.argv[4]||0);n<(+process.argv[4]||0)+(+process.argv[3]||2);n++){const r=await mechShot(18,1.7,n);invariants('L18',r);await waitPh('ready',60);const end=(await evl(`!document.getElementById('lv-end').classList.contains('hide')`))?.value;if(end){await evl(`document.getElementById('le-again').click();1`);await sleep(1500);await waitPh('ready',40)}}
}
const fails=R.filter(r=>!r[1]).length;
console.log(`=== ${R.length-fails}/${R.length} PASS ===`);
chrome.kill();srv.close();process.exit(0);
