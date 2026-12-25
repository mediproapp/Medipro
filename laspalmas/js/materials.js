import * as T from '../vendor/three.module.js';
import { std, U } from './core.js';
import { SIZE } from './textures.js';
const SZ = `const float SZ[14]=float[14](${SIZE.map(v => v.toFixed(2)).join(',')});`;
// Agua sobre el pavimento: oscurece, alisa, encharca, ondas de lluvia y reflexión planar
const WET = /* glsl */`
float rip(vec2 p){float s=0.;for(int k=0;k<2;k++){vec2 q=p*(3.+float(k)*1.7)+float(k)*7.3,i=floor(q),f=fract(q)-.5;float r=h21(i);float t=fract(uTime*(1.1+r*.5)+r);vec2 o=(vec2(h21(i+4.),h21(i+8.))-.5)*.5;float d=length(f-o)-t*.42;s+=sin(clamp(d*34.,-3.14,3.14))*(1.-t)*step(abs(d),.1);}return s;}`;
const wetFS = (pud) => /* glsl */`
 float wet_=uWet*sat(wN.y*1.4), pu_=0.; if(wet_>.01){ float n0=fbm(vWP.xz*.16)*.75+vn(vWP.xz*.9)*.25; pu_=smoothstep(.62-uPud*.34,.70-uPud*.30,n0-hgt_*.14*${pud})*${pud}*wet_;
  float ph=1.-roughnessFactor*.35; diffuseColor.rgb*=mix(1.,.5*ph+.05,wet_*.85); roughnessFactor=mix(roughnessFactor,mix(.42,.05,pu_),wet_);
  vec3 g_=vec3(0.); if(uRain>.05&&length(vWP-cameraPosition)<45.){float r0=rip(vWP.xz),r1=rip(vWP.xz+vec2(.02,0.)),r2=rip(vWP.xz+vec2(0.,.02));g_=vec3(r0-r1,0.,r0-r2)*.55*uRain;}
  nW=normalize(mix(nW,wN,pu_*.96)+g_*(.25+.75*pu_)); }
 float mk_=0.; vec3 mr_=vec3(0.); if(uMirOn>.5&&uMirPass<.5&&wN.y>.8){ float dp=abs(dot(vWP,uMirP.xyz)+uMirP.w); vec4 q=uMirM*vec4(vWP,1.); vec2 mu=q.xy/q.w+nW.xz*vec2(.12,.12)-wN.xz*.12;
  float nv=sat(dot(nW,V_)),F=.02+.98*pow(1.-nv,5.); mk_=(1.-smoothstep(.25,1.3,dp))*(1.-smoothstep(.12,.62,roughnessFactor))*step(0.,q.w); vec2 em=smoothstep(vec2(0.),vec2(.04),mu)*smoothstep(vec2(1.),vec2(.96),mu); mk_*=em.x*em.y;
  if(mk_>.002)mr_=textureLod(uMir,mu,roughnessFactor*7.).rgb*F; }`;
const wetLight = `reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,mr_,mk_);`;

