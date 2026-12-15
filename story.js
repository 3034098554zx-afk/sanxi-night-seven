'use strict';
const notes=[
 [1.073,-1.854,.869,'翻看礼簿','礼簿夹页','姐姐的名字被划了十二道。姐夫那一栏空着。\n一连十二年，收礼人签的都是母亲的名字。'],
 [-.46,-.72,.48,'查看空凳','留给我的凳子','只有这张凳子朝着门口。凳面下压着我小时候的照片。\n背面写着「坐下，就别再回头」。'],
 [-4.134,4.68,1.04,'调试彩电','第二台彩电','回放比眼前慢了十秒。画面里，我刚从过道走过。\n姐姐从背后走进了右边的耳门。'],
 [0,-5.42,1.45,'看门背','门背的刻痕','我认得这些刻痕。小时候姐姐总用它们量我的身高。\n最上面一道，刻着今年的日期。']
];
const kin=['阿宁','桂兰','月华'],kinOrder=[1,2,0],rhythm=[2,1,3];
const wheels=['轿顶','轿身','轿座'],gongs=[2,3,2,3],stops=[2.64,6.08,10.11,14.37];
const arches=[6.4,13.28,20.25],routes=[-1,1,-1];
function hint(s){
 switch(s.zone){
  case 'hall':return !s.held?'往右前方的彩电走，拿起桌上的摄像机。\n走近时，右手边才会出现动作。':!s.found?'走到两排酒席中间，朝前方戏台举起镜头。\n对准红幕中央的囍字，停稳两秒。':'从中间过道向前走，绕过最后一桌酒席。\n右转，走上石阶，推开亮着灯的耳门。';
  case 'lane':return '沿送亲廊一直往前，到尽头掀帘。\n在廊中回头，举起、放下再举起摄像机，或许能看见她。';
  case '2':return !s.step?'去左前方的桌子旁，翻开蓝皮族谱。':s.step===4?'暗格开了，走到供桌正中取走戏票。':'站在三块牌位前，用镜头辨认名字。\n走到对应牌位旁，依次叩拜外婆桂兰、母亲月华、姐姐阿宁。';
  case '3':return s.step===3?'靠近戏台正中，取走纸面具。':'走到铜轮旁转动它。每只轮子有五档。\n将三层轿影的金点移到中线，会自动扣紧。';
  case '4':return '一声锣走，二声停步、戴面具站好。\n三声停步，戴面具再蹲下。等一声锣再动。';
  case '5':return '向前奔跑，穿过白幡，躲开红幡。\n路线是左、右、左。花轿追上时，从最近一道门继续。';
  case '6':return ['走向左边的书桌，拆开上面的旧红包。','到右边的彩电前播放录像。','走到房间深处，钻到床下。','记住床下的暗号。两下、一下、三下。'][s.step];
  case '7':return ['把录像接到入口右侧的彩电，或去过道举起摄像机。','靠近戏台上的三只木匣，照暗号回敲。\n中间两下，左边一下，右边三下。','回到戏台正中，牵住姐姐的手。'][s.step]
 }
}
function note(i){
 prefs.notes|=1<<i;save();fx('paper',.29,.81);
 menu(head('旧事　'+count(prefs.notes)+' / 4',notes[i][4])+text(notes[i][5])+btn('合上','back',true),{back:closeMenu})
}
function inspectDV(s){
 fx('click',.26,.8);
 menu(line('永 和 堂　·　旧 摄 像 机')+'<img class="detail" alt="礼簿旁的摄像机" src="res/dv.jpg">'+
 text('磁带上，是姐姐的字。「别再拍我。」')+row(btn('拿起','take',true),btn('放回','back')),
 {take:()=>{closeMenu();s.held=true;fx('paper',.29);say('拿着摄像机，走到酒席中间。',4.2)},back:closeMenu})
}
function testament(s){
 s.step=1;fx('paper',.26,.75);
 menu(head('沈氏族谱','三代女眷')+text('外婆桂兰生月华，月华生阿宁。\n由长至幼，依次叩拜。')+btn('合上','back',true),{back:()=>{closeMenu();say('走近供桌，举起摄像机。')}})
}
function aim(s,on){
 s.dv=on;s.focus=0;fx('click',.26,.89);
 if(on&&s.zone!=='lane'){
  const y=(s.n===7?2.29:2.16)-s.eye;
  s.snap=.41;s.targetA=Math.atan2(-s.x,8.75-s.f);s.targetB=Math.atan2(y,Math.hypot(s.x,8.75-s.f));
  say('稳住镜头，对准红幕中央。',2.3)
 }
}
function bad(s,words){
 s.shock=1;fx('veil',.26,.78);say(words,3.8)
}
function bow(s,i){
 if(kinOrder[s.step-1]!==i){
  s.step=1;bad(s,'香火灭了。外婆、母亲、姐姐，依次叩拜。');return
 }
 fx('wood',.47,.72+.12*s.step);s.dip=.51;
 if(++s.step===4){
  s.changed=s.t;s.dv=false;s.shock=.83;fx('thump',.38,.91);
  say('牌位背后，都是我的乳名。供桌下的暗格开了。',4.6)
 }else say('叩拜「'+kin[i]+'」　'+(s.step-1)+' / 3',1.7)
}
function wind(s,i){
 if(s.wheels[i]===2){say('这根杆已经扣住。',1.7);return}
 s.wheels[i]=(s.wheels[i]+1)%5;fx('click',.34,.74+i*.17);
 if(s.wheels[i]===2){
  s.step++;fx('wood',.42,.86+.16*s.step);
  if(s.step===1){s.cross=s.t;fx('thread',.31,.78);say('那道影子，怎么自己走了？')}
  else if(s.step===3){s.changed=s.t;fx('claps',.27,.72);say('空座上响起掌声。有人在中间挂了一张纸面具。',4)}
  else say('第二根也扣紧了。',1.6)
 }else say(wheels[i]+'　·　'+['壹','贰','叁','肆','伍'][s.wheels[i]],1.12)
}
function knock(s,i){
 for(let j=0;j<=i;j++)later(s,.247*j,()=>fx('wood',.51,.96+.09*j));
 s.cool=.32+i*.24;
 if(i+1!==rhythm[s.seq]){
  s.seq=0;bad(s,'听错了。再想想床下的暗号。');return
 }
 if(++s.seq===3){
  s.step=2;s.changed=s.t;fx('ring',.28,.86);say('一只手从红幕下面伸了出来。',4.11)
 }else say('她应了一声。　'+s.seq+' / 3',1.42)
}
function at(s,x,f,r,view=.1){
 const dx=x-s.x,df=f-s.f,d=Math.hypot(dx,df);
 return d<=r&&(d<.48||dx*Math.sin(s.yaw)+df*Math.cos(s.yaw)>view*d)
}
function nearIndex(s,span,f,maxDist){
 let i=-1,best=1e5;
 for(let j=0;j<3;j++){
  const x=span*(j-1),dx=x-s.x,df=f-s.f,d=Math.hypot(dx,df);
  if(!at(s,x,f,maxDist,.04))continue;
  const angle=Math.abs(wrap(Math.atan2(dx,df)-s.yaw));
  const score=d+.63*angle;
  if(score<best){best=score;i=j}
 }
 return i
}
function nearby(s){
 if(s.visit||s.transition||s.freeze>0||!playable())return null;
 const hit=(label,icon,fn,at=null)=>({label,icon,fn,at});
 const take=(label,fn,at=null)=>hit(label,'hand',fn,at);
 const lower=()=>hit('放下镜头','dv',()=>aim(s,false));
 const shoot=()=>hit('举起镜头','dv',()=>aim(s,true));
 const inAisle=()=>Math.abs(s.x)<1.26&&s.f>=-.32&&s.f<6.62&&Math.cos(s.yaw)>.51;
 switch(s.zone){
  case 'hall':{
   if(s.dv)return lower();
   if(!s.held&&at(s,.734,-1.91,1.5,.08))return hit('查看摄像机','eye',()=>inspectDV(s),[.74,-1.91,1.014]);
   if(s.x>3.57&&at(s,4.24,9.32,1.8,-.02))return hit('推开耳门','door',()=>{
    if(s.found)depart(s,'lane','门后有脚步声。');else say('门环冰凉，门缝里没有光。')
   },[4.24,9.32,2.51]);
   if(s.held&&!s.found&&inAisle())return shoot();
   let pick=-1,closest=1.57;
   notes.forEach(([x,f,y],j)=>{
    const d=Math.hypot(x-s.x,f-s.f);
    if(d<closest&&at(s,x,f,j===3?1.3:1.47,.33)){
     closest=d;pick=j
    }
   });
   if(pick>=0){
    const r=notes[pick];return hit(r[3],pick===0?'read':'eye',()=>note(pick),r.slice(0,3))
   }
   break
  }
  case 'lane':
   if(s.dv)return lower();
   if(at(s,0,12.76,1.68,.08))return hit('掀开红帘','hand',()=>depart(s,'2','「回来得正好，该认亲了。」'),[0,12.8,1.55]);
   if(s.f>1.61&&Math.cos(s.yaw)<-.54)return hit('回头取景','dv',()=>{
    aim(s,true);s.echo=Math.min(2,s.echoCount+1);s.echoCount++;
    s.echoPos=s.f-(s.echo===1?Math.min(s.f+1.1,4.58):2.36);
    fx('ring',.27,s.echo===1?.53:.78);say(s.echo===1?'身后还有一个。放下，再看一眼。':'这一次，她离我只有两步。')
   });
   break;
  case '2':{
   if(!s.step&&at(s,-1.92,1.36,1.51,.06))return hit('翻开族谱','read',()=>testament(s),[-1.9,1.35,1.02]);
   if(s.step===4&&at(s,0,3.69,1.55,.0))return take('取走戏票',()=>depart(s,'3','戏票上写着「合影入轿」。'),[0,3.12,.91]);
   const i=nearIndex(s,1.336,4.12,1.97);
   if(s.step>0&&s.step<4&&i>=0){
    if(!s.recognized)return hit('辨认牌位','dv',()=>{s.recognized=true;s.dv=true;fx('click');engine.signAtlas(true);say('按辈分叩拜。先外婆，再母亲，最后姐姐。',4.6)},[(i-1)*1.336,4.05,1.75]);
    return hit('拜'+kin[i],'hand',()=>bow(s,i),[(i-1)*1.336,4.04,1.344])
   }break
  }
  case '3':{
   const i=nearIndex(s,1.301,3.53,1.72);
   if(s.step<3&&i>=0){
    if(s.wheels[i]===2)return hit(wheels[i]+'已合','eye',()=>say('这层已经扣紧。看看其他铜轮。'),[(i-1)*1.301,3.39,1.09]);
    return hit('转动'+wheels[i],'spin',()=>wind(s,i),[(i-1)*1.301,3.39,1.09])
   }
   if(s.step===3&&at(s,0,3.55,1.55,.05))return take('取纸面具',()=>depart(s,'4','二锣掩面，三锣伏身。'),[0,4.15,1.62]);
   break
  }
  case '4':
   if(s.gong>1&&s.step<4&&Math.abs(s.f-stops[s.step])<1.63){
    if(!s.mask)return hit('戴面具','mask',()=>{s.mask=true;fx('paper',.29,.75)});
    if(s.gong===3&&!s.kneel)return hit('蹲下','down',()=>{s.kneel=true;fx('shoe1',.24,.75)})
   }break;
  case '5':
   if(s.step<3&&Math.abs(s.f-arches[s.step])<3.27&&Math.cos(s.yaw)>.3)return hit('辨认白幡','eye',()=>{s.guides=s.t+2;say(routes[s.step]<0?'白幡在左。':'白幡在右。',1.24)});
   break;
  case '6':
   if(!s.step&&at(s,-1.73,.92,1.63,.08))return take('拆旧红包',()=>{s.step=1;fx('paper');say('「告诉伯伯，姐姐藏在哪儿？」\n去右边的电视看看。',4.56)},[-1.733,.92,1.1]);
   if(s.step===1&&at(s,1.872,3.62,1.89,.05))return hit('播放录像','dv',()=>{
    s.step=2;fx('tap',.34,.66);startVisit(s);
    say('「我知道，她躲在戏台下面！」',4.2)
   },[1.831,3.142,1.193]);
   if(s.step===2&&at(s,0,5.19,1.62,.02))return hit('藏进床下','down',()=>{
    s.step=3;s.under=0;s.before=[s.x,s.f,s.yaw,s.pitch];stopInput();fx('paper',.36,.59);say('「这次别出声。听好，记住这几下。」',3.24);
    const beats=[1.62,2.061,3.351,4.658,5.121,5.57];
    beats.forEach((v,i)=>later(s,v,()=>{fx('wood',.54,i===2?1.024:.86);s.cue=['●','● ●','● ●　●','● ●　●　●','● ●　●　● ●','● ●　●　● ● ●'][i]}));
    later(s,5.96,()=>say('两下，一下，三下。小时候的暗号。',8))
   },[0,5.14,.58]);
   if(s.step===3&&s.under>5.95)return hit('我记住了','hand',()=>depart(s,'7','这次，不再告诉他们。'));
   break;
  case '7':{
   if(s.dv)return lower();
   if(!s.step){
    if(at(s,1.43,-1.05,1.97,.04))return hit('接入录像','dv',()=>{
     s.step=1;s.changed=s.t;fx('tap',.34,.64);say('他们都在看电视。去戏台前，回敲暗号。',4.44)
    },[1.55,-.92,1.24]);
    if(inAisle())return shoot()
   }
   if(s.step===1){
    const i=nearIndex(s,1.484,7.89,1.92);
    if(i>=0)return hit(['敲一下','敲两下','敲三下'][i],'hand',()=>knock(s,i),[(i-1)*1.484,7.62,1.66])
   }
   if(s.step===2&&at(s,0,7.65,1.4,.03))return take('牵住姐姐',()=>ending(true),[.12,7.71,1.08]);
   break
  }
 }
 return null
}
function use(){
 if(!playable()||game.cool>0)return;
 const a=nearby(game);
 if(!a||!choice||choice.label!==a.label)return;
 game.cool=.159;enableSound();a.fn();if(playable())hud(game)
}


