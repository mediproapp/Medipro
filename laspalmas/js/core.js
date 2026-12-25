// Uniformes y GLSL compartidos por todos los materiales: sombras en cascada con penumbra variable (PCSS),
// farolas, faros, humedad y perspectiva aérea.
import * as T from '../vendor/three.module.js';

export const U = {
  uTime: { value: 0 }, uWet: { value: 0 }, uPud: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 },
  uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Vector3(1, 1, 1) }, uAmb: { value: new T.Vector3(.3, .35, .4) },
  uFogCol: { value: new T.Vector3(.6, .7, .8) }, uFogSun: { value: new T.Vector3(1, .9, .7) }, uFogD: { value: .00012 },
  uSM: { value: null }, uSMat: { value: [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()] },
  uSWorld: { value: new T.Vector3(40, 140, 500) }, uSRange: { value: new T.Vector3(400, 600, 1500) }, uSTexel: { value: new T.Vector3() }, uShTaps: { value: 12 },
  uLamp: { value: null }, uLampC: { value: new T.Vector3(0, 0, 320) },
  uHLp: { value: [new T.Vector3(), new T.Vector3()] }, uHLd: { value: new T.Vector3(1, 0, 0) }, uHLi: { value: 0 },
  uMir: { value: null }, uMirM: { value: new T.Matrix4() }, uMirOn: { value: 0 }, uMirPass: { value: 0 }, uMirP: { value: new T.Vector4(0, 1, 0, 0) },
  uTA: { value: null }, uTB: { value: null }, uOA: { value: null }, uOI: { value: null }, uOF: { value: null }, uCarP: { value: new T.Vector3() }
};

