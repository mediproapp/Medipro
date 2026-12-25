// Horneado en GPU de los materiales PBR (albedo+rugosidad / normal+oclusión+altura) en dos texturas en array.
import * as T from '../vendor/three.module.js';
export const L = { stucco: 0, canteria: 1, asphalt: 2, baldosa: 3, adoquin: 4, sand: 5, grass: 6, earth: 7, concrete: 8, metal: 9, gresite: 10, roof: 11, wood: 12, bark: 13 };
const N = 14;
const FS = /* glsl */`
precision highp float; precision highp int; uniform int id; uniform float pass,res; in vec2 v; out vec4 o;
float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 H2(vec2 p){return vec2(H(p),H(p+71.7));}
float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(H(mod(i,P)),H(mod(i+vec2(1,0),P)),f.x),mix(H(mod(i+vec2(0,1),P)),H(mod(i+1.,P)),f.x),f.y);}
float F(vec2 p,float P,int k){float a=.5,s=0.,t=0.;for(int i=0;i<k;i++){s+=a*n(p*P,P);t+=a;a*=.5;P*=2.;p+=0.;}return s/t;}
vec3 W(vec2 p,float P){p*=P;vec2 i=floor(p),f=p-i;float a=9.,b=9.,d;float id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P);
 d=length(g+H2(c)-f);if(d<a){b=a;a=d;id=H(c+3.1);}else if(d<b)b=d;}return vec3(a,b,id);}
float S(float a,float b,float x){return smoothstep(a,b,x);}
float box(vec2 f,vec2 g,float r){vec2 d=abs(f-.5)-(.5-g)+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
// devuelve albedo, rugosidad y altura (m) por material
void M(vec2 p,out vec3 c,out float r,out float h,out float ao){
 ao=1.;r=.85;h=0.;c=vec3(.5);
 if(id==0){ // enfoscado con chorretones suaves
  float f=F(p,8.,5),g=F(p+.3,64.,3);h=g*.004+f*.004;c=vec3(.86+.1*f-.05*g);r=.82+.12*g;
  float cr=W(p+.03*F(p,6.,2),3.).y-W(p+.03*F(p,6.,2),3.).x;float k=1.-S(0.,.012,cr);k*=S(.62,.74,F(p+.6,4.,2));h-=k*.0015;c*=1.-k*.16;}
 else if(id==1){ // cantería azul de Arucas: sillares
  vec2 q=p*vec2(4.,8.);float row=floor(q.y);q.x+=mod(row,2.)*.5+.12*H(vec2(row,3.));vec2 i=vec2(mod(floor(q.x),4.),row),f=fract(q);
  float d=box(f,vec2(.012,.024),.03);float m=S(.0,-.03,d);float g=F(p,48.,4),b=F(p,9.,3);h=m*.012+g*.005*m;
  float t=H(i);c=mix(vec3(.36,.37,.37),vec3(.5,.49,.46),t)*(.78+.45*g*b+.1);c=mix(vec3(.55,.53,.49),c,m);r=.8+.1*g;ao=mix(.6,1.,m);}
 else if(id==2){ // asfalto: árido visto + betún + parches
  vec3 w=W(p,190.),w2=W(p+.37,96.);float st=S(.55,.12,w.x),b=F(p,6.,4),s2=S(.4,.15,w2.x);h=st*.0011+s2*.0007+b*.0012;
  c=mix(vec3(.105,.105,.11),mix(vec3(.2),vec3(.34,.33,.31),w.z),st*.75)*(.8+.42*b);c*=1.-.12*F(p+.2,20.,2);r=.78+.14*b-.1*st;ao=.75+.25*st;
  vec2 cp=p+.05*vec2(F(p,5.,3),F(p+.5,5.,3));vec3 cw=W(cp,2.);float k=(1.-S(0.,.007,cw.y-cw.x))*S(.5,.62,F(p+.1,4.,2));h-=k*.006;c*=1.-k*.6;}
 else if(id==3){ // baldosa hidráulica de acera, 20 cm con nueve pastillas
  vec2 q=p*8.,i=floor(q),f=fract(q);float j=S(0.,-.02,box(f,vec2(.012),.01));vec2 g=fract(f*3.);float b=S(.02,-.07,box(g,vec2(.07),.12));float t=H(i),e=F(p,40.,3),d=F(p,5.,4);
  h=j*.002+b*.0045+e*.0012;c=mix(vec3(.50,.475,.43),vec3(.58,.55,.49),t)*(.72+.38*d+.12*e);c*=mix(.72,1.,b)*mix(.6,1.,j);r=.78+.12*e;ao=mix(.7,1.,b);
  float gm=S(.045,.03,length(p-H2(floor(p*3.)+9.)*vec2(1.)))*.0;c*=1.-gm;}
 else if(id==4){ // adoquín de basalto
  vec2 q=p*vec2(8.,14.);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 i=vec2(mod(floor(q.x),8.),row),f=fract(q);f+=(vec2(n(p*60.,60.),n(p*60.+9.,60.))-.5)*.07;
  float d=box(f,vec2(.05,.07),.16),m=S(.02,-.14,d),t=H(i),e=F(p,50.,4);h=m*.014+e*.004+t*.003;c=mix(vec3(.20,.205,.215),vec3(.36,.35,.34),t)*(.65+.6*e);c=mix(vec3(.24,.22,.19),c,S(.1,.5,m));r=mix(.95,.55+.3*e,m);ao=mix(.5,1.,m);}
 else if(id==5){float a=F(p,5.,4),e=n(p*400.,400.),rp=sin((p.y*14.+a*1.6)*6.2831)*.5+.5;h=rp*.012*a+a*.02+e*.001;c=mix(vec3(.66,.52,.34),vec3(.80,.67,.47),a)*(.84+.24*e);c*=.93+.07*rp;r=.95;}
 else if(id==6){float a=F(p,7.,4),e=0.;for(int k=0;k<3;k++){vec2 q=p*vec2(140.+float(k)*20.,46.);float x=n(q+n(p*20.,20.)*3.,1e4);e=max(e,x);}float b=F(p+.4,90.,2);h=(b*.6+e*.4)*.03;
  c=mix(vec3(.10,.17,.045),vec3(.27,.33,.10),b*.7+a*.35);c=mix(c,vec3(.38,.33,.17),S(.6,.85,a)*.6);r=.92;ao=.5+.5*b;}
 else if(id==7){ // tierra volcánica con picón
  float a=F(p,6.,5);vec3 w=W(p,38.);float st=S(.42,.2,w.x)*step(.45,w.z);h=a*.025+st*.006;c=mix(vec3(.27,.185,.125),vec3(.47,.36,.25),a);c=mix(c,vec3(.17,.14,.125)*(.7+w.z*.6),st*.85);r=.95;ao=.7+.3*a;}
 else if(id==8){float a=F(p,6.,5),e=F(p,70.,3);vec2 f=fract(p*2.);float j=S(.0,.006,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));h=e*.002+j*.004;c=vec3(.53,.52,.5)*(.72+.42*a)*(.94+.1*e)*mix(.62,1.,j);r=.86;ao=mix(.7,1.,j);}
 else if(id==9){float x=fract(p.x*12.);float w=S(.15,.3,x)*S(.85,.7,x);h=w*.03;float a=F(p,5.,4);c=vec3(.72)*(.8+.25*a)*(.86+.14*w);float ru=S(.62,.8,a+.2*n(p*vec2(80.,6.),1e3)-.1);c=mix(c,vec3(.36,.2,.12),ru*.5);r=.45+.4*ru+.1*a;ao=.8+.2*w;}
 else if(id==10){vec2 q=p*32.,i=floor(q),f=fract(q);float m=S(.01,-.06,box(f,vec2(.06),.08)),t=H(i);h=m*.002;c=mix(vec3(.62),vec3(.72+.28*t),m);r=mix(.9,.22+.1*t,m);ao=mix(.8,1.,m);}
 else if(id==11){float a=F(p,5.,5),e=F(p,60.,3);vec2 q=p*vec2(4.,4.),f=fract(q);float s=S(.0,.02,min(f.x,1.-f.x));h=e*.004+s*.002;c=vec3(.62,.6,.57)*(.62+.55*a)*mix(.8,1.,s);r=.9;}
 else if(id==12){vec2 q=p*vec2(8.,1.);float i=floor(q.x),f=fract(q.x);float g=F(vec2(p.x*1.,p.y*.12)+vec2(0.,H(vec2(i,1.))),64.,4);float j=S(0.,.06,min(f,1.-f));h=j*.005+g*.002;c=mix(vec3(.13,.065,.03),vec3(.30,.165,.08),g)*(.8+.35*H(vec2(i,5.)))*mix(.4,1.,j);r=.5+.25*g;ao=mix(.5,1.,j);}
 else {vec2 q=p*vec2(10.,16.);q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q);float d=abs(f.x-.5)+abs(f.y-.5);float e=F(p,30.,4);h=S(.55,.1,d)*.022+e*.01;c=mix(vec3(.21,.155,.11),vec3(.34,.265,.19),S(.6,.1,d)*.6+e*.5);r=.95;ao=.45+.55*S(.6,.2,d);}
}
void main(){vec3 c,c2;float r,h,ao,t,a2,hx,hy;M(v,c,r,h,ao);
 if(pass<.5){o=vec4(sqrt(clamp(c,0.,1.)),r);return;}
 float sz[14]=float[14](3.,2.4,3.,1.6,1.6,4.,3.,5.,4.,2.,1.,4.,1.6,1.2);float e=1.5/res;M(fract(v+vec2(e,0.)),c2,t,hx,a2);M(fract(v+vec2(0.,e)),c2,t,hy,a2);
 vec2 g=vec2(h-hx,h-hy)/(e*sz[id])*1.;vec3 nn=normalize(vec3(g,1.));o=vec4(nn.xy*.5+.5,ao,clamp(h*20.,0.,1.));}`;
export const SIZE = [3, 2.4, 3, 1.6, 1.6, 4, 3, 5, 4, 2, 1, 4, 1.6, 1.2];
export function bake(renderer, res = 1024) {
  const mk = () => { const t = new T.WebGLArrayRenderTarget(res, res, N, { depthBuffer: false, type: T.UnsignedByteType, format: T.RGBAFormat, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); t.texture.wrapS = t.texture.wrapT = T.RepeatWrapping; t.texture.anisotropy = 8; return t; };
  const A = mk(), B = mk();
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { id: { value: 0 }, pass: { value: 0 }, res: { value: res } }, vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS, depthTest: false, depthWrite: false });
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(); q.frustumCulled = false; s.add(q); const c = new T.Camera();
  for (const [rt, p] of [[A, 0], [B, 1]]) for (let i = 0; i < N; i++) {
    m.uniforms.id.value = i; m.uniforms.pass.value = p; if (i === N - 1) rt.texture.generateMipmaps = true;
    renderer.setRenderTarget(rt, i); renderer.render(s, c);
  }
  renderer.setRenderTarget(null); m.dispose(); return [A.texture, B.texture];
}
