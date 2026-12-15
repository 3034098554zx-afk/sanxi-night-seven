'use strict';
const desktop=matchMedia('(hover:hover) and (pointer:fine)').matches;
const $=id=>document.getElementById(id);
const prefs={guard:true,sound:true,hd:true,unlocked:1,chapter:1,notes:0,ends:0};
const storageKey='sanxi.seven.walk';
let canSave=true;
try{
 const prev=JSON.parse(localStorage.getItem(storageKey)||'{}');
 for(const k of ['guard','sound','hd'])if(typeof prev[k]==='boolean')prefs[k]=prev[k];
 for(const k of ['unlocked','chapter','notes','ends'])if(Number.isInteger(prev[k]))prefs[k]=clamp(prev[k],k==='chapter'||k==='unlocked'?1:0,k==='notes'?15:k==='ends'?3:7);
 prefs.chapter=Math.min(prefs.unlocked,prefs.chapter);
}catch(e){canSave=false}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch(e){canSave=false}}
let clock=0,prevTime=0,hiddenPage=false,portrait=innerHeight>=innerWidth,paused=false;
const frozen=()=>portrait||hiddenPage||document.hidden;


let ctx,master,started=false,loopNode;
const buffers=new Map();
function loadSound(name){
 if(!buffers.has(name)){
  const rel='sfx/'+name+'.mp3';
  const result=readFile(rel).then(bytes=>new Promise((yes,no)=>ctx.decodeAudioData(bytes,yes,no))).catch(()=>null);
  buffers.set(name,result)
 }
 return buffers.get(name)
}
async function fx(name,vol=.28,rate=1,loop=false){
 if(!ctx||!prefs.sound||frozen())return;
 const sound=await loadSound(name);
 if(!sound||!prefs.sound||frozen()||(loop&&(loopNode||!started||mode==='ending')))return;
 const s=ctx.createBufferSource(),a=ctx.createGain();
 s.buffer=sound;s.playbackRate.value=rate;s.loop=loop;a.gain.value=vol;s.connect(a);a.connect(master);
 if(loop)loopNode=s;
 s.start()
}
function audioState(){
 if(!ctx)return;
 const on=prefs.sound&&!frozen();
 master.gain.value=on?(paused?.32:.87):0;
 if(on){ctx.resume().catch(()=>{});if(started&&!loopNode)fx('yard',.25,1,true)}
 else ctx.suspend().catch(()=>{})
}
function enableSound(){
 try{
  if(!ctx&&prefs.sound){
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return;
   ctx=new AC();master=ctx.createGain();master.connect(ctx.destination);
   ['wood','gong','tap','crease','shoe0','click','ring'].forEach(loadSound)
  }
  audioState()
 }catch(e){}
}
function preferences(){
 for(const b of document.querySelectorAll('[data-pref]')){
  const k=b.dataset.pref, label=k==='guard'?'突脸保护':k==='hd'?'高清画质':'声音';
  b.setAttribute('role','switch');b.setAttribute('aria-checked',String(prefs[k]));
  b.innerHTML='<span class="switch"></span>'+label;
  b.onclick=()=>{
   prefs[k]=!prefs[k];save();
   if(k==='hd'&&engine){engine.hd=prefs.hd;engine.ratio=prefs.hd?2:1.25;boost=0;engine.size()}
   if($('qualityInfo'))$('qualityInfo').textContent=qualityInfo();preferences();enableSound();fx('click',.24);
   if($('guardinfo'))$('guardinfo').textContent=explainGuard()
  }
 }
}
function explainGuard(){return prefs.guard?'突脸时只模糊画面，声音照常。':'突脸保护已关，近景将清晰显示。'}