export const GLSL = /* glsl */`
precision highp sampler2DArray;
uniform float uTime,uWet,uPud,uRain,uNight,uFogD,uHLi,uMirOn,uMirPass; uniform int uShTaps;
uniform vec3 uSunDir,uSunCol,uAmb,uFogCol,uFogSun,uSWorld,uSRange,uSTexel,uLampC,uHLd,uHLp[2],uCarP;
uniform highp sampler2D uSM; uniform mat4 uSMat[3]; uniform sampler2D uLamp,uMir; uniform mat4 uMirM;
uniform sampler2DArray uTA,uTB; uniform vec4 uMirP;
#define sat(x) clamp(x,0.,1.)
uint uh(uint a,uint b,uint c){uint x=a*374761393u+b*668265263u+c*2246822519u;x=(x^(x>>13))*1274126177u;return x^(x>>16);}
float rh(float a,float b,float c){return float(uh(uint(int(a)+4096),uint(int(b)+4096),uint(int(c)+4096))&65535u)/65535.;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3)*.08;}
uniform sampler2DArray uOA; uniform sampler2D uOF; uniform highp sampler2D uOI;
/** ortofoto real: bloques cercanos a 47 cm y mosaico lejano a 3,2 m; .a = 0 si no hay cobertura */
vec4 orto(vec2 p,float bias){ vec2 b=p/480.,f=(p-vec2(-4800.,-5280.))/vec2(9600.,12960.); if(f.x<0.||f.y<0.||f.x>1.||f.y>1.)return vec4(0.); vec2 dx=dFdx(b)*bias,dy=dFdy(b)*bias; float l=texelFetch(uOI,ivec2(floor(b))+ivec2(10,11),0).r; vec3 c=l>.5?textureGrad(uOA,vec3(clamp(fract(b),.0006,.9994),l-1.),dx,dy).rgb:textureLod(uOF,f,max(0.,log2(max(length(dx),length(dy))*150.))).rgb; float ok=step(.05,c.r+c.g+c.b); return vec4(pow(c,vec3(2.2)),ok); }
/** igual, con desenfoque fijo en metros */
vec4 ortoM(vec2 p,float m){ vec2 b=p/480.,f=(p-vec2(-4800.,-5280.))/vec2(9600.,12960.); if(f.x<0.||f.y<0.||f.x>1.||f.y>1.)return vec4(0.); float l=texelFetch(uOI,ivec2(floor(b))+ivec2(10,11),0).r; vec3 c=l>.5?textureLod(uOA,vec3(clamp(fract(b),.002,.998),l-1.),max(0.,log2(m/.469))).rgb:textureLod(uOF,f,max(0.,log2(m/3.2))).rgb; return vec4(pow(c,vec3(2.2)),step(.05,c.r+c.g+c.b)); }
float lpShadow(vec3 wp,vec3 N){
  float ndl=dot(N,uSunDir); if(ndl<=0.)return 0.;
  for(int c=0;c<3;c++){
    vec3 s=(uSMat[c]*vec4(wp+N*uSTexel[c]*(1.+2.5*sqrt(1.-ndl*ndl)),1.)).xyz;
    vec2 e=abs(s.xy*2.-1.);
    if(max(e.x,e.y)>.96||s.z>1.||s.z<0.)continue;
    vec2 org=vec2(c==1?.5:0.,c==2?.5:0.); 
    float a=ign(gl_FragCoord.xy)*6.2831853,bs=0.,bn=0.; float inv=.5/uSWorld[c];
    float z=s.z-.00004*float(c+1);
    float sr=clamp(6.*.03*inv*20./20.,1.5*uSTexel[c]*inv,.03);
    int nb=uMirPass>.5?3:6;
    for(int i=0;i<nb;i++){float r=sqrt((float(i)+.5)/float(nb))*sr,t=a+float(i)*2.4;
      float d=texture(uSM,org+(clamp(s.xy+vec2(cos(t),sin(t))*r*2.,.002,.998))*.5).r; if(d<z){bs+=d;bn++;}}
    if(bn<.5)return 1.;
    float pen=max((z-bs/bn)*uSRange[c]*.022,uSTexel[c]*1.1);
    float rad=min(pen,1.6)*inv*2.; int n=uMirPass>.5?4:uShTaps; float v=0.;
    for(int i=0;i<n;i++){float r=sqrt((float(i)+.5)/float(n))*rad,t=a+float(i)*2.4;
      v+=step(z,texture(uSM,org+clamp(s.xy+vec2(cos(t),sin(t))*r,.002,.998)*.5).r);}
    return v/float(n);
  }
  return 1.;
}
vec4 lpLampRaw(vec2 xz){vec2 u=(xz-uLampC.xy)/uLampC.z+.5;vec2 e=abs(u*2.-1.);float f=1.-smoothstep(.85,1.,max(e.x,e.y));return f<=0.?vec4(0.):texture(uLamp,u)*f;}
vec3 lpLamp(vec3 wp,vec3 N){
  vec4 l=lpLampRaw(wp.xz+N.xz*1.4); float w=max(l.r,max(l.g,l.b)); if(w<.0005)return vec3(0.);
  float y=wp.y-l.a/w; l.rgb/=1.+w*.75; return l.rgb*1.05*sat(1.-(y-1.)/9.5)*(.45+.55*sat(N.y*.7+.3*(1.-abs(N.y))+.2));
}
float lpBeam(vec3 d,float r){                       // haz de cruce: corte horizontal y caída suave
  float f=dot(d,uHLd); if(f<.2)return 0.; vec3 s=normalize(cross(uHLd,vec3(0,1,0))); vec3 u=cross(s,uHLd);
  float h=dot(d,s)/f,v=dot(d,u)/f;
  return (exp(-h*h*5.)*.45+exp(-h*h*34.)*.9)*smoothstep(.03,-.035,v)*exp(-max(-v-.06,0.)*3.2)/(1.+r*r*.0045);
}
vec3 lpHead(vec3 wp,vec3 N){
  if(uHLi<.01)return vec3(0.); vec3 c=vec3(0.);
  for(int i=0;i<2;i++){vec3 d=uHLp[i]-wp;float r=length(d);if(r>120.)continue;d/=r;c+=lpBeam(-d,r)*sat(dot(N,d)*1.4+.06);}
  return c*vec3(1.,.95,.86)*uHLi;
}
vec3 lpFog(vec3 col,vec3 wp){
  vec3 v=wp-cameraPosition;float d=length(v);v/=d;
  float h=exp(-max(wp.y+cameraPosition.y,0.)*.0016);float f=1.-exp(-d*uFogD*h-pow(d*uFogD*.55,2.));
  float m=pow(sat(dot(v,uSunDir)),6.);return mix(col,mix(uFogCol,uFogSun,m*.8),f);
}
vec4 tA(float l,vec2 u){vec4 t=texture(uTA,vec3(u,l));t.rgb*=t.rgb;return t;}
vec4 tB(float l,vec2 u){vec4 t=texture(uTB,vec3(u,l));t.xy=t.xy*2.-1.;return t;}     // normal.xy, ao, altura
`;

