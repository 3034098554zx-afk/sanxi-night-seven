'use strict';
// Y is up. A positive forward distance points down the -Z axis in the original scenes.
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=(a,b,x)=>{let s=clamp((x-a)/(b-a));return s*s*(3-2*s)};
const resource=name=>'res/'+name;
async function readFile(path){
 const resp=await fetch(path);
 if(!resp.ok)throw Error(path);
 return resp.arrayBuffer()
}
const readData=async name=>JSON.parse(new TextDecoder().decode(await readFile(resource(name+'.json'))));
function picture(id){
 return new Promise((res,rej)=>{let i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error(id));i.src=resource(id)})
}
const vertexSource='#version 300 es\n'+V_SOURCE;
const pixelSource='#version 300 es\n'+F_SOURCE;
class Theatre{
 constructor(canvas){
  this.canvas=canvas;
  const gl=this.g=canvas.getContext('webgl2',{alpha:false,antialias:false,stencil:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2');
  this.cells=new Map();this.meshes=new Map();this.tex={};this.entities={};
  this.hd=typeof prefs==='undefined'||prefs.hd;
  this.ratio=this.hd?2:1.25;
  this.af=gl.getExtension('EXT_texture_filter_anisotropic');this.frames=0;
  const compile=(type,src)=>{
   let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh
  };
  const prog=this.program=gl.createProgram();
  for(let [k,s] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,pixelSource]])gl.attachShader(prog,compile(k,s));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  this.u={};
  for(let id of ['eye','ax','ay','az','invT','atmos','vibe','anim','lamp','hue','cone','env','res','paperA','paperB','paperC','albedo','normalTex','grain','movie','signs','shadows','materials','cycle','pool','metal','upper','depthLight','roughTex','keyMatrix','keyLamp','keyColor','high'])this.u[id]=gl.getUniformLocation(prog,id);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  this.lightData=Array.from({length:3},()=>new Float32Array(12*4));
  this.primitives();this.post=lensPass(this);
 }
 size(){
  const w=innerWidth,h=innerHeight,scale=this.hd?Math.min(2,1920/w,1080/h):Math.min(this.ratio,1200/w,675/h);
  this.canvas.width=Math.round(w*scale);this.canvas.height=Math.round(h*scale);this.g.viewport(0,0,this.canvas.width,this.canvas.height)
 }
 texture(name,target){
  const g=this.g;
  if(!this.tex[name]){
   const unit=Object.keys(this.tex).length;this.tex[name]=[unit,g.createTexture()];
   g.uniform1i(this.u[name],unit)
  }
  const [u,t]=this.tex[name];g.activeTexture(g.TEXTURE0+u);g.bindTexture(target,t)
 }
 setImage(name,img,repeat=false,mip=true){
  const g=this.g,t=g.TEXTURE_2D;this.texture(name,t);
  g.texImage2D(t,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
  g.texParameteri(t,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(t,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texParameteri(t,g.TEXTURE_WRAP_T,repeat?g.REPEAT:g.CLAMP_TO_EDGE);g.texParameteri(t,g.TEXTURE_WRAP_S,repeat?g.REPEAT:g.CLAMP_TO_EDGE);
  if(mip)g.generateMipmap(t)
 }
 async init(){
  const g=this.g,meta=this.meta=await readData('assets');
  this.texture('materials',g.TEXTURE_2D);
  const v=new Float32Array(256*12);
  meta.palette.forEach((m,i)=>{if(m)for(let k=0;k<3;k++)v.set(m.slice(k*4,k*4+4),4*(i+256*k))});
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,256,3,0,g.RGBA,g.FLOAT,v);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
  const tasks=[],t=g.TEXTURE_2D_ARRAY;
  // Allocate textures first. Limit concurrent image decoding on mobile browsers.
  for(const [key,suffix,side,format,channels] of [
   ['albedo','diff',1536,g.RGBA8,g.RGBA],['normalTex','nor',1024,g.RG8,g.RG],['roughTex','rough',768,g.R8,g.RED]
  ]){
   this.texture(key,t);g.texStorage3D(t,1+Math.floor(Math.log2(side)),format,side,side,meta.maps.length);
   g.texParameteri(t,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(t,g.TEXTURE_MAG_FILTER,g.LINEAR);
   if(this.af&&key==='albedo')g.texParameterf(t,this.af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(this.af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   meta.maps.forEach((map,idx)=>tasks.push(async()=>{
    const image=await picture(map+'_'+suffix+'.jpg');
    this.texture(key,t);
    if(image.naturalWidth!==side||image.naturalHeight!==side)throw Error(map);
    g.texSubImage3D(t,0,0,0,idx,side,side,1,channels,g.UNSIGNED_BYTE,image);
   }))
  }
  const flat=g.TEXTURE_2D;
  for(const [id,path] of [['paperA','paper1.jpg'],['paperB','paper2.jpg'],['paperC','paper3.jpg'],['movie','reel.jpg'],['grain','patina.png']]){
   this.texture(id,flat);
   tasks.push(async()=>{const im=await picture(path);if(id==='movie')this.tape=im;this.setImage(id,im,id==='grain')})
  }
  for(const [name,side] of [['pool',512],['metal',640],['upper',384]]){
   this.texture(name,flat);
   tasks.push(async()=>{
    const bytes=await readFile(resource(name+'.bin'));
    this.texture(name,flat);
    const levels=1+Math.floor(Math.log2(side));
    g.texStorage2D(flat,levels,g.RGB9_E5,side,side/2);
    let pos=0;
    for(let k=0;k<levels;k++){
     const w=Math.max(1,side>>k),h=Math.max(1,side>>(k+1));
     g.texSubImage2D(flat,k,0,0,w,h,g.RGB,g.UNSIGNED_INT_5_9_9_9_REV,new Uint32Array(bytes,pos,w*h));pos+=4*w*h
    }
    if(pos!==bytes.byteLength)throw Error(name);
    g.texParameteri(flat,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(flat,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(flat,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
   })
  }
  const run=async()=>{while(tasks.length)await tasks.shift()()};
  await Promise.all([run(),run(),run()]);
  for(const key of ['albedo','normalTex','roughTex']){this.texture(key,t);g.generateMipmap(t)}
  this.sections={};this.size()
 }
 async library(which){
  if(this[which+'Loaded'])return;
  const [files,index,groups]=this.meta[which];
  Object.assign(this.sections,groups);
  let ix=0;
  const run=async()=>{
   while(ix<files.length){
    const j=ix++,buffer=await readFile(resource(files[j]));
    for(const [key,row] of Object.entries(index)){
     const [offset,n,count,small]=row;
     if(row[10]!==j)continue;
     const bytes=new Uint8Array(buffer,offset,n*16);
     const indices=new Uint16Array(buffer,offset+n*16,count);
     this.make(key,bytes,indices,row.slice(4,10))
    }
   }
  };
  await Promise.all([run(),run()]);
  this[which+'Loaded']=true
 }


 make(id,bytes,indices,bounds=[-.5,-.5,-.5,.5,.5,.5]){
  const g=this.g,vao=g.createVertexArray();
  const vb=g.createBuffer(),ib=g.createBuffer(),instance=g.createBuffer();
  g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,bytes,g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices,g.STATIC_DRAW);
  const attr=(i,n,t,norm,stride,offset)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,t,norm,stride,offset)};
  attr(0,3,g.SHORT,false,16,0);attr(1,2,g.UNSIGNED_BYTE,false,16,6);attr(2,3,g.BYTE,true,16,8);attr(3,2,g.UNSIGNED_SHORT,true,16,12);
  g.bindBuffer(g.ARRAY_BUFFER,instance);
  for(let j=0;j<4;j++){attr(4+j,4,g.FLOAT,false,64,j*16);g.vertexAttribDivisor(4+j,1)}
  g.bindVertexArray(null);
  this.meshes.set(id,{vao,instance,count:indices.length,type:indices.BYTES_PER_ELEMENT===2?g.UNSIGNED_SHORT:g.UNSIGNED_INT,bounds})
 }
 primitives(){
  let v=[],i=[];
  const add=(p,n,uv=[0,0])=>{
   let a=new ArrayBuffer(16),d=new DataView(a);
   for(let j=0;j<3;j++){d.setInt16(j*2,Math.round(p[j]*2048),true);d.setInt8(8+j,Math.round(n[j]*127))}
   for(let j=0;j<2;j++)d.setUint16(12+2*j,Math.round(uv[j]*65535),true);
   v.push(...new Uint8Array(a));return v.length/16-1
  };
  const save=id=>{this.make(id,new Uint8Array(v),new Uint16Array(i));v=[];i=[]};
  function quad(axis,side){
   let count=v.length/16;
   for(const [a,b]of [[0,0],[1,0],[1,1],[0,1]]){
    const p=[0,0,0],n=[0,0,0];n[axis]=side;p[axis]=side*.5;p[(axis+1)%3]=a-.5;p[(axis+2)%3]=.5-b;add(p,n,[a,b])
   }
   i.push(count,count+1,count+2,count,count+2,count+3)
  }
  for(let axis=0;axis<3;axis++)for(let side of [-1,1])quad(axis,side);
  save('b');
  for(let [u,z]of [[0,0],[1,0],[1,1],[0,1]])add([u-.5,.5-z,0],[0,0,1],[u,z]);
  i.push(0,1,2,2,3,0);save('label');
  for(const taper of [100,25,91,96]){
   const m=taper===100?12:7;
   const top=taper*.005,bot=.5;
   let ca=add([0,-.5,0],[0,-1,0]),cb=add([0,.5,0],[0,1,0]);
   for(let j=0;j<=m;j++){
    let a=j/m*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    let k=add([c*bot,-.5,s*bot],[c,bot-top,s]);
    add([c*top,.5,s*top],[c,bot-top,s]);
    add([c*bot,-.5,s*bot],[0,-1,0]);add([c*top,.5,s*top],[0,1,0]);
    if(j)i.push(k-4,k-3,k,k,k-3,k+1,ca,k+2,k-2,cb,k-1,k+3)
   }
   save('c'+taper)
  }
  for(let b=0;b<=8;b++)for(let a=0;a<=12;a++){
   const u=a*Math.PI/6,h=b*Math.PI/8;
   const n=[Math.cos(u)*Math.sin(h),Math.cos(h),Math.sin(u)*Math.sin(h)];
   const k=add(n.map(f=>f*.5),n);
   if(a*b)i.push(k-14,k-13,k,k,k-1,k-14)
  }save('s')
 }
 async load(name){
  if(!this.cells.has(name))this.cells.set(name,await readData('s'+name));return this.cells.get(name)
 }
 async room(code){
  const isHall=code==='hall'||code==='7';
  const ids=code==='7'?['hall','7']:[code];
  const scenes=await Promise.all(ids.map(k=>this.load(k)));
  if(isHall)await this.library('main');
  if(code!=='hall')await this.library('reuse');
  this.scene=scenes[scenes.length-1];
  this.pivots=Object.assign({},...scenes.map(s=>s.pivots));
  this.sources=scenes.flatMap(s=>s.lights);
  this.code=code;
  this.setImage('movie',this.tape);
  const objs=scenes.flatMap(s=>s.instances);
  if(code==='lane'||code==='6'){
   for(let j=0;j<2;j++){
    let token='visit'+j;this.pivots[token]=[0,0,0];
    objs.push(['p'+((code==='lane'?0:4)+10*j),-1,token,1,0,0,0,1,0,0,0,1,0,0,0])
   }
  }
  this.entities={};this.labels=scenes.flatMap(s=>s.labels);
  this.signAtlas(false);
  const c=document.createElement('canvas');c.width=256;c.height=512;
  const pen=c.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,256,512);
  function shadow(x,f,w,d){
   pen.save();pen.translate(128+16*x,16*(f+6));pen.scale(w*16,d*16);
   const paint=pen.createRadialGradient(0,0,.08,0,0,1.36);
   paint.addColorStop(0,'#000000df');paint.addColorStop(.6,'#000000a4');paint.addColorStop(1,'#00000000');
   pen.fillStyle=paint;pen.fillRect(-1.4,-1.4,2.8,2.8);pen.restore()
  }
  for(const scene of scenes){
   for(const a of scene.walls){
    if(a.length===3)shadow(a[0],a[1],a[2],a[2]);
    else shadow((a[0]+a[2])/2,(a[1]+a[3])/2,(a[2]-a[0])*.52,(a[3]-a[1])*.58)
   }
   for(const o of scene.instances)if(/^p[0-5]$/.test(o[0])&&!o[2].startsWith('memory'))shadow(o[12],-o[14],.443,.454)
  }
  this.setImage('shadows',c,false,false);
  const group=new Map();
  const unpacked=[];
  for(const ob of objs){
   const parts=this.sections[ob[0]];
   if(parts&&parts.length>1){for(const key of parts)unpacked.push([key,...ob.slice(1)])}
   else unpacked.push(ob)
  }
  for(let ob of unpacked.concat(this.letterboxes)){
   let [id,style,bone,...a]=ob;
   if(!this.meshes.has(id))throw Error('mesh '+id);
   if(!group.has(id))group.set(id,[]);
   let transform=new Float32Array([a[0],a[1],a[2],style,a[3],a[4],a[5],0,a[6],a[7],a[8],0,a[9],a[10],a[11],0]);
   group.get(id).push({bone,transform})
  }
  this.draws=[];
  for(let [key,records] of group){
   const m=this.meshes.get(key);const gl=this.g;
   const data=new Float32Array(records.length*16);
   let dyn=[];
   const permanent=/^h(0|6|7|8|9|2[0-7])(_|$)/.test(key);
   const bb=m.bounds;
   const box=permanent?[(bb[0]+bb[3])*.5,(bb[1]+bb[4])*.5,(bb[2]+bb[5])*.5,Math.hypot(bb[3]-bb[0],bb[4]-bb[1],bb[5]-bb[2])*.5+.06]:null;
   for(const r of records)if(r.bone&&!permanent){
    if(!this.entities[r.bone])this.entities[r.bone]={p:this.pivots[r.bone],hide:false,x:0,y:0,z:0,yaw:0,pitch:0,roll:0};
    r.anim=this.entities[r.bone];dyn.push(r)
   }
   const fixed=records.filter(x=>!x.anim);
   fixed.forEach((r,i)=>data.set(r.transform,i*16));
   let count=fixed.length;
   gl.bindBuffer(gl.ARRAY_BUFFER,m.instance);
   gl.bufferData(gl.ARRAY_BUFFER,data,dyn.length?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
   this.draws.push({key,m,data,count,dyn,box,live:count})
  }
  if(!this.depthPass)this.depthPass=shadowPass(this);
  this.depthPass.invalidate();
  this.draws.sort((a,b)=>(a.key==='label'?1:0)-(b.key==='label'?1:0));
  this.size()
 }
 signAtlas(reveal){
  const can=document.createElement('canvas');can.width=can.height=2048;
  const c=can.getContext('2d');c.textAlign='center';c.textBaseline='middle';
  const groups=new Map(),rows=this.letterboxes=[];
  for(const [str,size,rgb,bone,...t] of this.labels){
   const word=!reveal&&bone.startsWith('tablet')?'沈\n氏':str;
   const hash=str+rgb+bone.replace(/\d/g,'');
   let idx=groups.get(hash);
   const lines=word.split('\n'),w=Math.max(...lines.map(s=>s.length)),h=lines.length;
   if(idx==null){
    idx=groups.size;groups.set(hash,idx);
    const x=128*(idx%16)+64,y=128*(idx>>4)+64;
    c.fillStyle='rgb('+rgb.map(k=>Math.round(k*255)).join(',')+')';
    c.save();c.translate(x,y);c.scale(1/w,1/h);
    c.font='bold 107px "STKaiti",KaiTi,"SimSun",serif';
    lines.forEach((l,i)=>c.fillText(l,0,(i-(h-1)*.5)*126,125*w));c.restore()
   }
   for(let i=0;i<3;i++){t[i]*=size*w*1.12;t[i+3]*=size*h*1.12}
   rows.push(['label',65536+idx,bone,...t])
  }
  this.setImage('signs',can)
 }
 transform(dst,k,org,anim){
  if(!anim){dst.set(org,k);return}
  const p=anim.p,cy=Math.cos(anim.yaw),sy=Math.sin(anim.yaw),cx=Math.cos(anim.pitch),sx=Math.sin(anim.pitch),cr=Math.cos(anim.roll),sr=Math.sin(anim.roll);
  for(let j=0;j<16;j+=4){
   const move=j===12;
   let x=org[j]-(move?p[0]:0),y=org[j+1]-(move?p[1]:0),z=org[j+2]-(move?p[2]:0);
   let a=x*cr-y*sr,b=x*sr+y*cr,c=b*sx+z*cx;
   dst[k+j]=cy*a+sy*c+(move?p[0]+anim.x:0);
   dst[k+j+1]=b*cx-z*sx+(move?p[1]+anim.y:0);
   dst[k+j+2]=-sy*a+cy*c+(move?p[2]+anim.z:0);
   dst[k+j+3]=org[j+3]
  }
 }
 lights(s){
  const [l,h,c]=this.lightData;
  const list=[];
  for(const a of this.sources){
   const [x,y,z,r,r1,g1,b1,power,dx,dy,dz,co,id]=a;
   let f=power;
   if(this.code==='hall'||this.code==='7'){
    if(co>-.9)f*=.39;
    if(y>5&&power>=8)continue
   }
   if(id==='back_lamp'&&!s.echo)continue;
   if(id==='project'&&!s.dv)continue;
   if(id==='door')f=s.found?3.9:0;
   if(id.startsWith('flame')&&s.f>4.7&&!s.vanish)f*=.095;
   if(f<.015)continue;
   const dist=(x-s.x)**2+(y-s.eye)**2+(z+s.f)**2;
   const w=f*(.4+.14*r)/(1.75+dist);
   list.push([w,x,y,z,r,r1*f,g1*f,b1*f,dx,dy,dz,co])
  }
  if(s.visit)list.push([8,s.x,s.eye+.075,-s.f,1.26,.189,.142,.1,0,0,0,-2]);
  if(this.code==='4')list.push([3,0,3.3,-s.f-5,7,3.5,1.45,.55,0,0,0,-2]);
  if(this.code==='5')list.push([2,0,2.1,-s.pursuit-2.1,5,3.1,.22,.07,0,0,0,-2]);
  if(this.code==='lane'&&s.echo)list.push([2,0,2.1,-s.f+1.7,4,1.5,.65,.23,0,0,0,-2]);
  if(s.found&&this.code==='hall')list.push([1,4.24,2.6,-8.7,4.4,3.6,1.68,.48,0,0,0,-2]);
  if(this.code==='hall'||this.code==='7'){
   list.push([1.8,1.46,1.34,.22,2.75,.27,.40,.54,0,0,0,-2],
    [1.7,-1.84,1.07,1.82,2.48,.69,.286,.102,0,0,0,-2],
    [1.72,.1,3.17,-7.94,4.4,1.34,.285,.162,0,0,0,-2]);
  }
  list.sort((a,b)=>b[0]-a[0]);
  l.fill(0);h.fill(0);c.fill(0);
  for(let i=0;i<Math.min(12,list.length);i++){
   let a=list[i];l.set(a.slice(1,5),i*4);h.set([...a.slice(5,8),1],i*4);c.set(a.slice(8,12),i*4)
  }
  const g=this.g;g.uniform4fv(this.u.lamp,l);g.uniform4fv(this.u.hue,h);g.uniform4fv(this.u.cone,c)
 }
 draw(s){
  const g=this.g,u=this.u,sy=Math.sin(s.yaw),cy=Math.cos(s.yaw),sp=Math.sin(s.pitch),cp=Math.cos(s.pitch);
  const view=[sy*cp,sp,-cy*cp],xaxis=[cy,0,sy],up=[-sy*sp,cp,cy*sp];
  const w=this.canvas.width,h=this.canvas.height;
  const tx=clamp(.49*w/h,.81,1.2)*(s.dv?.72:1),ty=tx*h/w;
  s.tan=tx;
  const mist=this.code==='4'||this.code==='5';
  const fog=this.code==='5'?[.048,.089,.104]:mist?[.087,.091,.132]:[.048,.045,.054];
  const density=this.code==='5'?.073:mist?.057:this.code==='lane'?.046:.02;
  const eye=[s.x,s.eye,-s.f];
  for(const d of this.draws){
   if(!d.dyn.length)continue;
   let n=d.count;
   for(const row of d.dyn){
    if(!row.anim.hide){this.transform(d.data,n*16,row.transform,row.anim);n++}
   }
   if(n>d.count){
    g.bindBuffer(g.ARRAY_BUFFER,d.m.instance);
    g.bufferSubData(g.ARRAY_BUFFER,64*d.count,d.data,16*d.count,16*(n-d.count))
   }
   d.live=n
  }
  this.depthPass.render(s,this.draws);
  g.uniform1f(u.high,this.hd?1:0);
  if(this.post)this.post.begin();g.clearColor(...fog,110/255);g.clear(g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
  g.uniform3f(u.eye,s.x,s.eye,-s.f);g.uniform3fv(u.ax,xaxis);g.uniform3fv(u.ay,up);g.uniform3fv(u.az,view);
  g.uniform2f(u.invT,1/tx,1/ty);g.uniform2f(u.res,w,h);
  g.uniform4f(u.atmos,...fog,density);g.uniform4f(u.vibe,s.t,s.dv?1:0,s.shock,s.found?1:0);
  g.uniform4f(u.anim,s.brightness,s.n,s.mask?1:0,s.vanish?1:0);
  this.lights(s);
  let tri=0;
  for(const d of this.draws){
   if(!d.live)continue;
   if(d.box&&!visibleBox(d.box,eye,xaxis,up,view,tx,ty))continue;
   const m=d.m;
   if(d.key.startsWith('h1')&&d.key.length===4&&d.live===1){
    const a=d.data;
    if(!visibleBox([a[12],a[13],a[14],.54],eye,xaxis,up,view,tx,ty))continue
   }
   g.bindVertexArray(m.vao);g.drawElementsInstanced(g.TRIANGLES,m.count,m.type,0,d.live);tri+=m.count*d.live/3
  }
  this.visibleTriangles=tri;
  g.bindVertexArray(null);if(this.post)this.post.finish(s,view,xaxis,up,tx,ty);this.frames++
 }
}



// One bounded color/depth pair for contact shading and optical glow.
function lensPass(engine){
 const g=engine.g;
 const vs=`#version 300 es
 out vec2 uv;
 void main(){ vec2 u=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=u;gl_Position=vec4(u*2.-1.,0.,1.);}`;
 const fs=`#version 300 es
 precision highp float;
 precision highp sampler2D;
 in vec2 uv;
 uniform sampler2D sceneColor,sceneDepth;
 uniform vec2 texel,tanFov;
 uniform vec3 upView;
 uniform float high;
 out vec4 finish;
 float zAt(vec2 pt){return .03502/(1.00057-textureLod(sceneDepth,pt,0.).r);}
 float contact(float t){return smoothstep(.021,.154,t)*(1.-smoothstep(.2,.88,t));}
 const vec3 curve=vec3(.283,.625,.092);
 const float neutral=110./255.;
 vec3 reflections(vec3 rgb,float d,float wet){
  vec3 P=vec3((uv*2.-1.)*tanFov,1.)*d;
  vec3 dir=normalize(P);
  vec2 ripple=vec2(sin(dot(P,vec3(16.3,-72.,11.))),sin(dot(P,vec3(3.,37.,39.))));
  vec3 R=reflect(dir,normalize(upView+vec3(ripple*.005,0.)));
  float dist=.061,atten=wet*(.12+.31*pow(1.-abs(dot(dir,upView)),3.));
  for(int i=0;i<15;i++){
   vec3 point=P+dist*R;
   if(point.z<.05)break;
   vec2 lookup=.5+.5*point.xy/(point.z*tanFov);
   vec2 edges=min(lookup,1.-lookup);
   float margin=min(edges.x,edges.y);
   if(margin<.001)break;
   float gap=point.z-zAt(lookup);
   if(gap>.0&&gap<.09+dist*.29){
    float lo=dist*.74,hi=dist;
    for(int j=0;j<3;j++){
     float mid=.5*(lo+hi);
     vec3 pc=P+mid*R;
     vec2 pu=.5+.5*pc.xy/(pc.z*tanFov);
     if(pc.z>zAt(pu)){hi=mid;lookup=pu;}else lo=mid;
    }
    vec4 other=textureLod(sceneColor,lookup,1.1+(1.-wet)*1.84+dist*.125);
    if(other.a>=neutral-.018){
     float w=smoothstep(.0,.109,margin)*atten*(1.-smoothstep(6.,14.,dist));
     rgb+=w*max(vec3(.0),other.rgb-rgb*.63);
    }
    break;
   }
   dist=dist*1.36+.026;
  }
  return rgb;
 }
 void main(){
  vec4 center=textureLod(sceneColor,uv,0.);
  float d=zAt(uv),ao=0.;
  vec3 rgb=center.rgb;
  vec2 side=vec2(texel.x,0.);
  mat2 rot=mat2(.7071,.7071,-.7071,.7071);
  float size=clamp(.136/(texel.y*d),3.,22.);
  float lum=dot(rgb,curve),dark=lum,bright=lum;
  vec3 avg=vec3(0.);
  for(int j=0;j<4;j++){
   vec2 a=side*size;
   float z1=d-zAt(uv+a),z2=d-zAt(uv-a);
   ao+=max(contact(z1),contact(z2))*smoothstep(.012,.16,z1+z2);
   vec3 c1=textureLod(sceneColor,uv+side,0.).rgb,c2=textureLod(sceneColor,uv-side,0.).rgb;
   avg+=c1+c2;
   float l1=dot(curve,c1),l2=dot(curve,c2);
   bright=max(bright,max(l1,l2));dark=min(dark,min(l1,l2));
   side=rot*side;
  }
  rgb=mix(rgb,avg*.125,.02+.26*smoothstep(.065,.36,bright-dark));
  rgb*=max(.55,1.-.162*ao);
  if(high>.5&&center.a<neutral-.035&&d<15.)rgb=reflections(rgb,d,(neutral-center.a)/neutral);
  float lod=clamp(log2(1./(texel.y*610.)),0.,1.);
  vec4 s1=textureLod(sceneColor,uv,2.64+lod);
  vec4 s2=textureLod(sceneColor,uv,4.06+lod);
  vec4 s3=textureLod(sceneColor,uv,5.297+lod);
  vec4 s4=textureLod(sceneColor,uv,6.26+lod);
  vec4 hot=max(vec4(s1.a,s2.a,s3.a,s4.a)-neutral,vec4(0.));
  float gleam=dot(hot,vec4(.24,1.14,2.71,3.5));
  rgb+=vec3(1.,.724,.419)*min(gleam,.78);
  rgb+=max(vec3(.0),s2.rgb-.33)*.126+max(vec3(.0),s3.rgb-.25)*.099;
  rgb=rgb*(1.095-.087*rgb)+vec3(.001,.001,.003);
  rgb=mix(rgb,vec3(dot(rgb,curve)),.056);
  finish=vec4(rgb,1.);
 }
`;
 let color,depth,fb,w=0,h=0;
 const p=g.createProgram();
 for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
  const t=g.createShader(type);g.shaderSource(t,src);g.compileShader(t);
  if(!g.getShaderParameter(t,g.COMPILE_STATUS)){console.warn(g.getShaderInfoLog(t));return null;}
  g.attachShader(p,t)
 }
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))return null;
 g.useProgram(p);
 g.uniform1i(g.getUniformLocation(p,'sceneColor'),16);g.uniform1i(g.getUniformLocation(p,'sceneDepth'),17);
 const loc=t=>g.getUniformLocation(p,t);
 const texel=loc('texel'),cameraUp=loc('upView'),tangent=loc('tanFov'),level=loc('high');
 g.useProgram(engine.program);
 function attach(unit,format,filter,slot){
  const t=g.createTexture();g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t);
  for(const a of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,a,filter);
  for(const a of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,a,g.CLAMP_TO_EDGE);
  const count=unit===16?1+Math.floor(Math.log2(Math.max(w,h))):1;
   if(unit===16)g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
   g.texStorage2D(g.TEXTURE_2D,count,format,w,h);
  g.framebufferTexture2D(g.FRAMEBUFFER,slot,g.TEXTURE_2D,t,0);return t
 }
 return {
  begin(){
   if(w!==g.canvas.width||h!==g.canvas.height){
    if(fb){g.deleteFramebuffer(fb);g.deleteTexture(color);g.deleteTexture(depth)}
    fb=g.createFramebuffer();w=g.canvas.width;h=g.canvas.height;
    g.bindFramebuffer(g.FRAMEBUFFER,fb);
    color=attach(16,g.RGBA8,g.LINEAR,g.COLOR_ATTACHMENT0);
    depth=attach(17,g.DEPTH_COMPONENT24,g.NEAREST,g.DEPTH_ATTACHMENT);
    if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
     g.bindFramebuffer(g.FRAMEBUFFER,null);engine.post=null;return
    }
   }
   g.bindFramebuffer(g.FRAMEBUFFER,fb)
  },
  finish(s,view,xaxis,up,tx,ty){
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(p);g.disable(g.DEPTH_TEST);
   g.activeTexture(g.TEXTURE0+16);
   g.bindTexture(g.TEXTURE_2D,color);g.generateMipmap(g.TEXTURE_2D);
   g.uniform2f(tangent,tx,ty);g.uniform3f(cameraUp,xaxis[1],up[1],view[1]);
   g.uniform1f(level,engine.hd?1:0);
   g.uniform2f(texel,1/w,1/h);g.drawArrays(g.TRIANGLES,0,3);
   g.enable(g.DEPTH_TEST);g.useProgram(engine.program)
  }
 }
}

// Lights in the original room coordinate system. Each entry holds source, target, cone and flux.
function keyLights(code){
 const hall=[
  [1.16,3.24,2.45, .6,.6,1.07,47, 3.3,1.85,.91],
  [-.68,3.22,1.82, -2.14,1.15,.26,47, 2.19,1.01,.47],
  [-2.58,6.93,-4.11, .79,.03,-3.76,32, 8.62,13.9,20.6],
  [1.08,3.84,-5.72, 0,2.46,-8.66,56, 4.25,1.82,.67]];
 const setups={
  lane:[
   [-.36,2.69,-.45, .42,1.42,-2.12,59, .85,1.19,1.78],
   [.6,2.78,-4.5, -.9,.51,-4.15,50,1.86,.96,.41],
   [.53,2.72,-6.23, -.28,.1,-8.19,52,1.15,2.03,3.17],
   [-.26,2.66,-9.62, .03,1.31,-12.15,56,2.48,.91,.36]],
  2:[
   [-1.94,2.83,-.61,-1.78,.95,-1.47,43,1.85,1.02,.45],
   [.35,4.24,-2.27, .32,1.65,-4.58,54,3.44,2.5,1.41],
   [-1.76,3.88,-4.43, 1.28,.03,-.16,42,2.95,3.92,5.55],
   [1.4,3.76,-4.73, 0,2.5,-6.56,59,1.64,.51,.15]],
  3:[
   [0,4.48,-1.41,0,.63,-3.84,48,2.75,1.49,.63],
   [2.64,3.84,-3.94,.2,1.48,-4.2,56,2.31,.67,.21],
   [-1.85,4.15,-3.32,1.48,0,.16,37,1.68,2.25,3.47],
   [0,3.68,-5.67,.11,1.2,-3.9,55,2.13,.849,.29]],
  4:[
   [-1.75,7.09,-2.35,.64,.08,-3.69,46,10.12,13.92,21.47],
   [1.98,5.32,-6.21,-1.04,.8,-7.16,51,7.28,2.18,.96],
   [-1.46,7.67,-10.98,.38,.03,-12.9,43,11.04,16.12,23.87],
   [1.93,5.95,-15.72,-1.08,1,-17.32,55,9.33,3.09,.86]],
  5:[
   [-2.82,6.13,-4.38,1.31,.17,-5.73,41,6.73,12.37,13.48],
   [2.54,6.84,-10.54,-1.01,0,-12.56,49,6.71,11.25,14.27],
   [-2.54,6.18,-17.57,1.21,0,-19.55,48,5.96,11.37,12.19],
   [1.31,5.92,-23.82,.24,1.86,-26.78,52,8.98,3.41,1.46]],
  6:[
   [-2.02,2.13,-.68,-1.78,1.06,-1.03,52,1.05,.57,.19],
   [1.98,3.03,-3.56,.84,.38,-1.65,44,.72,1.13,1.67],
   [-.76,3.41,-4.28,.69,.47,-3.3,62,1.61,.55,.25],
   [.7,1.81,-4.17,0,.34,-6.02,44,1.08,.46,.16]]
 };
 return setups[code]||hall
}
function shadowPass(renderer){
 const g=renderer.g;
 const vertex=`#version 300 es
 precision highp float;
 layout(location=0)in vec3 point;
 layout(location=1)in vec2 ref;
 layout(location=4)in vec4 x;
 layout(location=5)in vec4 y;
 layout(location=6)in vec4 z;
 layout(location=7)in vec4 o;
 uniform mat4 lightMatrix;
 void main(){
  vec3 p=mat3(x.xyz,y.xyz,z.xyz)*(point/2048.)+o.xyz;
  gl_Position=lightMatrix*vec4(p,1.);
 }`;
 const fragment=`#version 300 es
 precision highp float;
 void main(){}`;
 const prog=g.createProgram();
 for(let [type,src] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]]){
  const q=g.createShader(type);g.shaderSource(q,src);g.compileShader(q);
  if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(q));g.attachShader(prog,q)
 }
 g.linkProgram(prog);
 if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));
 const matrix=g.getUniformLocation(prog,'lightMatrix'),matrices=new Float32Array(64),lights=new Float32Array(16),colors=new Float32Array(16);
 const t=g.TEXTURE_2D,side=896,fb=g.createFramebuffer();
 renderer.texture('depthLight',t);
 g.texStorage2D(t,1,g.DEPTH_COMPONENT24,side*2,side*2);
 for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(t,k,g.LINEAR);
 for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(t,k,g.CLAMP_TO_EDGE);
 g.texParameteri(t,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);g.texParameteri(t,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
 g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,t,renderer.tex.depthLight[1],0);
 g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
 const available=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
 g.bindFramebuffer(g.FRAMEBUFFER,null);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const normalize=v=>{let d=Math.hypot(...v);return v.map(x=>x/d)};
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 let previous='',pending=-1;
 const render=(s,draws)=>{
  const signature=[renderer.code,s.held,s.found,s.n===2&&s.step===4,s.n===7?s.step:0,s.vanish].join('/');
  if(previous===signature&&pending===-1)return;
  const list=keyLights(renderer.code);
  const refresh=previous!==signature;
  previous=signature;
  if(available){g.bindFramebuffer(g.FRAMEBUFFER,fb);g.useProgram(prog);g.enable(g.SCISSOR_TEST);g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.35,2)}
  for(let j=0;j<4;j++){
   const l=list[j],p=l.slice(0,3),q=l.slice(3,6);
   let az=normalize(q.map((k,i)=>k-p[i])),ax=normalize(cross(az,[0,1,0])),ay=cross(ax,az);
   const k=1/Math.tan(l[6]*Math.PI/180);
   lights.set([...p,1],4*j);colors.set([l[7],l[8],l[9],available?1:0],4*j);
   const m=matrices.subarray(j*16,j*16+16);
   for(let a=0;a<4;a++){
    const depth=a===3?-dot(p,az):az[a];
    m[4*a]=k*(a===3?-dot(p,ax):ax[a]);m[4*a+1]=k*(a===3?-dot(p,ay):ay[a]);
    m[4*a+2]=depth*1.004008-(a===3?.16032:0);m[4*a+3]=depth
   }
   if(!available||(!refresh&&j!==pending))continue;
   const left=(j%2)*side,top=(j>>1)*side;
   g.viewport(left,top,side,side);g.scissor(left,top,side,side);g.clear(g.DEPTH_BUFFER_BIT);
   g.uniformMatrix4fv(matrix,false,m);
   for(const d of draws){
    if(!d.live||d.key==='label'||d.key==='p30'||d.key==='h3'||d.key==='h6'||d.key.startsWith('h6_'))continue;
    if(d.box&&!visibleBox(d.box,p,ax,ay,az,1/k,1/k))continue;
    g.bindVertexArray(d.m.vao);g.drawElementsInstanced(g.TRIANGLES,d.m.count,d.m.type,0,d.live)
   }
  }
  pending=-1;
  if(available){
   g.disable(g.SCISSOR_TEST);g.disable(g.POLYGON_OFFSET_FILL);g.bindVertexArray(null);g.bindFramebuffer(g.FRAMEBUFFER,null);
   g.viewport(0,0,g.canvas.width,g.canvas.height);g.useProgram(renderer.program)
  }
  const u=renderer.u;
  g.uniformMatrix4fv(u.keyMatrix,false,matrices);g.uniform4fv(u.keyLamp,lights);g.uniform4fv(u.keyColor,colors)
 };
 return {render,invalidate(){previous='';pending=-1}}
}
// Conservative view-plane tests for static, world-space mesh sectors.
function visibleBox(b,p,x,y,z,tx,ty){
 let dx=b[0]-p[0],dy=b[1]-p[1],dz=b[2]-p[2],r=b[3];
 let d=dx*z[0]+dy*z[1]+dz*z[2];if(d < -r)return false;
 return Math.abs(dx*x[0]+dy*x[1]+dz*x[2])<d*tx+r*Math.sqrt(1+tx*tx)
   &&Math.abs(dx*y[0]+dy*y[1]+dz*y[2])<d*ty+r*Math.sqrt(1+ty*ty)
}
