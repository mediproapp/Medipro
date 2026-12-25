// Atmósfera (dispersión simple de Rayleigh/Mie) horneada en un mapa equirrectangular + nubes, sol, luna y estrellas; y luz basada en imagen (IBL).
import * as T from '../vendor/three.module.js';
import { U } from './core.js';
const LUT = /* glsl */`
precision highp float; in vec2 v; out vec4 o; uniform vec3 sun; uniform float haze,dust;
const float R=6371e3,A=6471e3; float sph(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
void main(){float az=(v.x-.5)*6.2831853,el=v.y*1.5707963;el=el*el/1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)),p=vec3(0.,R+60.,0.);
 float t=sph(p,d,A);const int N=24;vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),oz=vec3(.65e-6,1.88e-6,.085e-6);vec3 bM=mix(vec3(6e-6),vec3(1.6e-5,1.15e-5,.6e-5),dust)*haze;
 vec3 sR=vec3(0.),sM=vec3(0.);float oR=0.,oM=0.,pt=0.;for(int i=0;i<N;i++){float x=(float(i)+1.)/float(N);x*=x;float ds=t*x-pt,m=pt+ds*.5;pt=t*x;vec3 q=p+d*m;float h=length(q)-R;
  float hr=exp(-h/8000.)*ds,hm=exp(-h/1200.)*ds;oR+=hr;oM+=hm;float g=sph(q,sun,R);float tl=sph(q,sun,A);float lR=0.,lM=0.;for(int j=0;j<6;j++){float l=tl*(float(j)+.5)/6.;float hh=length(q+sun*l)-R;lR+=exp(-max(hh,0.)/8000.);lM+=exp(-max(hh,0.)/1200.);}
  lR*=tl/6.;lM*=tl/6.;float vis=smoothstep(-.02,.0,dot(normalize(q),sun)+sqrt(max(1.-R*R/dot(q,q),0.)));vec3 a=exp(-(bR+oz)*(oR+lR)-bM*1.1*(oM+lM));sR+=a*hr*vis;sM+=a*hm*vis;}
 float mu=dot(d,sun),g=.76;float pR=.0597*(1.+mu*mu),pM=.119*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
 vec3 c=22.*(sR*bR*pR+sM*bM*pM);c+=22.*sR*bR*.028*vec3(1.1,1.,.95);c+=vec3(.0011,.0016,.0032);o=vec4(c,1.);}`;
const DOME = /* glsl */`
precision highp float; in vec3 vd; out vec4 o; uniform sampler2D lut; uniform vec3 uSunDir,uSunCol,uAmb,sunD,moonD,uFogCol; uniform float uTime,cover,uNight,env,cdark,lite;
float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
vec3 sky(vec3 d){float el=asin(clamp(d.y,0.,1.));return texture(lut,vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(el/1.5707963))).rgb;}
float cl(vec2 p){float b=fb(p*.62);return smoothstep(1.-cover,1.-cover+.17,b*.74+fb(p*2.9+b)*.39);}
void main(){vec3 d=normalize(vd);vec3 c=sky(vec3(d.x,max(d.y,.0),d.z)); if(env<.5){float l_=dot(c,vec3(.3,.5,.2)); c=mix(vec3(l_),c,1.12)*mix(1.,1.7,(1.-uNight)*(1.-cdark));}
 float mu=dot(d,sunD);if(env<.5){float ds=smoothstep(.99996,.99998,mu);c+=ds*uSunCol*(uNight<.5?24.:0.);}
 if(uNight>.02&&d.y>0.&&env<.5){vec2 s=vec2(atan(d.z,d.x)*140.,d.y*240.);vec2 i=floor(s);float r=H(i);vec2 f=fract(s)-.5-(vec2(H(i+3.),H(i+7.))-.5)*.6;c+=step(.985,r)*smoothstep(.16,.0,length(f))*uNight*(.25+H(i+9.))*.5*(1.-.5*sin(uTime*2.+r*900.)*.3);
  float m=dot(d,moonD);c+=smoothstep(.99990,.99993,m)*vec3(1.6,1.55,1.4)*uNight*(.7+.3*n(d.xz*300.));c+=pow(max(m,0.),900.)*vec3(.05,.055,.07)*uNight;}
 if(d.y>.012&&cover>.01){vec2 p=d.xz/(d.y+.09)*1.15+uTime*vec2(-.0022,.0032);float a=cl(p);if(a>.001){vec2 l=uSunDir.xz/(uSunDir.y+.35)*.13;float sh=cl(p+l)*.6+cl(p+l*2.2)*.4;
  float lit=exp(-sh*1.05)*(1.-cdark*.75);vec3 cc=uSunCol*mix(.62,.1,cdark)*(lit*(.75+1.8*pow(max(mu,0.),12.)*(1.-a*.7)))+uAmb*(.75-.35*cdark)*(1.1-sh*.35);
  float f=smoothstep(.012,.16,d.y);c=mix(c,mix(c,cc,f),a*.96);}}
 if(d.y<.02){c=mix(uFogCol,c,smoothstep(-.02,.02,d.y));if(env>.5)c=mix(c,uFogCol*.35,smoothstep(0.,-.25,d.y));}
 o=vec4(min(c,vec3(60.)),1.);}`;