const volumes=['','开席','认亲','借影','夜游','迎亲','藏好','散席'],ordinal=['','壹','贰','叁','肆','伍','陆','柒'];
const count=x=>x.toString(2).split('1').length-1;
let engine,game=null,mode='home',loading=false,choice=null,activeIcon='',lastHud='',boost=0;
const pad={id:null,x:0,y:0,cx:0,cy:0,r:1},keys=new Set();
let look=null;
function brush(){
 const can=$('calligraphy'),c=can.getContext('2d');
 let seed=315;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 c.clearRect(0,0,920,488);
 for(let i=0;i<2;i++){
  const path=new Path2D(wordmark[i]);
  c.save();c.translate(i?446:44,i?83:46);c.rotate(i?.051:-.068);c.scale(i?1.22:1.28,i?1.23:1.24);
  for(let k=0;k<6;k++){
   c.save();c.translate(rand()*2.6-1.3,rand()*1.8-.9);
   c.fillStyle=k===5?'#efdfbe':'#f7dc9e40';c.fill(path,'evenodd');c.restore()
  }
  c.restore()
 }
 c.globalCompositeOperation='destination-out';
 for(let i=0;i<9200;i++){c.globalAlpha=rand()*.77;c.fillRect(rand()*920,rand()*488,rand()*2.7,rand()*2.4)}
 for(let i=0;i<850;i++){c.globalAlpha=rand()*.34;c.fillRect(rand()*920,rand()*488,rand()*21,rand()*.94)}
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
}
const line=word=>'<div class="mark"><span></span>'+word+'<span></span></div>';
const head=(sub,name)=>line(sub)+'<h2>'+name+'</h2>';
const text=t=>'<p>'+t+'</p>';
const btn=(name,id,gold=false)=>'<button id="'+id+'" class="'+(gold?'major':'')+'">'+name+'</button>';
const row=(...args)=>'<div class="group">'+args.join('')+'</div>';
function qualityInfo(){return prefs.hd?'高清 · 原始模型，增强水面反光和体积光':'流畅 · 保留原始模型，动态调整渲染分辨率'}
const prefRow=()=>'<div class="group prefs"><button data-pref="guard"></button><button data-pref="sound"></button><button data-pref="hd"></button></div>';
const sub=t=>'<small>'+t+'</small>';
function menu(markup,handlers){
 if(document.pointerLockElement)document.exitPointerLock();
 paused=true;stopInput();audioState();$('play').hidden=true;
 $('overlay').hidden=false;$('page').innerHTML=markup;
 for(const [id,fn]of Object.entries(handlers))$(id).onclick=fn;
 preferences()
}
function closeMenu(){
 paused=false;$('overlay').hidden=true;$('page').replaceChildren();$('play').hidden=!started;
 prevTime=0;audioState()
}
function home(){
 mode='home';started=false;loading=false;game=null;choice=null;
 $('loading').hidden=true;$('start').hidden=false;$('room').classList.remove('soft');
 $('enter').textContent=prefs.unlocked>1?'续席':'入席';
 $('veil').style.opacity=0;
 if(loopNode){loopNode.stop();loopNode=null}
 closeMenu();preferences()
}
function selectVolume(){
 let items='',handlers={back:started?pause:closeMenu};
 for(let i=1;i<=7;i++){
  const open=i<=prefs.unlocked;
  items+='<button id="chapter'+i+'" class="'+(i===prefs.chapter?'selected':'')+'" '+(open?'':'disabled')+'><i>'+ordinal[i]+'</i><span>'+(open?volumes[i]:'未启')+'</span></button>';
  if(open)handlers['chapter'+i]=()=>begin(i)
 }
 menu(line('永 和 堂　·　七 卷')+'<div class="reels">'+items+'</div>'+sub('旧事　'+count(prefs.notes)+' / 4　　 结局　'+count(prefs.ends)+' / 2')+btn('返回','back'),handlers)
}
function options(){
 menu(head('永和堂','设置')+prefRow()+'<div class="quality"><small id="qualityInfo">'+qualityInfo()+'</small><br>'+'<small id="guardinfo">'+explainGuard()+'</small></div>'+
 text(desktop?'WASD 移动，Shift 奔跑，拖动鼠标环顾。\nE 或左键互动，Esc 暂停，P 切换突脸保护。':'左下摇杆行走，右侧滑动转身。走近物件后，轻点右边出现的动作。\n轻点右侧空处，可以暂停、查看线索。')+btn('返回','back',true),{back:started?pause:closeMenu})
}
function pause(){
 if(!game||loading||mode!=='play'||game.visit)return;
 const s=game;
 menu(head('卷'+ordinal[s.n]+'　'+volumes[s.n],'歇息')+text(hint(s))+
  sub((canSave?'进度记至本卷开头':'本页临时保存')+'　 · 　旧事 '+count(prefs.notes)+' / 4')+
  row(btn('继续','back',true),btn('重玩','restart'),btn('选卷','select'),btn('设置','opt'),btn('离席','leave')),
  {back:closeMenu,restart:()=>begin(s.n),select:selectVolume,opt:options,leave:home})
}
function ending(good){
 mode='ending';prefs.ends|=good?2:1;save();fx(good?'ring':'hum',.37,.78);
 if(loopNode){loopNode.stop();loopNode=null}
 const msg=good?'我把镜头盖扣上了。黑暗里，有人轻轻扣了两下我的手心。\n「小弟，慢点走。这回我跟得上。」\n天亮时，永和堂的旧门槛上，只剩下两双沾着泥的脚印。':
 '我又举起了摄像机。十秒钟后，全村的电视都亮了。\n「小弟，你怎么又告诉他们了？」\n礼簿上，新添了一笔。第十三年，收礼人是我。';
 const extra=good?(prefs.notes===15?'磁带背面浮出母亲的字。「两个人，都到家了。」':''):'再试一次，在电视前把当年的录像还给他们。';
 menu(head('旧事 '+count(prefs.notes)+' / 4　·　结局 '+count(prefs.ends)+' / 2',good?'散席':'留席')+text(msg)+(extra?sub(extra):'')+
 row(btn('重放终卷','again',true),btn('回片名','leave')),{again:()=>begin(7),leave:home})
}
function say(msg,time=3.5){
 if(!game)return;
 game.caption=msg;game.until=game.t+time
}
function stopInput(){
 pad.id=null;pad.x=0;pad.y=0;look=null;keys.clear();$('stick').classList.remove('on');$('knob').style.transform='';
 if(game){game.vx=0;game.vf=0}
}
function adjustPad(x,y){
 const dx=x-pad.cx,dy=pad.cy-y,r=Math.hypot(dx,dy),a=Math.min(1,r/pad.r);
 const p=clamp((a-.095)/.905);
 pad.x=p*dx/Math.max(r,.1);pad.y=p*dy/Math.max(r,.1);
 $('knob').style.transform='translate('+(pad.x*pad.r)+'px,'+(-pad.y*pad.r)+'px)'
}
function releasePad(){
 pad.x=pad.y=0;pad.id=null;
 $('stick').classList.remove('on');$('knob').style.transform=''
}
const surface=$('surface');
function playable(){return game&&started&&!paused&&!loading&&!frozen()&&mode==='play'}
surface.addEventListener('pointerdown',e=>{
 if(!playable()||e.button>0)return;
 const x=e.clientX,y=e.clientY;
 if(e.pointerType!=='mouse'&&x<innerWidth*.39&&y>innerHeight*.35&&pad.id===null){
  const r=$('stick').getBoundingClientRect();
  pad.cx=r.left+r.width/2;pad.cy=r.top+r.height/2;pad.r=r.width*.373;pad.id=e.pointerId;
  $('stick').classList.add('on');adjustPad(x,y)
 }else if(!look){
  look={id:e.pointerId,x,y,total:0,beg:performance.now(),tap:pad.id===null}
 }else return;
 surface.setPointerCapture(e.pointerId);if(ctx&&ctx.state!=='running')audioState()
});
surface.addEventListener('pointermove',e=>{
 if(!playable())return;
 if(e.pointerId===pad.id){adjustPad(e.clientX,e.clientY);return}
 if(!look||look.id!==e.pointerId)return;
 const dx=e.clientX-look.x,dy=e.clientY-look.y;
 look.x=e.clientX;look.y=e.clientY;look.total+=Math.hypot(dx,dy);
 if(look.total>3&&!game.visit&&game.freeze<=0&&game.under===undefined){
  const k=2.25/innerHeight*(game.dv?.63:1);
  game.yaw=wrap(game.yaw+dx*k);
  game.pitch=clamp(game.pitch-dy*k,-1.23,1.23);
  game.snap=0
 }
});
function pointerEnd(e){
 if(pad.id===e.pointerId)releasePad();
 if(look&&look.id===e.pointerId){
  const tap=e.type==='pointerup'&&look.tap&&look.total<8&&performance.now()-look.beg<390;
  look=null;
  if(tap&&playable()&&!game.visit&&game.freeze<=0){
   if(e.pointerType==='mouse'&&choice)use();
   else if(choice&&choice.xy&&Math.hypot(choice.xy[0]-e.clientX,choice.xy[1]-e.clientY)<32)use();
   else if(e.clientX>innerWidth*.38)pause()
  }
 }
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,pointerEnd);
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='KeyP'){$('protect').click();if(playable())say(prefs.guard?'突脸保护已开启':'突脸保护已关闭');return}
 if(e.code==='KeyM'&&playable()){prefs.sound=!prefs.sound;save();enableSound();audioState();return}
 if(e.code==='Tab'&&started&&mode==='play'){e.preventDefault();if(!paused)pause();else if($('restart'))closeMenu();return}
 if(paused&&e.code==='KeyE'&&$('take')){$('take').click();return}
 if(paused&&e.code==='Escape'&&!$('restart')&&$('back')){$('back').click();return}
 if(e.code==='Escape'&&started&&mode==='play'){if(paused&&$('page').querySelector('#restart'))closeMenu();else if(!paused)pause();return}
 if(!playable())return;
 if(['KeyE','KeyF','Space','Enter'].includes(e.code)){use();return}
 keys.add(e.code)
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function suspend(on){
 hiddenPage=on;prevTime=0;stopInput();audioState()
}
window.addEventListener('blur',stopInput);
document.addEventListener('visibilitychange',()=>suspend(document.hidden));
window.addEventListener('pagehide',()=>suspend(true));
window.addEventListener('pageshow',()=>suspend(false));
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
function resize(){
 portrait=innerHeight>=innerWidth;
 stopInput();prevTime=0;
 const d=$('dust');d.width=Math.min(1160,innerWidth);d.height=Math.round(d.width*innerHeight/innerWidth);
 if(engine&&!portrait)engine.size();
 audioState()
}
window.addEventListener('resize',resize);
const paths={
 hand:'M6 14V7a1.45 1.45 0 0 1 2.9 0v5-8a1.45 1.45 0 1 1 2.9 0v8-7a1.45 1.45 0 0 1 2.9 0v7-4a1.45 1.45 0 1 1 2.9 0v7c0 4.2-2.1 6.5-6 6.5H10c-2.8 0-4-1.6-5.4-4l-2.2-4.1c-.9-2.1 1.4-3.2 2.7-1.4L6 14Z',
 eye:'M2 12Q12-2 22 12Q12 26 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0Z',
 dv:'M3 5h12v14H3zM15 10l6-4v12l-6-4M6 8h3',
 read:'M2 5q5-2 10 1q5-3 10-1v14q-5-2-10 1q-5-3-10-1zM12 6v14M5 9l4 1M5 12l4 1',
 spin:'M19 8a8 8 0 1 0 .8 6.5M19 3v5h-5M12 7v10M7 12h10',
 mask:'M3 4q9-3 18 0l-1 9q-2 7-8 9q-6-2-8-9zM6 9q4 0 4 3q-3 1-4-3M18 9q-4 0-4 3q3 1 4-3M9 17q3-3 6 0',
 door:'M4 22V3h16v19M12 3v19M8 11v2m8-2v2',
 down:'M5 10l7 7 7-7M5 5l7 7 7-7M4 21h16'
};
function showHit(hit,s){
 choice=hit;
 $('action').hidden=!hit;
 $('point').hidden=true;
 if(!hit)return;
 const icon=hit.icon||'hand';
 if(activeIcon!==icon){
  $('actIcon').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[icon]+'"/></svg>';activeIcon=icon
 }
 if($('verb').textContent!==hit.label)$('verb').textContent=hit.label;
 if(!hit.at)return;
 let [x,f,y]=hit.at;x-=s.x;f-=s.f;y-=s.eye;
 const cy=Math.cos(s.yaw),sy=Math.sin(s.yaw),cp=Math.cos(s.pitch),sp=Math.sin(s.pitch),d=cy*f+sy*x;
 const depth=cp*d+sp*y;
 if(depth<.12)return;
 const w=innerWidth,k=w/(2*s.tan*depth),px=w*.5+(cy*x-sy*f)*k,py=innerHeight*.5-(cp*y-sp*d)*k;
 const r=$('play').getBoundingClientRect();
 if(px<r.left+16||px>r.right-16||py<r.top+16||py>r.bottom-14||(px>r.right-130&&py<r.top+64)||(py>r.bottom-r.height*.36&&(px<r.left+140||px>r.right-160)))return;
 hit.xy=[px,py];$('point').hidden=false;$('point').style.left=(px-r.left)+'px';$('point').style.top=(py-r.top)+'px'
}
function hud(s){
 const msg=s.t<s.until?s.caption:'';
 if(lastHud!==msg){lastHud=msg;$('subtitle').hidden=!msg;$('subtitle').textContent=msg}
 $('find').hidden=!s.dv;
 if(s.dv)$('focus').style.setProperty('--pct',100*s.focus+'%');
 if($('cue').textContent!==s.cue){$('cue').textContent=s.cue;$('cue').hidden=!s.cue}
 $('stick').hidden=s.under!==undefined;
 showHit(nearby(s),s)
}
const dust=Array.from({length:52},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28]);
let grainClock=-1;
function particles(t){
 if(t-grainClock<.057)return;grainClock=t;
 const c=$('dust'),g=c.getContext('2d'),w=c.width,h=c.height;
 g.clearRect(0,0,w,h);g.fillStyle='#f8e2b6';
 const yaw=game?game.yaw:0;
 for(const [x,y,z,k] of dust){
  g.globalAlpha=.085+.1*z+.048*Math.sin(.62*t+k);
  g.beginPath();g.arc(w*((x+2+t*z*.004-yaw*.13)%1)+12*Math.sin(k+t*.48),h*((y+.014*t*(z+.36))%1),.38+z*.81,0,6.29);g.fill()
 }
}
$('enter').onclick=()=>begin(prefs.chapter);
$('choose').onclick=selectVolume;
$('setup').onclick=options;
$('action').onclick=()=>use();

