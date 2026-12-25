// Cadena de render: sombras en cascada → reflexión planar → escena HDR (MSAA) → oclusión ambiental + sombras de contacto + luz volumétrica → bloom → desenfoque de movimiento + ACES.
import * as T from '../vendor/three.module.js';
import { U, GLSL } from './core.js';
const VS = 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', G3 = T.GLSL3;
const quad = (fs, uniforms, extra = {}) => { const m = new T.ShaderMaterial({ glslVersion: G3, vertexShader: VS, fragmentShader: 'precision highp float;in vec2 v;out vec4 o;\n' + fs, uniforms, depthTest: false, depthWrite: false, ...extra }), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(); q.frustumCulled = false; s.add(q); return { m, s, u: uniforms }; };

export class Shadows {
  constructor(r, size) { this.r = r; this.size = size; this.rt = new T.WebGLRenderTarget(size, size, { format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.rt.depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = T.NearestFilter; U.uSM.value = this.rt.depthTexture; this.cams = [0, 1, 2].map(() => { const c = new T.OrthographicCamera(); c.layers.set(1); return c; }); this.n = 0; this.v = new T.Vector3(); this.last = new T.Vector3(); }
  render(scene, focus, fwd) {
    const r = this.r, W = U.uSWorld.value, half = this.size / 2, sun = U.uSunDir.value, B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), force = this.last.distanceToSquared(sun) > 1e-6; this.last.copy(sun);
    const bg = scene.background; r.setRenderTarget(this.rt); r.autoClear = false; r.setScissorTest(true);
    this.cams.forEach((c, i) => {
      if (!force && i === 1 && this.n % 2) return; if (!force && i === 2 && this.n % 5 !== 1) return;
      const w = W.getComponent(i), tx = 2 * w / half, D = 900; const f = this.v.copy(focus).addScaledVector(fwd, w * [.45, .5, .45][i]);
      c.left = c.bottom = -w; c.right = c.top = w; c.near = 0; c.far = D; c.up.set(0, Math.abs(sun.y) > .99 ? 0 : 1, Math.abs(sun.y) > .99 ? 1 : 0); c.position.copy(f).addScaledVector(sun, D * .5); c.lookAt(f); c.updateMatrixWorld();
      const inv = c.matrixWorld.clone().invert(), o = new T.Vector3(0, 0, 0).applyMatrix4(inv), dx = o.x - Math.round(o.x / tx) * tx, dy = o.y - Math.round(o.y / tx) * tx; c.translateX(dx); c.translateY(dy); c.updateMatrixWorld(); c.updateProjectionMatrix(); U.uSMat.value[i].copy(B).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse.copy(c.matrixWorld).invert()); U.uSRange.value.setComponent(i, D); U.uSTexel.value.setComponent(i, tx);
      const x = i === 1 ? half : 0, y = i === 2 ? half : 0; this.rt.viewport.set(x, y, half, half); this.rt.scissor.set(x, y, half, half); this.rt.scissorTest = true; r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, c);
    }); this.n++; r.setScissorTest(false); r.setRenderTarget(null); r.autoClear = true;
  }
}
export class Mirror {
  constructor(r, w, h) { this.r = r; this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.c = new T.PerspectiveCamera(); this.c.layers.set(2); U.uMir.value = this.rt.texture; this.pl = new T.Plane(); }
  render(scene, cam, p, n) {
    const c = this.c, V = new T.Vector3().setFromMatrixPosition(cam.matrixWorld), d = -n.dot(p); U.uMirP.value.set(n.x, n.y, n.z, d); if (n.dot(V) + d < .05) return;
    const refl = v => v.addScaledVector(n, -2 * (n.dot(v) + d)), rd = v => v.addScaledVector(n, -2 * n.dot(v)); const f = rd(new T.Vector3(0, 0, -1).transformDirection(cam.matrixWorld)), u = rd(new T.Vector3(0, 1, 0).transformDirection(cam.matrixWorld)); c.position.copy(refl(V.clone())); c.up.copy(u); c.lookAt(c.position.clone().add(f)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix);
    U.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.pl.set(n, d).applyMatrix4(c.matrixWorldInverse); const cp = new T.Vector4(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant + .02), e = c.projectionMatrix.elements, q = new T.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    U.uMirPass.value = 1; U.uMirOn.value = 0; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(scene, c); this.r.setRenderTarget(null); U.uMirPass.value = 0; U.uMirOn.value = 1;
  }
}
const REC = /* glsl */`uniform sampler2D tD; uniform mat4 iP,iV,P; uniform vec2 rs; vec3 vpos(vec2 u){float d=texture(tD,u).r;vec4 q=iP*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}`;
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.cam = new T.Camera(); const h = T.HalfFloatType, mk = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: h, depthBuffer: false, ...o });
    this.scene = new T.WebGLRenderTarget(4, 4, { type: h, samples: q.msaa, minFilter: T.LinearFilter }); this.scene.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); this.fx = mk(); this.fb = mk(); this.fc = mk(); this.B = Array.from({ length: 7 }, () => mk());
    const cu = this.cu = { tD: { value: this.scene.depthTexture }, iP: { value: new T.Matrix4() }, iV: { value: new T.Matrix4() }, P: { value: new T.Matrix4() }, rs: { value: new T.Vector2() } };
    this.pfx = quad('#define cameraPosition camP\nuniform vec3 camP;' + GLSL + REC + /* glsl */`
      uniform float vS,vL,aoI; uniform int nV,nA; uniform vec3 sV;
      float sh1(vec3 wp){for(int c=0;c<3;c++){vec3 s=(uSMat[c]*vec4(wp,1.)).xyz;vec2 e=abs(s.xy*2.-1.);if(max(e.x,e.y)>.97)continue;vec2 g=vec2(c==1?.5:0.,c==2?.5:0.);return step(s.z-.0004,texture(uSM,g+s.xy*.5).r);}return 1.;}
      void main(){ float dz=texture(tD,v).r; vec3 p=vpos(v); float n0=ign(gl_FragCoord.xy); float ao=1.,ct=1.; vec3 vol=vec3(0.);
       if(dz<1.){ vec3 a=vpos(v+vec2(rs.x,0.)),b=vpos(v-vec2(rs.x,0.)),c=vpos(v+vec2(0.,rs.y)),d=vpos(v-vec2(0.,rs.y)); vec3 dx=abs(a.z-p.z)<abs(b.z-p.z)?a-p:p-b,dy=abs(c.z-p.z)<abs(d.z-p.z)?c-p:p-d; vec3 n=normalize(cross(dx,dy)); float zl=-p.z;
        if(zl<220.){ float R=mix(.55,2.6,sat(zl/60.)),pr=min(R*P[1][1]*.5/zl,.22),s=0.; for(int i=0;i<nA;i++){float t=(float(i)+n0)/float(nA),an=n0*6.283+float(i)*2.4;vec2 o=vec2(cos(an)*P[0][0]/P[1][1],sin(an))*pr*t;vec3 q=vpos(v+o)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012*zl*.12-.012)/(l+.02*R)*smoothstep(R*R*2.2,0.,l);} ao=pow(sat(1.-s*aoI*1.6*R/float(nA)),1.35); ao=mix(ao,1.,smoothstep(120.,220.,zl));
         if(dot(n,sV)>.02&&zl<70.){ float len=.16+zl*.022; vec3 q=p+n*(.006+zl*.0012); for(int i=0;i<10;i++){vec3 k=q+sV*len*(float(i)+n0)/10.;vec4 h=P*vec4(k,1.);vec2 u=h.xy/h.w*.5+.5;float z=vpos(u).z;float df=z-k.z;if(df>.004+zl*.0006&&df<.12+zl*.012){ct=.0;break;}} ct=mix(ct,1.,smoothstep(45.,70.,zl)); } } }
       vec3 wp=(iV*vec4(p,1.)).xyz,rd=wp-camP;float L=length(rd);rd/=L;L=min(L,vL);float mu=dot(rd,uSunDir),ph=.06+.55*pow(.5+.5*mu,8.)+1.2*pow(max(mu,0.),40.); float st=L/float(nV);
       for(int i=0;i<nV;i++){float t=(float(i)+n0)*st;vec3 q=camP+rd*t;float dn=exp(-max(q.y-uCarP.y,0.)*.03);vec3 li=vec3(0.);if(uNight<.95)li+=uSunCol*.08*ph*sh1(q); if(uNight>.02){vec4 l=lpLampRaw(q.xz);float w=max(l.r,max(l.g,l.b));if(w>.001){float y=q.y-l.a/w;li+=l.rgb*.05*smoothstep(9.,6.5,y)*step(-1.,y);}} if(uHLi>.01){for(int k=0;k<2;k++){vec3 d=q-uHLp[k];float r=length(d);li+=vec3(1.,.95,.86)*uHLi*lpBeam(d/r,r)*.03;}} vol+=li*dn*st;}
       o=vec4(min(vol*vS,vec3(20.)),ao*mix(1.,ct,.55*smoothstep(0.,.2,dot(uSunCol,vec3(.3))*.3))); }`, { ...U, ...cu, camP: { value: new T.Vector3() }, vS: { value: 1 }, vL: { value: 160 }, aoI: { value: 1 }, nV: { value: q.vol }, nA: { value: q.ao }, sV: { value: new T.Vector3() } });
    this.blur = quad(REC + `uniform sampler2D t;uniform vec2 d;void main(){float z=vpos(v).z;vec4 s=texture(t,v)*1.;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 u=v+d*float(i);float k=exp(-float(i*i)*.12)*exp(-abs(vpos(u).z-z)*6./(1.-z*.12));s+=texture(t,u)*k;w+=k;}o=s/w;}`, { ...cu, t: { value: null }, d: { value: new T.Vector2() } });
    this.down = quad(`uniform sampler2D t;uniform vec2 d;uniform float f;vec3 g(vec2 u){vec3 c=min(texture(t,u).rgb,vec3(40.));if(f>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.6,3.,l)*.9+.1;c/=1.+l*.04;}return c;}void main(){vec3 c=g(v)*4.;c+=g(v+d*vec2(-1.,-1.))+g(v+d*vec2(1.,-1.))+g(v+d*vec2(-1.,1.))+g(v+d);o=vec4(c/8.,1.);}`, { t: { value: null }, d: { value: new T.Vector2() }, f: { value: 0 } });
    this.up = quad(`uniform sampler2D t;uniform vec2 d;uniform float k;void main(){vec3 c=texture(t,v).rgb*4.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)if(x!=0||y!=0)c+=texture(t,v+d*vec2(x,y)).rgb*(x==0||y==0?2.:1.);o=vec4(c/16.*k,1.);}`, { t: { value: null }, d: { value: new T.Vector2() }, k: { value: 1 } }, { blending: T.AdditiveBlending, transparent: true });
    this.fin = quad(REC + /* glsl */`uniform sampler2D tS,tF,tB; uniform mat4 pVP; uniform float ex,mb,time,bl,sat_,rain; uniform vec3 tint;
      vec3 aces(vec3 c){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}
      float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){ vec4 s0=texture(tS,v); vec3 c=s0.rgb; float z0=texture(tD,v).r; if(mb>.001&&s0.a>.5){ vec4 w=iV*vec4(vpos(v),1.);vec4 q=pVP*w;vec2 vel=clamp((v-(q.xy/q.w*.5+.5))*mb,vec2(-.045),vec2(.045)); if(length(vel)>.0012){float j=ig(gl_FragCoord.xy)-.5,n=1.;for(int i=0;i<8;i++){vec2 u=v+vel*((float(i)+j)/7.-.5);vec4 t=texture(tS,u);float k=step(.5,t.a);c+=t.rgb*k;n+=k;}c/=n;} }
       vec4 f=texture(tF,v); float lum=dot(c,vec3(.3,.6,.1)); c*=mix(f.a,1.,smoothstep(1.5,6.,lum)*.7); c+=f.rgb; c=mix(c,texture(tB,v).rgb,bl); c*=ex*tint;
       c=aces(c*1.35); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat_); vec2 q=v-.5; c*=1.-dot(q,q)*.42; c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c=mix(c,c*c*(3.-2.*c),.28); c+=(ig(gl_FragCoord.xy+fract(time)*61.)-.5)*.014; o=vec4(c,1.); }`,
      { ...cu, tS: { value: this.scene.texture }, tF: { value: this.fb.texture }, tB: { value: this.B[0].texture }, pVP: { value: new T.Matrix4() }, ex: { value: 1 }, mb: { value: 0 }, time: U.uTime, bl: { value: .07 }, sat_: { value: 1.08 }, rain: U.uRain, tint: { value: new T.Vector3(1.05, 1, .93) } });
    this.VP = new T.Matrix4();
  }
  resize(w, h) { this.w = w; this.h = h; this.scene.setSize(w, h); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); for (const t of [this.fx, this.fb, this.fc]) t.setSize(a, b); this.B.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.cu.rs.value.set(1 / w, 1 / h); }
  pass(p, rt) { this.r.setRenderTarget(rt); this.r.render(p.s, this.cam); }
  render(scene, cam, dt) {
    const r = this.r, q = this.q; r.setRenderTarget(this.scene); r.clear(); r.render(scene, cam);
    this.cu.iP.value.copy(cam.projectionMatrixInverse); this.cu.iV.value.copy(cam.matrixWorld); this.cu.P.value.copy(cam.projectionMatrix); this.pfx.u.camP.value.setFromMatrixPosition(cam.matrixWorld); this.pfx.u.sV.value.copy(U.uSunDir.value).transformDirection(cam.matrixWorldInverse); r.autoClear = false;
    this.pass(this.pfx, this.fx); const a = 1.4 / (this.w >> 1), b = 1.4 / (this.h >> 1); this.blur.u.t.value = this.fx.texture; this.blur.u.d.value.set(a, 0); this.pass(this.blur, this.fc); this.blur.u.t.value = this.fc.texture; this.blur.u.d.value.set(0, b); this.pass(this.blur, this.fb);
    let src = this.scene; this.B.forEach((t, i) => { this.down.u.t.value = src.texture; this.down.u.f.value = i ? 0 : 1; this.down.u.d.value.set(1 / src.width, 1 / src.height); this.pass(this.down, t); src = t; });
    for (let i = this.B.length - 1; i > 0; i--) { this.up.u.t.value = this.B[i].texture; this.up.u.d.value.set(1 / this.B[i].width, 1 / this.B[i].height); this.up.u.k.value = i === 1 ? 1 : 1.0; this.pass(this.up, this.B[i - 1]); }
    const f = this.fin.u; f.mb.value = q.mblur ? Math.min(1.2, .55 / 60 / Math.max(dt, .004)) : 0; if (!this.had) f.pVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.pass(this.fin, null); r.autoClear = true;
    f.pVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.had = !this.cut; this.cut = false;
  }
}