let uid = 0;
/** Añade la iluminación del juego a un material estándar. h: {va,vn,vs,fa,fs,light} trozos de GLSL */
export function enhance(mat, h = {}) {
  const key = 'lp' + (uid++);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, h.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;\n' + (h.va || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (h.vn || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (h.vs || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_=vec4(transformed,1.); vec3 n_=objectNormal;
        #ifdef USE_INSTANCING
          w_=instanceMatrix*w_; n_=mat3(instanceMatrix)*n_;
        #endif
        vWP=(modelMatrix*w_).xyz; vWN=mat3(modelMatrix)*n_; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;\n' + GLSL + (h.fa || ''))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wN=normalize(vWN)*(gl_FrontFacing?1.:-1.); float lpAO=1.,lpSunMul=1.; vec3 lpExtra=vec3(0.); vec3 V_=normalize(cameraPosition-vWP);
        ${h.fs || ''}`)
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=lpShadow(vWP,wN)*lpSunMul;'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float wn2_; { vec3 wn2=normalize((vec4(normal,0.)*viewMatrix).xyz); wn2_=wn2.y; vec3 L_=lpLamp(vWP,wn2)+lpHead(vWP,wn2);
          reflectedLight.directDiffuse+=L_*material.diffuseContribution*1.1;
          vec3 hv=normalize(V_+vec3(0,1,0)); reflectedLight.directSpecular+=L_*pow(sat(dot(wn2,hv)),mix(180.,6.,material.roughness))*(1.-material.roughness)*.35; }
        reflectedLight.indirectDiffuse+=(uNight*vec3(.030,.026,.024)+uSunCol*sat(uSunDir.y*2.)*vec3(.050,.045,.038)*(1.-uNight))*(.6+.4*wn2_)*material.diffuseContribution; reflectedLight.indirectDiffuse*=lpAO; reflectedLight.indirectSpecular*=mix(1.,lpAO,.8); ${h.light || ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight+=lpExtra; ${h.out || ''}
        #include <opaque_fragment>
        gl_FragColor.rgb=lpFog(gl_FragColor.rgb,vWP); gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(60.)); ${h.post || ''}`);
  };
  return mat;
}
export const std = (p, h) => enhance(new T.MeshStandardMaterial(p), h);
export const phys = (p, h) => enhance(new T.MeshPhysicalMaterial(p), h);

/** Gemelo que solo se dibuja en el mapa de sombras (capa 1). */
export const depthMat = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
export function shadowTwin(m, mat = depthMat) {
  let t;
  if (m.isInstancedMesh) { t = new T.InstancedMesh(m.geometry, mat, 1); t.instanceMatrix = m.instanceMatrix; t.count = m.count; t.frustumCulled = false; }
  else { t = new T.Mesh(m.geometry, mat); }
  t.layers.set(1); m.userData.twin = t; m.add(t); t.matrixAutoUpdate = false; return t;
}