export function groundMaterial() {
  return std({ roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, {
    va: 'attribute vec4 aM; flat varying vec4 vM;', vs: 'vM=aM;', light: wetLight,
    fa: 'flat varying vec4 vM;' + SZ + WET, fs: /* glsl */`
    float lay=vM.x,ty=vM.y; vec3 nW=wN; vec2 p=vWP.xz; if(ty>4.5)p=vec2(dot(vWP.xz,vec2(-wN.z,wN.x)),vWP.y);
    if(lay==3.&&vM.z>.5)lay=4.;
    float sz=SZ[int(lay+.5)]; vec2 u=p/sz; vec4 a=tA(lay,u),b=tB(lay,u); float dist=length(vWP-cameraPosition);
    if(lay==2.||lay==5.||lay==6.||lay==7.){ vec2 u2=vec2(u.x*.8-u.y*.6,u.x*.6+u.y*.8)*.37+.3; vec4 a2=tA(lay,u2),b2=tB(lay,u2); float m=smoothstep(.35,.65,vn(p*.23)); a=mix(a,a2,m*.8); b=mix(b,b2,m*.8); }
    float hgt_=b.w; vec3 col=a.rgb; roughnessFactor=a.a; float lg=fbm(p*.045); float real_=0.;
    if(ty>.5&&ty<1.5){ vec4 on=ortoM(p,lay==3.?5.:3.2),of=orto(p,1.); float nr_=1.-smoothstep(18.,70.,dist); vec3 oc=mix(on.rgb,of.rgb,(1.-nr_)*(lay==3.?.5:1.)); { float l_=dot(oc,vec3(.33)); oc=mix(vec3(l_)*vec3(1.06,1.,.92),oc,1.-.5*nr_)*mix(1.,clamp(l_,.09,.22)/max(l_,.01),nr_); } real_=of.a;
      if(real_>.5){ float so=oc.r+oc.g+oc.b,ex=(2.*oc.g-oc.r-oc.b)/(so+.001); vec3 av=textureLod(uTA,vec3(u,lay),9.).rgb; av*=av;
        if(lay==6.||lay==8.||lay==7.){ float gr_=lay==6.?smoothstep(-.02,.07,ex):0.,so_=lay==8.?smoothstep(1.25,1.7,oc.r/(oc.b+.004)):1.-gr_; vec4 e=tA(7.,p/5.),eb=tB(7.,p/5.); vec3 ev=textureLod(uTA,vec3(0.,0.,7.),9.).rgb; ev*=ev; float k_=lay==6.?1.-gr_:so_; vec3 d1=a.rgb/(av+.01),d2=e.rgb/(ev+.01); d1=mix(vec3(dot(d1,vec3(.33))),d1,.35); d2=mix(vec3(1.),vec3(dot(d2,vec3(.33))),.5); col=oc*1.2*mix(mix(d1,d2,k_),vec3(1.),smoothstep(60.,220.,dist)*.6); b=mix(b,eb,k_); roughnessFactor=mix(a.a,.95,k_); }
        else { oc.g=min(oc.g,max(oc.r,oc.b)*1.02); float l0=dot(oc,vec3(.33)); oc*=clamp(l0,.13,.34)/max(l0,.01); vec3 d1=a.rgb/(av+.01); col=mix(col,oc*1.3*mix(vec3(dot(d1,vec3(.33))),d1,.4),lay==3.?.55:lay==4.?.8:.7); } } }
    if(ty<.5){ col*=(.78+.5*lg)*vec3(.50,.515,.535); float oil=smoothstep(.62,.8,vn(p*.6+20.))*.25; col*=1.-oil; roughnessFactor-=oil*.35;
      if(vn(floor(p/vec2(7.,5.))+3.)>.8&&dist<90.)col*=.8; }
    else if(lay==3.||lay==8.||lay==4.){ col*=.8+.42*lg; float st=smoothstep(.6,.85,vn(p*1.7)*.6+vn(p*7.)*.4); col*=1.-st*.22; }
    if(ty>3.5&&ty<4.5){ float al=abs(wN.y)>.5?abs(vWP.x)+abs(vWP.z):vWP.x+vWP.z; col=vec3(.42,.41,.39)*(.75+.4*a.g)*(.7+.3*step(.03,fract(al))); roughnessFactor=.8; }
    if(ty>1.5&&ty<2.5){ float v=vM.w/255.; col=mix(vec3(.05,.16,.09),v<.5?vec3(.28,.09,.06):vec3(.06,.13,.25),step(.4,v))*(.7+.5*a.g); roughnessFactor=.7; }
    if(ty>2.5&&ty<3.5){ vec2 q=p*1.3+uTime*.25; nW=normalize(vec3(vn(q)-vn(q+vec2(.1,0.)),.8,vn(q)-vn(q+vec2(0.,.1)))); col=vec3(.03,.22,.26); roughnessFactor=.06; b.xy=vec2(0.); }
    if(lay==5.&&ty<4.5){ float w=1.-smoothstep(.35,.9,vWP.y+.25*vn(p*.2)); col*=mix(1.,.42,w); roughnessFactor=mix(roughnessFactor,.35,w); }
    if(ty>4.5){ col*=mix(.45,1.,smoothstep(-.2,1.4,vWP.y)); }
    if(dist<160.&&ty<4.5&&!(ty>2.5&&ty<3.5)){ float k=1.-smoothstep(60.,160.,dist); nW=normalize(vec3(b.x,0.,b.y)*k*(ty<.5?1.1:1.)+wN*1.); lpAO*=mix(1.,b.z,k*.8); }
    else if(ty>4.5)nW=normalize(vec3(-wN.z,0.,wN.x)*b.x+vec3(0.,1.,0.)*b.y+wN);
    diffuseColor.rgb=col; ${wetFS('(ty<.5?1.:.45)')} normal=normalize((viewMatrix*vec4(nW,0.)).xyz);` });
}
export function marksMaterial() {
  return std({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, {
    va: 'attribute vec4 aM; flat varying float vC;', vs: 'vC=aM.x;', light: wetLight, fa: 'flat varying float vC;' + WET,
    fs: /* glsl */`vec3 nW=wN; vec4 b=tB(2.,vWP.xz/3.); float w=fbm(vWP.xz*1.6)*.6+b.w*.55+.12*vn(vWP.xz*24.); diffuseColor.rgb=(vC<.5?vec3(.74,.73,.69):vC<1.5?vec3(.06,.2,.55):vec3(.27,.052,.04))*(.8+.25*vn(vWP.xz*3.)); diffuseColor.a=smoothstep(.98,.6,w)*.93; roughnessFactor=.55; float hgt_=b.w;
     nW=normalize(vec3(b.x,0.,b.y)*.5+wN); ${wetFS('1.')} normal=normalize((viewMatrix*vec4(nW,0.)).xyz);` });
}
export function terrainMaterial(sat, ext) {
  return std({ roughness: 1 }, { uniforms: { uSat: { value: sat }, uExt: { value: new T.Vector4(...ext) } }, fa: 'uniform sampler2D uSat; uniform vec4 uExt;',
    fs: /* glsl */`vec2 q=(vWP.xz-uExt.xy)/uExt.zw; vec3 s=texture(uSat,vec2(q.x,1.-q.y)).rgb; float in_=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); s*=s*1.15; float d_=length(vWP-cameraPosition);
     vec4 e=tA(7.,vWP.xz/5.),b=tB(7.,vWP.xz/5.); float slope=1.-wN.y; vec3 rock=mix(vec3(.23,.16,.115),vec3(.36,.27,.19),fbm(vWP.xz*.004)); rock=mix(rock,vec3(.13,.15,.07),smoothstep(.45,.62,fbm(vWP.xz*.0016+4.))*.8); vec4 oc_=orto(vWP.xz,1.); vec3 c=mix(rock,s,in_); c=mix(c,oc_.rgb*1.5,oc_.a); c=mix(c,c*e.rgb*3.,(1.-smoothstep(150.,900.,d_))*.7);
     diffuseColor.rgb=c; roughnessFactor=.95; vec3 nW=normalize(vec3(b.x,0.,b.y)*(1.-smoothstep(60.,300.,d_))+wN); normal=normalize((viewMatrix*vec4(nW,0.)).xyz);` });
}
export function seaMaterial(sat, ext) {
  return std({ roughness: .1, metalness: 0 }, { uniforms: { uSat: { value: sat }, uExt: { value: new T.Vector4(...ext) } }, fa: `uniform sampler2D uSat; uniform vec4 uExt;
    float wv(vec2 p,float t){float s=0.,a=.5;vec2 d=vec2(.8,.6);for(int i=0;i<5;i++){s+=a*(1.-abs(vn(p+d*t*(1.+float(i)*.35))*2.-1.));p=mat2(1.6,1.2,-1.2,1.6)*p;d=d.yx*vec2(-1.,1.);a*=.48;}return s;}`,
    fs: /* glsl */`float d_=length(vWP-cameraPosition); vec2 p=vWP.xz*.11; float e=.06+d_*.0006,k=1./(1.+d_*.004); float h0=wv(p,uTime*.32),hx=wv(p+vec2(e,0.),uTime*.32),hz=wv(p+vec2(0.,e),uTime*.32);
     vec2 q=(vWP.xz-uExt.xy)/uExt.zw; vec3 s=texture(uSat,vec2(q.x,1.-q.y)).rgb; float in_=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); s*=s; float sh=sat((s.g-.012)*14.)*in_; float br=sat((min(s.r,min(s.g,s.b))-.13)*5.)*in_;
     vec3 nW=normalize(vec3((h0-hx)/e*.16*k,1.,(h0-hz)/e*.16*k)); vec3 c=mix(vec3(.004,.022,.045),vec3(.014,.12,.14),sh); float foam=smoothstep(.62,.8,h0)*(.05+br*.6+sh*.04)*smoothstep(.4,.7,vn(vWP.xz*1.3+uTime*.4)+br*.3); c=mix(c,vec3(.8),sat(foam)); 
     diffuseColor.rgb=c; roughnessFactor=mix(.09+min(d_*.00005,.16),.7,sat(foam)); normal=normalize((viewMatrix*vec4(nW,0.)).xyz); lpExtra+=uAmb*vec3(.0,.05,.05)*sh+uSunCol*vec3(0.,.012,.011)*sh*(.6+h0);` });
}

// ---------- fachadas: ventanas con hueco real, interior mapping, persianas, comercios ----------
const BLD = /* glsl */`
varying vec2 vF; flat varying vec4 vA,vK; flat varying vec2 vW;
const float BAY[11]=float[11](2.7,2.5,3.2,3.0,3.0,6.,1.8,3.0,4.5,3.3,1.5),GHT[11]=float[11](4.2,4.4,3.9,4.6,3.4,5.,4.4,3.4,8.,3.4,4.6),PB[11]=float[11](.24,.6,.62,1.,.3,0.,0.,.42,0.,.35,0.);
float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return max(d.x,d.y);}
// habitación proyectada detrás del cristal
vec3 room(vec2 p,vec2 c,float dep,vec3 d,float r1,float r2,float shop,out float lit){
  vec3 o=vec3(p,0.),inv=1./(d+vec3(1e-5)); vec3 t=(vec3(sign(d.xy)*c,dep)-o)*inv; float m=min(t.x,min(t.y,t.z)); vec3 h=o+d*m; float z=h.z/dep;
  vec3 wall=mix(vec3(.72,.68,.6),mix(vec3(.55,.62,.66),vec3(.72,.55,.42),step(.5,r2)),step(.35,r1)); vec3 col;
  if(m==t.y)col=d.y<0.?mix(vec3(.32,.2,.12),vec3(.55,.52,.47),step(.5,r2))*(.8+.2*step(.5,fract(h.x*2.5))):vec3(.85);
  else if(m==t.z){col=wall; vec2 q=h.xy/c; if(abs(q.x-r1*.8+.4)<.28&&abs(q.y-.15)<.3)col=mix(vec3(.18,.24,.3),vec3(.6,.35,.2),fract(r1*7.)); if(shop>.5){float s=step(.12,fract(h.y*1.8))*.8+.2;col=mix(vec3(.25),.35+.65*vec3(rh(floor(h.x*3.),floor(h.y*1.8),r1*90.),rh(floor(h.x*3.)+5.,floor(h.y*1.8),r1*90.),rh(floor(h.x*3.)+9.,floor(h.y*1.8),r1*90.)),s);}}
  else col=wall*.85;
  float tz=dep*(shop>.5?.3:.5)*inv.z; if(tz<m){vec3 q=o+d*tz; float fx=q.x/c.x; float top=-c.y+(shop>.5?1.05:.95)*(.7+.5*step(.0,sin(fx*4.+r1*20.))); if(q.y<top&&abs(fx-r2*.6+.3)<.55){col=mix(vec3(.24,.17,.13),vec3(.3,.34,.4),r2)*(.7+.3*step(q.y,top-.1));z=q.z/dep;}}
  lit=(1.15-z*.55)*(.75+.25*sat(h.y/c.y+.6)); return col; }
`;
export function buildingMaterial() {
  return std({ roughness: 1, side: T.DoubleSide }, {
    va: 'attribute vec2 aF,aW; attribute vec4 aA,aK; varying vec2 vF; flat varying vec4 vA,vK; flat varying vec2 vW;', vs: 'vF=aF;vA=aA;vK=aK;vW=aW;',
    fa: BLD, fs: /* glsl */`
    int st=int(vA.x+.5); float sd=vA.y,et=vA.z,fl=vA.w,s2=floor(vK.a*255.+.5); vec3 base=vK.rgb*vK.rgb; float dist=length(vWP-cameraPosition); vec3 nW=wN; vec3 Tn=vec3(-wN.z,0.,wN.x); vec3 bump=vec3(0.,0.,0.); bool back=!gl_FrontFacing;
    float W=vW.x,Hh=vW.y; vec2 uv=vF; vec2 wuv=vec2(uv.x,vWP.y); float near=1.-smoothstep(50.,170.,dist); vec3 col; float ro=.88;
    if(et>2.5){ // cubierta plana
      vec4 a=tA(11.,vWP.xz/4.); vec3 rc=sd<70.?vec3(.42,.17,.11):sd<150.?vec3(.5,.49,.47):sd<200.?vec3(.62,.6,.56):vec3(.28,.28,.29); if(st==5)rc=vec3(.55,.57,.58); col=rc*a.rgb*2.1; { vec4 oc=orto(vWP.xz,1.); col=mix(col,oc.rgb*1.22*mix(1.,a.g*2.1,.55*(1.-smoothstep(30.,140.,dist))),oc.a); } ro=.92; nW=wN; lpAO=.85; }
    else {
      vec4 sa=tA(0.,wuv/3.),sb=tB(0.,wuv/3.); if(st==8){sa=tA(1.,wuv/2.4);sb=tB(1.,wuv/2.4);col=sa.rgb*mix(vec3(1.9,1.75,1.45),vec3(1.),step(128.,sd));ro=sa.a;}
      else if(st==5){ vec4 mb=tA(9.,wuv/2.); if(sd>90.){sa=mb;sb=tB(9.,wuv/2.);} else {sa=tA(8.,wuv/4.);sb=tB(8.,wuv/4.);sa.rgb*=1.5;} col=base*sa.rgb*1.35; ro=sa.a; }
      else if((st==2||st==7)&&mod(s2,8.)<1.5){ sa=tA(10.,wuv);sb=tB(10.,wuv); col=base*sa.rgb*1.15; ro=sa.a; }
      else { col=base*sa.rgb*1.12; ro=sa.a; }
      bump=vec3(sb.xy,0.); lpAO*=mix(1.,sb.z,.6);
      float gr=fbm(wuv*vec2(.7,.16)+sd); col*=.82+.3*gr; float top=Hh-uv.y; col*=1.-.28*smoothstep(1.6,0.,top)*smoothstep(.35,.75,vn(vec2(uv.x*2.3,uv.y*.2)+sd)); col*=1.-.22*smoothstep(1.2,0.,uv.y)*vn(wuv*3.);
      if(et>1.5||back||W<1.7){ // medianera ciega: enfoscado viejo o bloque visto
        if(et>1.5&&mod(s2,5.)<1.){vec2 q=wuv*vec2(2.,4.);q.x+=mod(floor(q.y),2.)*.5;vec2 f=abs(fract(q)-.5);float m=step(.46,max(f.x,f.y*1.02-.0));col=mix(vec3(.33,.32,.3),vec3(.42,.41,.38),m*near)*(.7+.5*gr);} else if(et>1.5)col=mix(col,vec3(.55,.5,.43)*(.6+.6*gr),.45); }
      else {
        float gh=min(GHT[st],Hh-.9),fh=fl>1.5?(Hh-.9-gh)/(fl-1.):3.; bool g0=uv.y<gh; bool rear=et<.5; float bay=BAY[st]; bool shop=false;
        if(g0&&!rear&&(st==1||st==2||st==3||(st==0&&mod(s2,3.)<1.)||(st==7&&mod(s2,4.)<1.)||st==6)){bay=4.2;shop=true;} float nb=g0&&shop?max(1.,floor(W/bay)):max(1.,floor(W/bay+.35)); float bw=W/nb,cx=min(floor(uv.x/bw),nb-1.); float fx=uv.x-(cx+.5)*bw;
        float f=g0?0.:1.+floor((uv.y-gh)/fh); float ch=g0?gh:fh,fy=g0?uv.y:uv.y-gh-(f-1.)*fh; bool roofz=uv.y>Hh-.9; f=min(f,fl);
        float r0=rh(sd,cx,7.),r1=rh(sd+cx,f,3.),r2=rh(sd+cx*3.,f,11.); bool balc=!rear&&!g0&&r0<PB[st];
        vec2 wh; float yc; vec3 fr=vec3(.82); float dep=.16; float pattern=mod(s2,4.); bool door=false; float kind=0.; // 0 ventana 1 escaparate 2 persiana metálica 3 portal
        if(st==0||st==1){wh=vec2(.55,1.25);yc=balc||g0?1.32:1.75;if(st==1)wh.y=1.35;fr=st==0?vec3(.13,.07,.035):(sd<120.?vec3(.7):vec3(.1,.16,.12));dep=.26;}
        else if(st==2){wh=vec2(pattern<1.?min(bw*.36,1.3):.78,.62);yc=1.62;if(balc){wh=vec2(min(bw*.33,1.05),1.08);yc=1.12;}fr=pattern>2.5?vec3(.22,.13,.08):vec3(.78);}
        else if(st==3){wh=vec2(bw*.46,1.2);yc=1.3;fr=vec3(.3);dep=.1;}
        else if(st==4||st==9){wh=vec2(r0>.6?.5:.75,.66);yc=1.6;if(balc){wh=vec2(.8,1.08);yc=1.12;}fr=sd<90.?vec3(.8):sd<170.?vec3(.17,.09,.05):vec3(.55,.42,.28);dep=.18;}
        else if(st==6){wh=vec2(bw*.47,ch*.36);yc=ch*.52;fr=vec3(.25,.27,.28);dep=.05;}
        else if(st==7){wh=vec2(.68,.58);yc=1.6;if(balc){wh=vec2(1.05,1.08);yc=1.12;}}
        else if(st==8){wh=vec2(.6,1.7);yc=min(5.2,ch*.6);dep=.5;fr=vec3(.12,.09,.06);}
        else if(st==10){wh=vec2(bw*.485,ch*.46);yc=ch*.5;fr=vec3(.45,.47,.42);dep=.04;}
        else {wh=vec2(1.1,.5);yc=ch-1.;fr=vec3(.4);if(g0&&r0<.35){wh=vec2(min(bw*.38,2.),1.9);yc=1.95;kind=2.;}}
        if(rear&&st!=6&&st!=10){wh=min(wh,vec2(.55,.55));yc=1.65;dep=.12;}
        if(g0&&!rear){ if(shop){wh=vec2(bw*.42,1.32);yc=1.42;kind=1.;dep=.12;fr=mix(vec3(.12),vec3(.6),step(.5,r0)); if(r0<.16){kind=3.;wh=vec2(.75,1.25);yc=1.27;} else if(r0<.36||(uNight>.6&&r1<.62)){kind=2.;}}
          else if(st!=5&&st!=8&&st!=10){ if(cx==floor(nb*.5)){kind=3.;wh=vec2(.55,1.15);yc=1.17;} else if((st==4||st==9||st==7)&&r0<.42){kind=2.;wh=vec2(min(bw*.42,1.35),1.2);yc=1.22;} else if(st==0||st==1){yc=1.75;wh.y=1.15;} } }
        if(st==8&&r0>.55)wh=vec2(0.);
        float px=max(fwidth(uv.x),fwidth(uv.y))*.75; vec2 q=vec2(fx,fy-yc); float d=bx(q,wh); if(st==8&&q.y>0.)d=max(abs(q.x)-wh.x,length(q*vec2(1.,.55))-wh.x*1.5);
        if(roofz)d=1.; 
        // relieves de la fachada
        if(st<2&&!rear){float ad=abs(d-.12);float sm=smoothstep(.12+px,.12-px,ad)*step(.0,d);vec4 ca=tA(1.,wuv/2.4),cb=tB(1.,wuv/2.4);float cor=max(smoothstep(.5+px,.5-px,min(uv.x,W-uv.x)),smoothstep(.75+px,.75-px,uv.y));sm=max(sm,cor);col=mix(col,ca.rgb*1.15,sm);bump.xy=mix(bump.xy,cb.xy,sm);}
        else if((st==2||st==7||st==4||st==9)&&!roofz){ if(mod(s2,16.)<9.){float zc=smoothstep(.95+px,.95-px,uv.y);vec3 zz=mod(s2,3.)<1.?vec3(.16,.15,.15):mod(s2,3.)<2.?base*.42:vec3(.38,.32,.26);col=mix(col,zz*(.8+.3*sa.g),zc);ro=mix(ro,.55,zc);} if(st!=4&&fl>2.5&&!g0){float sl=smoothstep(.2+px,.2-px,abs(fy-.04));col=mix(col,mix(base*1.12,vec3(.5),step(8.,s2/16.)*.4),sl*.75);}
          float sill=smoothstep(px,-px,bx(q+vec2(0.,wh.y+.05),vec2(wh.x+.1,.045)));col=mix(col,vec3(.6,.58,.54),sill);col*=1.-.35*smoothstep(.9,0.,-(q.y+wh.y))*step(q.y,-wh.y)*step(abs(q.x),wh.x+.08)*vn(vec2(uv.x*9.,sd))*near;}
        if(shop&&g0){float bd=smoothstep(px,-px,abs(uv.y-3.3)-.42);col=mix(col,mix(vec3(.12),base*.7,step(.4,r1)),bd*.85);}
        // cristal: el fondo está retranqueado, con paralaje y sombra de la jamba
        vec3 vt=vec3(dot(-V_,Tn),-V_.y,dot(V_,wN)); vt.z=max(vt.z,.06); vec2 qp=q+vt.xy/vt.z*dep*near; float dg=bx(qp,wh); if(st==8&&q.y>0.)dg=d; float in1=smoothstep(px,-px,d);
        vec3 lt=vec3(dot(uSunDir,Tn),uSunDir.y,dot(uSunDir,wN)); 
        if(in1>.001){ vec3 c2; float r_=.6; vec3 em=vec3(0.); vec3 b2=vec3(0.); float sunm=1.;
          if(dg>0.&&near>.02){ c2=col*.92; b2=abs(qp.x)>wh.x?vec3(-sign(qp.x),0.,0.)*1.5:vec3(0.,-sign(qp.y),0.)*1.5; sunm=.35; r_=.9; }
          else { vec2 qs=qp+lt.xy/max(lt.z,.05)*dep; sunm=mix(1.,smoothstep(.02,-.02,bx(qs,wh)),near); 
            float fw=kind>.5&&kind<1.5?.05:.055; float mu=st==3||st==6||st==10?1.:abs(qp.x); if(st==0||st==1)mu=min(abs(qp.x),abs(abs(qp.y-.15)-.42)+.018); if(kind==1.)mu=abs(abs(qp.x)-wh.x*.38); float fm=max(smoothstep(-fw-px,-fw+px,dg),smoothstep(.028+px,.028-px,mu));
            bool lit=false; float night=smoothstep(.25,.9,uNight); vec3 warm=mix(vec3(1.,.62,.3),mix(vec3(1.,.82,.58),vec3(.75,.88,1.),step(.72,r2)),step(.3,r2));
            if(kind==2.){ float sl=fract(fy*9.);c2=mix(vec3(.5,.51,.52),mix(vec3(.16,.2,.26),vec3(.42,.3,.2),step(.6,r2)),step(.45,r1))*(.62+.5*smoothstep(0.,.35,sl)*smoothstep(1.,.8,sl)); b2=vec3(0.,(sl-.5)*.9*near,0.); r_=.45; metalnessFactor=.25; fm=smoothstep(-.04-px,-.04+px,dg); fr=vec3(.3); }
            else if(kind==3.){ vec4 wd=tA(12.,qp.yx/1.6); c2=sd<140.?wd.rgb*1.3:vec3(.06,.07,.07)+wd.g*.05; vec4 wb=tB(12.,qp.yx/1.6); b2=vec3(wb.y,wb.x,0.)*near; r_=.4; if(st>1&&st!=4&&abs(qp.x)<.6*wh.x&&qp.y>-.5){c2=vec3(.02);r_=.08; em=warm*.9*night;} }
            else { // interior mapping
              float bl=(st==2||st==7||st==4||st==9)?(r1<.3?0.:r1<.62?(r2*.9):r1>.93?1.:.0):0.; float by=wh.y-bl*2.*wh.y; bool blind=qp.y>by&&bl>.02;
              if(blind){ float sl=fract(fy*16.);c2=(r2<.5?vec3(.72,.7,.65):vec3(.45,.33,.22))*(.7+.35*smoothstep(0.,.4,sl)); b2=vec3(0.,(sl-.5)*.6*near,0.); r_=.6; }
              else { vec3 dn=normalize(vec3(vt.xy,vt.z)); float li; vec3 rm=vec3(.25); li=.8; float dp=kind==1.?5.5:3.8; if(uMirPass<.5&&dist<260.)rm=room(vec2(fx,fy-ch*.5)+vt.xy/vt.z*dep*near,vec2(bw,ch)*.5,dp,dn,r1,r2,kind,li);
                if(st!=6&&st!=10&&kind<.5){float cu=step(.5,r2)*smoothstep(.42,.5,abs(qp.x)/wh.x*.5+r1*.18);rm=mix(rm,vec3(.7,.66,.6)*(.8+.2*sin(qp.x*60.)),cu*.9);}
                float on=kind==1.?step(.25,r1):st==6?step(rh(sd,f,2.),.45):step(r2*.6+r1*.4,.36); lit=on>.5; 
                em=rm*(uAmb*vec3(.30,.27,.22)+uSunCol*(.012+.03*sat(lt.z)))*li+rm*warm*li*on*(night*(kind==1.?.62:.5)*(.6+.6*r1)+(1.-night)*(kind==1.?.34:.05)); c2=vec3(.012,.015,.017); if(st==6)c2=vec3(.01,.03,.04); r_=.045; b2=vec3(vn(wuv*.9+r1*40.)-.5,vn(wuv*.8+9.)-.5,0.)*.018;
                if(st==10){ vec3 tint=mix(vec3(.55,.5,.08),vec3(.2,.33,.12),step(.5,rh(cx,f,4.)));float lf=smoothstep(.5,.62,fbm(vec2(uv.x*.55,uv.y*.35)+3.)+.25*abs(sin((uv.x+uv.y*.6)*1.4)));c2=mix(tint*.4,vec3(.05,.12,.05),lf);em*=mix(vec3(1.,.95,.5),vec3(.4,.7,.3),lf); } if(st==3||st==6)specularBoost=1.; } }
            c2=mix(c2,fr*(.8+.2*sa.g),fm); em*=1.-fm; r_=mix(r_,.4,fm); b2*=1.-fm; }
          col=mix(col,c2,in1); ro=mix(ro,r_,in1); bump=mix(bump,b2,in1); lpSunMul=mix(1.,sunm,in1); lpExtra+=em*in1; lpAO=mix(lpAO,1.,in1); specW=in1*step(r_,.2); }
        else { float so=smoothstep(.16,0.,d)*near; lpAO*=1.-.12*so; }
        // remates: la sombra que arroja la cornisa
        if(lt.z>0.&&st<3){float sd_=lt.y/max(lt.z,.08)*.2; if(uv.y<Hh-.95&&uv.y>Hh-.95-sd_)lpSunMul*=.35;}
      }
      lpAO*=mix(.55,1.,smoothstep(0.,9.,uv.y)); nW=normalize(Tn*bump.x+vec3(0.,1.,0.)*bump.y+wN); if(back)nW=wN;
    }
    diffuseColor.rgb=col*mix(1.,.72,uWet*sat(wN.y+.45)); roughnessFactor=ro; normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`.replace('int st=int', 'float specularBoost=0.,specW=0.; int st=int'),
    light: 'reflectedLight.indirectSpecular*=1.+specW*(.8+specularBoost*2.2); reflectedLight.directSpecular*=1.+specW*.6;'
  });
}
export function detailMaterial() {
  return std({ roughness: 1, side: T.DoubleSide }, { va: 'attribute vec4 aM,aK; attribute vec2 aF; flat varying float vI; varying vec2 vF; varying vec4 vK;', vs: 'vI=aM.x;vF=aF;vK=aK;', fa: 'flat varying float vI; varying vec2 vF; varying vec4 vK;',
    fs: /* glsl */`vec3 c=vK.rgb*vK.rgb; float r_=.85; int id=int(vI+.5); vec3 nW=wN; float px=fwidth(vF.x);
    if(id==0){vec4 a=tA(0.,vWP.xz*.33+vWP.y*.33);c*=a.rgb*1.1;} else if(id==1){ float b=abs(fract(vF.x*8.)-.5); float m=max(step(.5-.09,b),max(step(.95,vF.y),step(vF.y,.06))); if(px*8.>.7){ if(ign(gl_FragCoord.xy)>.3)discard; } else if(m<.5)discard; r_=.4;metalnessFactor=.6; }
    else if(id==2){vec4 a=tA(12.,vF.yx*.6);c=a.rgb*1.1;r_=a.a;} else if(id==3){float t=fract(vF.x*4.5);c*=.6+.5*sin(t*3.14);nW=normalize(wN+vec3(0.,0.,1.)*(t-.5)*.8);}
    else if(id==4){float m=smoothstep(.03,.05,abs(fract(vF.x/.9)-.5)*-.9+.45);c=mix(vec3(.75),vec3(.03,.04,.045),m);r_=mix(.4,.06,m);lpExtra+=m*uNight*step(.7,h21(floor(vWP.xz*.3)+floor(vWP.y*.33)))*vec3(.6,.42,.22);}
    else if(id==5){r_=.42;} else if(id==8){float q=vn(vWP.xz*9.+vWP.y*7.)*.6+vn(vWP.xz*23.+vWP.y*17.)*.4;c=mix(vec3(.012,.03,.008),vec3(.09,.15,.035),q*q*1.5);nW=normalize(wN+vec3(vn(vWP.xz*17.+vWP.y*9.)-.5,vn(vWP.zy*15.)-.3,vn(vWP.zx*16.+vWP.y*11.)-.5)*1.3);lpAO=.45+q*.6;} else if(id==9){vec2 q=vec2(vF.x*6.+vF.y*9.,vF.x*6.-vF.y*9.);float b=max(abs(fract(q.x)-.5),abs(fract(q.y)-.5));if(fwidth(q.x)>.6?ign(gl_FragCoord.xy)>.25:b<.43)discard;r_=.4;metalnessFactor=.7;} else if(id==7){vec4 a=tA(1.,vec2(dot(vWP.xz,vec2(-wN.z,wN.x)),vWP.y)/2.4),b=tB(1.,vec2(dot(vWP.xz,vec2(-wN.z,wN.x)),vWP.y)/2.4);c*=a.rgb*2.6;r_=a.a;nW=normalize(vec3(-wN.z,0.,wN.x)*b.x+vec3(0.,1.,0.)*b.y+wN);} else {c=mix(c,vec3(.78,.76,.7),step(.5,fract(vF.x*2.6)));r_=.9;lpExtra+=c*uSunCol*.03*sat(uSunDir.y);}
    diffuseColor.rgb=c;roughnessFactor=r_;normal=normalize((viewMatrix*vec4(nW,0.)).xyz);` });
}