export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.lut = new T.WebGLRenderTarget(256, 128, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter }); this.lut.texture.wrapS = T.RepeatWrapping;
    this.lm = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { sun: { value: new T.Vector3() }, haze: { value: 1 }, dust: { value: 0 } }, vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LUT, depthTest: false });
    this.ls = new T.Scene(); const q = new T.Mesh(new T.PlaneGeometry(2, 2), this.lm); q.frustumCulled = false; this.ls.add(q); this.lc = new T.Camera();
    const u = this.u = { lut: { value: this.lut.texture }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uAmb: U.uAmb, uFogCol: U.uFogCol, uTime: U.uTime, uNight: U.uNight, sunD: { value: new T.Vector3() }, moonD: { value: new T.Vector3() }, cover: { value: .4 }, cdark: { value: 0 }, env: { value: 0 }, lite: { value: 0 } };
    const mat = e => new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, depthWrite: false, depthTest: !e, uniforms: { ...u, env: { value: e } }, vertexShader: 'out vec3 vd;void main(){vd=mat3(modelMatrix)*position;vec4 p=projectionMatrix*viewMatrix*vec4(position*9000.+cameraPosition,1.);gl_Position=p.xyww;}', fragmentShader: DOME });
    const g = new T.SphereGeometry(1, 48, 24); this.dome = new T.Mesh(g, mat(0)); this.dome.frustumCulled = false; this.dome.renderOrder = 5; this.dome.layers.enable(2); scene.add(this.dome);
    this.es = new T.Scene(); const ed = new T.Mesh(g, mat(1)); ed.frustumCulled = false; this.es.add(ed);
    this.pm = new T.PMREMGenerator(renderer); this.sun = new T.DirectionalLight(0xffffff, 1); scene.add(this.sun, this.sun.target); this.scene = scene; this.buf = new Uint16Array(4);
  }
  /** h: hora local 0-24; w: ajustes de tiempo atmosférico */
  set(h, w) {
    const lat = 28.14 * Math.PI / 180, dec = .19, H = (h - 13.6) / 24 * 2 * Math.PI;      // mediodía solar canario ~13:36 en primavera
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), e = -Math.cos(dec) * Math.sin(H), nn = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
    const s = new T.Vector3(e, sy, -nn).normalize(), moon = new T.Vector3(-s.x * .6 + .35, Math.max(.45, -s.y), -s.z * .5 - .3).normalize();
    const f = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const night = 1 - f(-.09, .05, s.y), day = f(-.07, .25, s.y), up = Math.max(s.y, 0);
    this.lm.uniforms.sun.value.copy(s); this.lm.uniforms.haze.value = w.haze; this.lm.uniforms.dust.value = w.dust;
    this.r.setRenderTarget(this.lut); this.r.render(this.ls, this.lc); this.r.setRenderTarget(null);
    // transmitancia aproximada del sol
    const am = 1 / (up + .15 * Math.pow(93.9 - Math.acos(Math.min(1, up)) * 57.3, -1.253)), hz = .02 * w.haze + .05 * w.dust;
    const tr = [.052 + hz * .8, .112 + hz, .24 + hz * 1.4].map(k => Math.exp(-k * am)), I = 8.2 * f(-.03, .07, s.y) * w.sun;
    const isN = s.y < -.02; U.uSunDir.value.copy(isN ? moon : s); if (!isN && s.y < .035) { U.uSunDir.value.y = .035; U.uSunDir.value.normalize(); }
    U.uSunCol.value.set(tr[0] * I, tr[1] * I, tr[2] * I); if (isN) U.uSunCol.value.set(.05, .062, .09).multiplyScalar(w.sun * (.3 + .7 * night));
    const rd = (x, y) => { this.r.readRenderTargetPixels(this.lut, x, y, 1, 1, this.buf); return [0, 1, 2].map(i => T.DataUtils.fromHalfFloat(this.buf[i])); };
    const az = Math.floor((Math.atan2(s.z, s.x) / 6.2831853 + .5) * 255), z = rd(128, 110), z2 = rd(64, 80), hs = rd(az, 20), ho = rd((az + 128) % 256, 22), hq = rd((az + 64) % 256, 22);
    const g = w.gray, mixg = (a, k) => { const l = (a[0] + a[1] + a[2]) / 3; return a.map(v => v + (l * k - v) * g); };
    const amb = mixg([0, 1, 2].map(i => (z[i] + z2[i]) * .75), 1.5); U.uAmb.value.set(...amb);
    let fg = mixg([0, 1, 2].map(i => ho[i] * .5 + hq[i] * .5), .9), fs = mixg(hs, .9); if (w.dust) { const l = (fg[0] + fg[1] + fg[2]) / 3 * 1.15; fg = [l * 1.15, l * .95, l * .68]; fs = fs.map((v, i) => Math.min(v, fg[i] * 2.2)); } U.uFogCol.value.set(...fg); U.uFogSun.value.set(...fs.map((v, i) => Math.min(v, fg[i] * 3.5 + .5)));
    U.uFogD.value = w.fog; U.uNight.value = night; this.u.sunD.value.copy(s); this.u.moonD.value.copy(moon); this.u.cover.value = w.cover; this.u.cdark.value = w.gray;
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(100); this.sun.color.setRGB(1, 1, 1); this.sun.intensity = 1; this.sun.color.setRGB(U.uSunCol.value.x, U.uSunCol.value.y, U.uSunCol.value.z);
    if (this.env) this.env.dispose(); this.env = this.pm.fromScene(this.es, .02, .1, 20, { size: 128 }); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 1;
    this.night = night; this.day = day; this.sunY = s.y;
    return this;
  }
}
