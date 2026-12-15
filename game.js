'use strict';
let tape=[],misty=false;
function fresh(zone){
 const n=['hall','lane'].includes(zone)?1:Number(zone);
 let [x,f,a,p]=({hall:[.17,-3.85,-.034,.041],lane:[0,-.65,0,-.045],2:[0,-1.13,-.13,.028],3:[0,-.982,0,.094],4:[0,0,0,.202],5:[0,0,0,.025],6:[0,-1.252,-.34,.105],7:[.17,-3.85,-.034,.119]})[zone];
 return {n,zone,x,f,yaw:a,pitch:p,vx:0,vf:0,eye:n===6?1.273:1.518,step:0,seq:0,t:0,foot:0,footSound:0,stride:0,shock:0,dip:0,fade:1,brightness:n===5?1.27:1.13,focus:0,
 dv:false,held:n!==1||zone==='lane',found:false,echo:0,echoCount:0,vanish:false,visit:null,recorded:0,frame:-1,replay:false,freeze:0,cool:0,transition:null,
 cue:'',caption:'',until:0,events:[],tan:.98,changed:0,turned:false,snap:0,
 wheels:[0,3,4],slides:[-1.6,.8,1.6],cross:-10,recognized:false,
 gong:1,mask:false,kneel:false,rest:0,wobble:0,bend:0,
 pursuit:-4.36,safe:0,danger:false,guides:0,heart:0}
}
function later(s,dt,fn){s.events.push({at:s.t+dt,fn})}
function depart(s,to,words){
 if(s.transition)return;
 s.transition={to,time:s.t};s.dv=false;s.cue='';stopInput();
 say(words,2.7);fx('door',.29,.787)
}
async function begin(n,passage=false){
 if(loading)return;
 const zone=passage?'lane':n===1?'hall':String(n);
 if(!passage&&n>prefs.unlocked+1)return;
 loading=true;mode='load';started=true;stopInput();
 closeMenu();enableSound();$('start').hidden=true;$('play').hidden=true;
 $('loading').hidden=false;$('chapterName').textContent=passage?'送 亲 廊':'卷 '+ordinal[n]+'　·　'+volumes[n];
 $('room').classList.remove('soft');misty=false;
 choice=null;$('action').hidden=true;$('point').hidden=true;$('subtitle').hidden=true;lastHud='';
 const began=performance.now();fx('thump',.19,.91);
 try{
  if(!engine){engine=new Theatre($('room'));await engine.init()}
  await engine.room(zone);game=fresh(zone);
  if(zone==='hall')tape=[];
  if(loopNode)loopNode.playbackRate.value=[1,1,.91,.806,.86,.731,1.07,.694][n];
  animate(game,0);engine.draw(game);
  await new Promise(ok=>setTimeout(ok,Math.max(70,570-performance.now()+began)));
  prefs.chapter=n;prefs.unlocked=Math.max(n,prefs.unlocked);save();mode='play';loading=false;
  $('loading').hidden=true;$('play').hidden=false;$('veil').style.opacity=0;
  if(passage)say('脚步声从身后传来。');
  else if(n===1){
   say(desktop?'WASD 移动，按住鼠标拖动环顾。\nE 或左键互动，Esc 暂停。':'左手行走，右手滑动看四周。\n轻点右边空处可暂停、查看线索。',4.3);
   later(game,4.55,()=>{if(!game.held&&!choice&&Math.abs(game.f+3.85)<.41)say('右前方的彩电下，有一盏小红灯。',3.6)})
  }else{
   say(['','','先去左桌，翻开那本蓝皮族谱。','靠近铜轮，把三层轿影移到正中。','一锣走，二锣戴面，三锣戴面蹲下。',desktop?'按住 Shift 奔跑，穿过白幡。':'推满摇杆，跑过白幡下的门。','桌上放着一个旧红包。','让彩电替你看，或再拍一次。'][n],4.2)
  }
  if(n===4)fx('gong',.34,.86);if(n===5)fx('hum',.25,.74);
  prevTime=0;hud(game)
 }catch(e){
  console.error(e);loading=false;engine=null;started=false;mode='error';$('loading').hidden=true;
  menu(head('散席','放映暂停')+text(String(e.message).includes('WebGL')?'当前浏览器未启用三维图形。请在支持 WebGL 2 的环境打开。':'场景尚未读完。请确认资源完整，使用平台预览或本地网页版。')+
   row(btn('重试','retry',true),btn('返回','back')),{retry:()=>begin(n,passage),back:home})
 }
}
function solve(s,x,f){
 if(s.zone==='hall'||s.zone==='7'){
  const obs=engine.cells.get('hall').walls;
  for(let k=0;k<3;k++){
   x=clamp(x,-4.86,4.86);f=clamp(f,-5.05,s.n===7?7.246:8.975);
   if(f>7.52){
    if(x<3.724&&s.f<=7.52)f=7.52;
    else x=clamp(x,3.725,4.67)
   }
   for(const [a,b,r] of obs){
    let dx=x-a,df=f-b,d=dx*dx+df*df;
    if(d<r*r&&d>1e-9){const w=r/Math.sqrt(d)-1;x+=dx*w;f+=df*w}
   }
   if(x>3.185&&x<3.74&&f>7.35)f=Math.min(f,7.489)
  }
 }else{
  let [l,r,a,b]=engine.scene.limits;
  x=clamp(x,l,r);f=clamp(f,a,b);
  for(const [x0,f0,x1,f1] of engine.scene.walls){
   if(x>x0&&x<x1&&s.f>f0&&s.f<f1)x=s.x;
   if(x>x0&&x<x1&&f>f0&&f<f1)f=s.f
  }
  if(s.n===5&&s.safe>0)f=Math.max(s.safe-1.06,f);if(s.n===4&&s.gong>1)f=Math.min(f,stops[s.step]+.85)
 }
 s.x=x;s.f=f
}
function walk(s,dt){
 if(s.freeze>0||s.transition||s.visit||s.under!==undefined)return;
 const key=(a,b)=>Number(keys.has(a)||keys.has(b));
 let side=pad.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
 let stride=pad.y+key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
 const length=Math.hypot(side,stride);
 side/=Math.max(1,length);stride/=Math.max(1,length);
 const ca=Math.cos(s.yaw),sa=Math.sin(s.yaw);
 const limit=s.n===5?4.51:s.n===4?2.26:s.zone==='lane'?1.94:2.34;
 const pace=limit*(desktop&&s.n!==5&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))?1.51:1)*(s.dv?.64:1)*(s.kneel?.43:1);
 const vx=(side*ca+stride*sa)*pace,vf=(stride*ca-side*sa)*pace;
 const blend=1-Math.exp(-dt*(length>.02?15:34));
 s.vx=lerp(s.vx,vx,blend);s.vf=lerp(s.vf,vf,blend);
 if(length===0&&Math.hypot(s.vx,s.vf)<.05)s.vx=s.vf=0;
 const x=s.x,f=s.f;
 const parts=Math.max(1,Math.ceil(dt*pace/.043));
 for(let j=0;j<parts;j++)solve(s,s.x+s.vx*dt/parts,s.f+s.vf*dt/parts);
 const delta=Math.hypot(s.x-x,s.f-f);
 s.foot+=delta;s.stride+=delta;
 if(s.stride>.583){
  s.stride-=.583;fx('shoe'+(s.footSound++%3),s.n===5?.3:.184,.94+Math.random()*.16);
  if(s.zone==='lane'&&s.f>1.65&&!s.vanish&&s.footSound%2)later(s,.217,()=>fx('shoe2',.21,.61))
 }
 if(s.snap>0){
  const a=clamp(dt/Math.max(dt,s.snap));
  s.yaw+=wrap(s.targetA-s.yaw)*a;s.pitch=lerp(s.pitch,s.targetB,a);s.snap-=dt
 }
 s.dip=Math.max(0,s.dip-dt);
 const stairs=s.zone==='hall'?1.145*smooth(6.11,8.094,s.f)*smooth(3.18,3.851,s.x):0;
 const y=(s.n===6?1.273:1.518)+stairs-(s.kneel?.623:0);
 s.eye=lerp(s.eye,y,1-Math.exp(-13*dt))+.0042*Math.sin(11.61*s.foot)*Math.min(1,length)
}
function startVisit(s){
 stopInput();s.visit={at:s.t,delay:s.n===1?.34:.73,heard:false};
 if(s.zone==='lane'){s.vanish=true;fx('veil',.276,.87)}
}
function visitor(s,e){
 const a=e.visit0,b=e.visit1;if(!a||!b)return false;
 a.hide=b.hide=true;
 if(!s.visit)return false;
 const t=s.t-s.visit.at-s.visit.delay;
 if(t<0)return false;
 if(t>.977){s.visit=null;return false}
 if(!s.visit.heard){s.visit.heard=true;fx('crease',s.n===1?.316:.265,s.n===1?1.03:.84)}
 const side=s.n===1?-1:1;
 const enter=smooth(.035,.265,t),leave=smooth(.494,.867,t),k=enter*(1-leave);
 const depth=lerp(1.13,.337,k),offset=side*(.036+.896*(1-k)+.132*leave);
 const cy=Math.cos(s.yaw),sy=Math.sin(s.yaw),pitch=clamp(s.pitch,-1.2,1.2);
 const x=s.x+offset*cy+depth*sy*Math.cos(pitch),z=-s.f+offset*sy-depth*cy*Math.cos(pitch);
 const y=s.eye+Math.sin(pitch)*depth-(s.n===1?1.478:1.51)-.029-.197*leave;
 const turn=(s.n===1?-.501722:2.13197)-s.yaw-side*(.59-.52*k);
 a.hide=b.hide=t>.866;
 for(let o of [a,b]){o.x=x;o.y=y;o.z=z;o.yaw=turn}
 // Rotate the head around its neck, keeping the torso anchored.
 const roll=side*(.055+.139*smooth(.217,.495,t));
 const headY=s.n===1?1.478:1.51;
 b.yaw+=.084*side*Math.cos(t*6);
 b.roll=roll;b.x+=headY*Math.sin(roll)*Math.cos(b.yaw);b.z-=headY*Math.sin(roll)*Math.sin(b.yaw);b.y+=headY*(1-Math.cos(roll));
 return t<.9
}
function recordFrame(s){
 if(s.recorded>s.t||tape.length>=8)return;
 const v=engine.canvas,c=document.createElement('canvas');c.width=384;c.height=304;
 const span=v.height*.77;
 c.getContext('2d').drawImage(v,(v.width-span*1.264)/2,(v.height-span)/2,span*1.264,span,0,0,384,304);
 tape.push(c);s.recorded=s.t+.197
}
function focusTick(s,dt){
 const terminal=s.n===7;
 const dx=-s.x,df=8.75-s.f,dy=(terminal?2.29:2.16)-s.eye;
 const score=((dx*Math.sin(s.yaw)+df*Math.cos(s.yaw))*Math.cos(s.pitch)+dy*Math.sin(s.pitch))/Math.hypot(dx,dy,df);
 const align=score>(terminal?.966:.973)&&s.f<7.62&&Math.abs(s.x)<3.3;
 s.focus=clamp(s.focus+dt*(align?(terminal?.429:.61):-.86));
 if(s.focus<1)return;
 if(terminal){ending(false);return}
 s.found=true;s.changed=s.t;s.shock=.89;fx('veil',.293,.884);fx('paper',.283,.76);
 later(s,.968,()=>fx('ring',.33,.91));
 later(s,1.15,()=>{s.dv=false;s.focus=0;say('右边有光，纸人全转过来了。',4.72)});
 later(s,10,()=>{s.replay=true;fx('tap',.31,.69);say('电视里，十秒前那一幕又出现了。')})
}
function hallMotion(s,e,dt){
 const terminal=s.n===7;
 if(s.f>-2.8&&!s.turned){s.turned=true;fx('paper',.284,.72)}
 if(s.f>3.27&&!s.rustle){s.rustle=true;fx('tap',.34,.78);if(!s.found&&!terminal)say('身后传来一声轻响。')}
 e.h2.hide=s.held;e.h3.hide=!s.dv||terminal;
 if(s.dv&&!s.found)focusTick(s,dt);
 if(s.found){
  e.h4.yaw=.287*smooth(.7,1.97,s.t-s.changed);
  e.h5.yaw=-e.h4.yaw;
  if(s.transition){e.h4.yaw=lerp(.287,1.28,smooth(0,1.1,s.t-s.transition.time));e.h5.yaw=-e.h4.yaw;e.h10.hide=true}
 }
 const targets=engine.cells.get('hall').heads;
 targets.forEach(([x,f,y,a],i)=>{
  const o=e['h'+(101+i)];if(!o)return;
  if((i===0&&s.turned)||terminal||(s.found&&s.t-s.changed>.16+(i*1.293)%1.42)){
   const rx=terminal&&s.step?(x>0?1.56:-4.13):s.x;
   const rf=terminal&&s.step?(x>0?-.68:4.68):s.f;
   const goal=clamp(wrap(Math.atan2(rx-x,f-rf)-a),-2.92,2.92);
   o.yaw=lerp(o.yaw,goal,1-Math.exp(-dt*3.63))
  }
 });
 if(terminal){
  for(let j=0;j<6;j++){const o=e['up'+j];if(o){o.pitch=.11*Math.sin(s.t+j);o.y=.134*Math.sin(2.37*s.t+j)}}
  for(let j=0;j<3;j++)e['knocker'+j].hide=s.step!==1;
  e.sister.hide=!(s.dv||s.step===2);
  if(s.step===2){const k=smooth(0,1.12,s.t-s.changed);e.sister.z=.74*k;e.sister.y=-1.06*k}
 }
}
function laneMotion(s,e,dt){
 if(s.f>6.75&&!s.vanish){startVisit(s);s.dv=false;say('盖头下，什么也没有。',3.68)}
 if(!s.dv)s.echo=0;
 e.ghost.hide=s.vanish;e.echo.hide=!s.echo;
 if(s.echo){e.echo.z=-s.echoPos-e.echo.p[2];e.echo.x=s.x+.086;e.echo.yaw=-Math.PI}
 for(let i=0;i<engine.scene.watch.length;i++){
  const o=e['watch'+i];if(!o)continue;
  const [init,dir]=engine.scene.watch[i];
  const a=Math.atan2(s.x-o.p[0],-s.f-o.p[2])-dir-init;
  o.yaw+=wrap((s.f+o.p[2]>-.7?a:0)-o.yaw)*(1-Math.exp(-dt*4.12))
 }
 for(let i=0;i<9;i++)if(e['lantern'+i])e['lantern'+i].roll=.056*Math.sin(s.t*1.41+i)
}
function theatreMotion(s,e,dt){
 for(let i=0;i<3;i++){
  const o=e['slide'+i],x=(s.wheels[i]-2)*.757;
  s.slides[i]=lerp(s.slides[i],x,1-Math.exp(-dt*10.5));
  o.x=s.slides[i]-o.p[0];e['handle'+i].roll=s.slides[i]*1.64;
  e['flag'+i].x=o.x;e['flag'+i].hide=s.wheels[i]===2
 }
 const t=s.t-s.cross;e.stray.hide=t>3.6;e.stray.x=5.45*smooth(0,3.58,t);e.stray.roll=.045*Math.sin(t*7.5);
 e.mask.hide=s.step<3;e.mask.y=-.938+.616*(1-smooth(0,1.68,s.t-s.changed))+.036*Math.sin(s.t*2.78)
}
function streetMotion(s,e,dt){
 if(s.gong===1&&s.step<4&&s.f>=stops[s.step]&&s.freeze<=0){
  s.gong=gongs[s.step];s.changed=s.t;s.rest=0;s.cue='';say('');
  for(let j=0;j<s.gong;j++)later(s,.48*j,()=>{fx('gong',.38,.93-.038*j);s.cue='● '.repeat(j+1)});
  later(s,.48*s.gong,()=>{if(s.gong!==1)s.cue=s.gong===2?'二锣　停步掩面':'三锣　掩面伏身'})
 }
 if(s.gong>1){
  const elapsed=s.t-s.changed,still=Math.hypot(s.vx,s.vf)<.12;
  const ok=still&&s.mask&&(s.kneel===(s.gong===3));
  s.rest=ok?s.rest+dt:0;
  if(elapsed>1.83&&s.rest>.82){
   s.step++;s.gong=1;s.mask=s.kneel=false;s.cue='';fx('gong',.37,.92);say('一声锣，可以走了。',1.86)
  }else if(elapsed>5.27||((!still||Math.hypot(pad.x,pad.y)>.18||keys.size>0)&&elapsed>1.26)){
   s.events=[];bad(s,'全街都在看我。二锣戴面，三锣戴面蹲下。');
   s.gong=1;s.mask=s.kneel=false;s.cue='';s.freeze=.62;s.f=stops[s.step]-1.62;stopInput()
  }
 }
 s.wobble=lerp(s.wobble,s.gong>1?1:0,1-Math.exp(-dt*2.8));
 e.huge.z=-s.f-10.33+5.72*s.wobble-e.huge.p[2];e.huge.y=.07*Math.sin(s.t*2.4)-.982*s.wobble;e.huge.pitch=.21*s.wobble;e.huge.roll=.017*Math.sin(1.48*s.t);
 if(e.cursor)e.cursor.z=e.huge.z;
 if(s.step===4&&s.f>17.135)depart(s,'5','「轿子空着。他们来接我了。」')
}
function chaseMotion(s,e,dt){
 if(s.f>s.safe+.593&&s.freeze<=0)s.danger=true;
 if(s.danger){
  s.pursuit+=dt*(Math.abs(s.yaw)>2.43?1.12:2.53);
  s.pursuit=Math.max(s.pursuit,s.f-7.53);
  const d=s.f-s.pursuit;
  s.heart-=dt;
  if(s.heart<=0){s.heart=clamp(.147*d,.27,1.12);fx('thump',.27,.97)}
  const passed=s.step<3&&s.f>arches[s.step]-.47;
  const blocked=passed&&(s.x*routes[s.step]<.45||Math.abs(s.x)>2.49);
  if(d<1.16||blocked){
   bad(s,blocked?'红幡下是死路。看清白纸条再走。':'花轿追上来了。快跑，别停。');
   s.x=0;s.f=s.safe;s.yaw=0;s.pitch=.025;s.pursuit=s.f-4.38;s.danger=false;s.freeze=.84;stopInput()
  }else if(passed){
   s.safe=arches[s.step]+.79;s.step++;fx('wood',.3,1.12)
  }
 }
 for(let j=0;j<3;j++)e['guide'+j].hide=s.guides<s.t;
 e.chair.z=-s.pursuit-e.chair.p[2];e.chair.y=.108*Math.sin(s.t*7);e.chair.x=.65*s.x;e.chair.roll=.075*Math.sin(3.89*s.t);
 if(s.f>25.51)depart(s,'6','门把手高过了头顶。那年，我只有八岁。')
}
function homeMotion(s,e){
 e.letter.hide=s.step!==0;e.sister.hide=s.step!==3;
 for(let i=0;i<11;i++){
  const o=e['memory'+i];if(o){o.hide=s.step!==2||Math.hypot(s.x-o.p[0],s.f+o.p[2])<1.17;o.y=-.04+.029*Math.cos(i+s.t)}
 }
 if(s.under!==undefined){
  const k=smooth(0,1.22,s.under);
  s.x=lerp(s.before[0],0,k);s.f=lerp(s.before[1],5.566,k);s.yaw=lerp(wrap(s.before[2]),0,k);
  s.pitch=lerp(s.before[3],.014,k);s.eye=lerp(1.273,.431,k)
 }
}

