'use strict';
const V_SOURCE=`precision highp float;
layout(location=0) in vec3 vertex;
layout(location=1) in vec2 ref;
layout(location=2) in vec3 normal;
layout(location=3) in vec2 tex;
layout(location=4) in vec4 mx;
layout(location=5) in vec4 my;
layout(location=6) in vec4 mz;
layout(location=7) in vec4 origin;
uniform vec3 ax,ay,az,eye;
uniform vec2 invT;
uniform vec4 vibe;
uniform highp sampler2D materials;
out vec3 p,n;
out vec2 uv;
flat out ivec2 key;
flat out vec4 pigment,lightmap;
flat out vec2 gloss;
void main(){
 int style=int(mx.w);
 key=style<0?ivec2(ref):ivec2(style%256,style/256);
 vec3 local=vertex/2048.;
 p=mat3(mx.xyz,my.xyz,mz.xyz)*local+origin.xyz;
 n=mat3(mx.xyz/max(dot(mx.xyz,mx.xyz),1e-10),my.xyz/max(dot(my.xyz,my.xyz),1e-10),mz.xyz/max(dot(mz.xyz,mz.xyz),1e-10))*normal;
 n=normalize(n+vec3(.000001));uv=tex;
 if(key.y==7)p.xz+=vec2(.012,.022)*sin(p.z*3.6+p.y*1.46+vibe.x*1.53);
 if(key.y==9)p.x+=.004*sin(17.*vibe.x+p.z*23.);
 if(key.y==256)uv=(clamp(tex,.01,.99)+vec2(key.x%16,key.x/16))*.0625;
 pigment=texelFetch(materials,ivec2(key.x,0),0);
 lightmap=texelFetch(materials,ivec2(key.x,1),0);
 gloss=texelFetch(materials,ivec2(key.x,2),0).rg;
 vec3 v=p-eye;float d=dot(az,v);
 gl_Position=vec4(dot(ax,v)*invT.x,dot(ay,v)*invT.y,1.00114*d-.07004,d);
}`;
const F_SOURCE=`precision highp float;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 p,n;
in vec2 uv;
flat in ivec2 key;
flat in vec4 pigment,lightmap;
flat in vec2 gloss;
uniform vec3 eye;
uniform vec2 res;
uniform vec4 lamp[12],hue[12],cone[12],atmos,vibe,anim;
uniform sampler2DArray albedo,normalTex,roughTex;
uniform sampler2D paperA,paperB,paperC,grain,movie,signs,shadows,pool,metal,upper;
uniform sampler2DShadow depthLight;
uniform mat4 keyMatrix[4];
uniform vec4 keyLamp[4],keyColor[4];
uniform float high;
out vec4 frag;
float hash(vec2 a){vec3 k=fract(a.xyx*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
vec3 film(vec3 a){a=max(a,vec3(.0));return clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);}
vec2 pano(vec3 ray){return vec2(.5+atan(ray.x,-ray.z)*.1591549431,acos(clamp(ray.y,-1.,1.))*.318309886);}
float projection(int i,vec3 point,float bias,bool soft){
 vec4 h=keyMatrix[i]*vec4(point,1.);
 if(h.w<=.081)return 0.;
 vec3 pr=h.xyz/h.w;
 float f=1.-smoothstep(.22,.979,dot(pr.xy,pr.xy));
 if(f<.0001||keyColor[i].a<.5)return f;
 vec2 at=(pr.xy*.5+.5+vec2(i%2,i/2))*.5;
 float z=pr.z*.5+.5-bias/(h.w*h.w)-.000012;
 vec3 loc=vec3(at,z);
 if(!soft)return f*texture(depthLight,loc);
 vec3 a=vec3(.000384,.000165,0.),b=vec3(-a.y,a.x,0.);
 return f*.25*(texture(depthLight,loc+a)+texture(depthLight,loc-a)+texture(depthLight,loc+b)+texture(depthLight,loc-b));
}
float glint(vec3 H,vec3 N,float r){
 float g=1.-r;
 return pow(clamp(dot(N,H),0.,1.),6.+173.*g*g)*g;
}
void main(){
 vec3 V=eye-p;float d=length(V);V/=max(.0001,d);
 vec3 N=normalize(n);if(dot(V,N)<0.)N=-N;
 int mark=key.y;int id=key.x;
 vec3 base=pigment.rgb,emit=lightmap.rgb,face=N;
 vec3 a=abs(N);vec2 q=a.y>max(a.x,a.z)?p.xz:(a.x>a.z?vec2(-p.z,-p.y):vec2(p.x,-p.y));
 vec2 g=q+.033*p.xy;
 vec3 soot=texture(grain,g*.414).rgb;
 vec3 fleck=texture(grain,g*vec2(1.9,.502)+vec2(.29,.71)).rgb;
 vec3 dirt=texture(grain,q*3.61).rgb;
 float patina=smoothstep(.231,.684,soot.r*.332+fleck.x*.345+soot.g*.191+dirt.z*.132);
 float tide=1.-smoothstep(.048,.426,p.y+.42*(soot.x-.51));
 float r=gloss.x,met=gloss.y,wet=0.;
 if(mark==256){
  if(dot(n,V)<0.)discard;
  vec4 cc=texture(signs,uv);
  if(cc.a<.39)discard;emit=cc.rgb*cc.rgb*.68;base=vec3(.003);
 }else if(pigment.w>0.){
  vec3 coords=vec3(q*lightmap.w,pigment.w-1.);
  vec3 ink=texture(albedo,coords).rgb;
  base*=ink*ink;
  vec2 bump=texture(normalTex,coords).rg*2.-1.;
  vec3 T=a.y>max(a.x,a.z)?vec3(bump.x,0.,-bump.y):a.x>a.z?vec3(0.,bump.y,-bump.x):vec3(bump.x,bump.y,0.);
  N=normalize(N+(T-dot(T,N)*N)*(mark==1?.42:.565));
  r=clamp(r*(.28+1.22*texture(roughTex,coords).r),.135,.96);
 }else if(pigment.w<0.){
  vec3 ink=pigment.w> -1.5?texture(paperA,uv).rgb:pigment.w> -2.5?texture(paperB,uv).rgb:texture(paperC,uv).rgb;
  base*=ink*ink;
 }
 if(mark!=2&&mark!=3&&mark!=9&&mark!=10){
  float age=pigment.w>0.?.93:pigment.w<0.?.37:.61;
  base*=mix(vec3(1.),mix(vec3(.237,.195,.164),vec3(1.14,1.07,1.025),patina),age);
  base*=(1.-tide*.45)*(.807+.37*dirt.z);
  base+=vec3(.028,.021,.013)*max(0.,N.y)*smoothstep(.52,.73,soot.x)*age;
  r=clamp(r+.12*(fleck.y-.38)+tide*.061,.079,.97);
  N=normalize(N+(vec3(dirt.b,fleck.b,soot.b)-.5)*(.057+.082*r));
 }
 if(mark==2||id==63){
  vec2 cr=uv;cr.x+=.004*sin(floor(cr.y*152.)+floor(vibe.x*14.));
  vec3 tc=texture(movie,cr).rgb;
  base=vec3(.008);emit=vec3(.017,.025,.032)+tc*tc*(.46+.065*sin(367.*cr.y*3.14));r=.12;
 }
 if(mark==5)emit=vec3(1.,.405,.099)*(.006+vibe.w*(1.16+.095*sin(vibe.x*3.11)))*(.42+soot.x);
 if(mark==9||id==60)emit*=.84+.26*sin(vibe.x*19.3+p.x*13.4);
 if(id==68)emit=vec3(.403,.058,.015)*(.23+.87*patina)*(.87+.13*sin(vibe.x*2.-p.z));
 if(mark==4)emit+=base*.42;
 if(id==46||mark==10)emit+=vec3(.146,.025,.008)*(.48+patina*.59);
 if(id==64)emit+=vec3(1.22,.02,.01);
 if(mark==1){
  wet=id==33?1.:smoothstep(.29,.65,.55*soot.x+.287*fleck.y+.163*dirt.x);
  float rad=length(p.xz-vec2(.76,-2.96)),ti=mod(vibe.x,3.5);
  float ring=sin(153.*(rad-ti*.28))*exp(-40.*abs(rad-ti*.28))*max(0.,1.-ti*.49);
  N=normalize(mix(N,face,wet*.82)+vec3(fleck.y-.5,0.,soot.y-.5)*.038+vec3(.013,0.,.021)*ring);
  r=mix(.42,.072,wet);base*=mix(.84,.37,wet);
 }
 float nv=clamp(dot(N,V),0.,1.),fres=pow(1.-nv,4.);
 vec3 ray=reflect(-V,N);
 if(mark==1){
  vec3 projected=normalize(p-vec3(.01,.313,-2.17)+ray*7.);
  vec3 env=textureLod(pool,pano(projected),1.15+r*9.).rgb;
  emit+=min(env,vec3(3.5))*(.021+fres*.27)*(.18+wet*.83);
 }else if(mark==3){
  vec3 env=textureLod(metal,pano(ray),id==75?1.05:3.66+dirt.r*1.29).rgb;
  emit+=min(env,vec3(2.1))*(.023+fres*.27+met*.089);
  if(id==75)emit+=vec3(.014,.047,.068)*(.37+nv);
 }else if(r<.77&&pigment.w>=0.&&mark!=256){
  vec3 varnish=textureLod(upper,pano(ray),1.6+6.3*r).rgb;
  emit+=min(varnish,vec3(1.8))*(.006+.11*fres+.045*met)*(1.-r);
 }
 if(mark==0&&id==16&&p.y<.9)base*=2.2;
 if(mark==0&&id==10&&p.y<.91&&p.x>.2&&p.z>1.5)base*=2.;
 if(mark==12)emit+=base*.062;
 if(mark==14||mark==6){r=max(.42,r);base*=.88;}
 if(mark==11)base+=vec3(.085,.022,.003)*vibe.w;
 float ao=(.68+.32*clamp(.5*N.y+.61,0.,1.))*(.42+.58*smoothstep(-.21,.44,p.y));
 vec3 rgb=vec3(.054,.068,.088)*ao;
 rgb+=vec3(.092,.083,.076)*nv/(1.+d*d*.7);
 if(pigment.w<0.)rgb+=vec3(.041,.038,.035)*(.67+.33*nv);
 vec3 points=vec3(0.),spec=vec3(0.);
 for(int k=0;k<12;k++){
  vec3 lp=lamp[k].xyz-p;float len=dot(lp,lp);float radius=lamp[k].w;
  if(radius<.01)break;
  vec3 L=lp*inversesqrt(max(.00001,len));
  if(len<radius*radius){
   float coneW=cone[k].w< -1.?1.:smoothstep(cone[k].w,min(1.,cone[k].w+.169),-dot(L,cone[k].xyz));
   float k1=1.-len/(radius*radius);float energy=coneW*k1*k1/(.34+len);
   float nd=max(0.,dot(L,N));
   vec3 light=hue[k].rgb*energy;
   rgb+=light*(.041+.73*nd);
   spec+=light*nd*glint(normalize(L+V),N,r)*(.09+.41*met+fres*.28);
  }
  if(cone[k].w< -1.){
   vec3 ql=lamp[k].xyz-eye;
   float along=dot(ql,-V);
   if(along>.02&&along<d+.22){
    vec3 delta=ql+V*along;
    float sq=dot(delta,delta);
    points+=hue[k].rgb*.00275/(.058+sq*2.3)*smoothstep(.0,.55,along)*smoothstep(0.,.5,d-along+.22);
   }
  }
 }
 for(int k=0;k<4;k++){
  vec3 l=keyLamp[k].xyz-p;
  float len=dot(l,l);l*=inversesqrt(max(.0001,len));
  float nd=max(0.,dot(N,l));
  float visibility=projection(k,p,.00026+.00083*(1.-nd),high>.5);
  vec3 light=keyColor[k].rgb*visibility*(.56/(.42+len));
  rgb+=light*(.033+.94*nd);
  spec+=light*nd*glint(normalize(l+V),N,r)*(.155+.34*met+fres*.31);
 }
 if(high>.5&&d>1.2){
  float haze=0.,span=min(d,14.);
  float jitter=hash(gl_FragCoord.xy*.75);
  for(int j=0;j<6;j++){
   vec3 w=eye-V*(span*(float(j)+jitter)/6.);
   vec3 delta=w-keyLamp[2].xyz;
   haze+=projection(2,w,.0003,false)/(2.+dot(delta,delta));
  }
  points+=keyColor[2].rgb*(.0038*span/6.)*haze;
 }
 if(id==14||id==11)rgb+=vec3(.053,.067,.072);
 if(p.y<.34&&p.y>-.24){
  float contact=texture(shadows,vec2(.5+p.x*.0625,(6.-p.z)*.03125)).r;
  rgb*=mix(.113,1.,contact);spec*=mix(.36,1.,contact);
 }
 vec3 col=base*rgb+emit*.86+spec+points;
 float yFog=1.-exp(-max(d-1.,0.)*atmos.a);
 vec3 outC=pow(film(col*anim.x),vec3(.47));
 outC=mix(outC,atmos.rgb*vec3(1.34,1.59,1.87),yFog*.9);
 float lum=dot(outC,vec3(.226,.673,.101));
 outC=mix(vec3(lum),outC,.87);
 outC*=mix(vec3(.923,.98,1.08),vec3(1.076,1.012,.946),smoothstep(.15,.66,lum));
 vec2 st=gl_FragCoord.xy/res,edge=st*2.-1.;
 float grainV=hash(gl_FragCoord.xy+floor(vibe.x*18.))-.5;
 if(vibe.y>.5){
  outC=mix(vec3(lum),outC,.55)*vec3(.87,1.062,1.15)+.024;
  outC*=.961+.044*sin(gl_FragCoord.y*2.88);outC+=grainV*.054;
 }
 outC=(outC+.007)*(1.-.165*dot(edge,edge))+.02*grainV;
 outC+=vibe.z*(.22*grainV+.103);
 if(anim.z>.5){
  float t=length(vec2((abs(st.x-.5)-.213)*4.97,(st.y-.5)*2.89));
  outC=mix(outC,vec3(.036,.015,.007)+.073*exp(-13.*abs(t-1.)),smoothstep(.79,1.02,t));
 }
 float hot=(id==67||id==60||mark==9)?1.:(mark==5?.48*vibe.w:0.);
 float mask=mix(110./255.*(1.-wet*step(.75,face.y)),1.,hot);
 frag=vec4(outC,mask);
}
`;