function animate(s,dt){
 const e=engine.entities;
 s.t+=dt;if(s.under!==undefined)s.under+=dt;
 s.cool=Math.max(0,s.cool-dt);s.shock=Math.max(0,s.shock-1.84*dt);s.freeze=Math.max(0,s.freeze-dt);
 s.fade=Math.max(0,s.fade-2.47*dt);
 if(s.transition&&s.t-s.transition.time>2.09){
  const to=s.transition.to;
  begin(to==='lane'?1:Number(to),to==='lane');return
 }
 const events=s.events;s.events=[];
 for(const job of events){if(job.at<=s.t)job.fn();else s.events.push(job)}
 walk(s,dt);
 if(s.zone==='hall'||s.zone==='7')hallMotion(s,e,dt);
 else if(s.zone==='lane')laneMotion(s,e,dt);
 else if(s.n===2){
  if(s.recognized&&s.step<4)s.dv=nearIndex(s,1.336,4.12,2.05)>=0;
  for(let i=0;i<3;i++){
   const o=e['tablet'+i];o.y=lerp(o.y,s.step>1&&kinOrder.indexOf(i)<s.step-1?.182:0,1-Math.exp(-dt*6.57))
  }
  if(s.step===4){
   for(let j=0;j<135;j++){const part=e['memorial'+j];if(part)part.yaw=Math.PI*smooth(0,.853,s.t-s.changed-.08*(j%9))}
   e.cabinet.z=.846*smooth(.48,1.68,s.t-s.changed)
  }
 }else if(s.n===3)theatreMotion(s,e,dt);
 else if(s.n===4)streetMotion(s,e,dt);
 else if(s.n===5)chaseMotion(s,e,dt);
 else if(s.n===6)homeMotion(s,e);
 const close=visitor(s,e);
 const blur=prefs.guard&&(close||s.echo===2&&s.dv);
 if(!!blur!==misty){misty=!!blur;$('room').classList.toggle('soft',misty)}
 if(tape.length&&(s.replay||s.n===6&&s.step>=2||s.n===7&&s.step)){
  const k=Math.floor(s.t*4.3)%tape.length;
  if(s.frame!==k){s.frame=k;engine.setImage('movie',tape[k],false,false)}
 }
 const shadow=s.transition?smooth(.35,1.69,s.t-s.transition.time):s.freeze>0?smooth(0,.68,s.freeze):s.fade;
 $('veil').style.opacity=shadow;
}
function frame(ts){
 const dt=prevTime?Math.min(.085,(ts-prevTime)/1000):0;
 prevTime=ts;
 if(!frozen()&&!paused&&!loading){
  clock+=dt;
  if(playable()){
   if(!engine.hd&&dt>.048)boost++;else boost=Math.max(0,boost-.31);
   if(!engine.hd&&boost>29&&engine.ratio>.85){
    boost=0;engine.ratio=Math.max(.85,engine.ratio*.85);engine.size()
   }
   const s=game;
   animate(s,dt);
   if(playable()){
    const saved=s.pitch;
    s.pitch+=.002*Math.sin(s.t*1.57)+s.shock*.016*Math.cos(s.t*37)-Math.sin(s.dip/.51*Math.PI)*.18;
    engine.draw(s);s.pitch=saved;
    if(s.n===1&&s.zone==='hall'&&s.focus>.14&&s.dv&&!s.found)recordFrame(s);
    hud(s)
   }
  }
  particles(clock)
 }
 requestAnimationFrame(frame)
}
$('room').addEventListener('webglcontextlost',e=>{
 e.preventDefault();stopInput();paused=true;mode='error';audioState();
 menu(head('散席','暂歇')+text('画面暂时中断，当前卷已记下。')+btn('回片名','back',true),{back:()=>{engine=null;home()}})
});
brush();resize();home();requestAnimationFrame(frame);



