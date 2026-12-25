// Arranque, bucle principal, controles e interfaz.
import { Monuments } from './monuments.js';
import { Ortho } from './ortho.js';
import * as T from '../vendor/three.module.js';
import { U } from './core.js';
import { bake } from './textures.js';
import { Sky } from './sky.js';
import { WEATHER } from './weather.js';
import { City } from './city.js';
import { Shadows, Mirror, Post } from './post.js';
import { Props } from './props.js';
import { Traffic } from './traffic.js';
import { Particles } from './particles.js';
import { landmarks } from './landmarks.js';
import { Sound } from './audio.js';
import { Player } from './player.js';
import { Rig, CAMS } from './camera.js';
import { Nav } from './nav.js';
import { CARS } from './cars.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const QUAL = {
  baja: { name: 'Baja', shadow: 2048, taps: 6, msaa: 0, vol: 5, ao: 5, mir: [384, 216], scale: .6, cars: 26, trees: .35, signs: 64, tex: 512, mblur: 0, R: 1 },
  media: { name: 'Media', shadow: 4096, taps: 9, msaa: 2, vol: 8, ao: 8, mir: [640, 360], scale: .85, cars: 44, trees: .6, signs: 128, tex: 1024, mblur: 1, R: 2 },
  alta: { name: 'Alta', shadow: 4096, taps: 14, msaa: 4, vol: 14, ao: 12, mir: [960, 540], scale: 1, cars: 64, trees: 1, signs: 224, tex: 1024, mblur: 1, R: 2 },
  ultra: { name: 'Ultra', shadow: 8192, taps: 20, msaa: 4, vol: 24, ao: 18, mir: [1280, 720], scale: 1.5, cars: 80, trees: 1.3, signs: 256, tex: 1024, mblur: 1, R: 3 }
};
const PLACES = {
  santacatalina: ['Parque Santa Catalina', 40, 60], canteras: ['Las Canteras', -560, 60], mesa: ['Mesa y López', -300, 560], espana: ['Plaza de España', -500, 690], isleta: ['La Isleta', 300, -1050], puerto: ['Castillo de la Luz', 434, -820],
  auditorio: ['Auditorio Alfredo Kraus', -1790, 1290], maritima: ['Avenida Marítima', 640, 2300], jardin: ['Ciudad Jardín', 380, 1900], triana: ['San Telmo y Triana', 1290, 3560], vegueta: ['Catedral y Vegueta', 1425, 4470], cristobal: ['San Cristóbal', 1500, 7050]
};
const COLS = ['#b01218', '#1f5fa8', '#e8e6e0', '#16181b', '#8d9398', '#3b4a45', '#e0a400', '#d4541c', '#0f6b62', '#5a2348'];
const S = { car: 'compacto', col: null, place: 'santacatalina', hour: 18.2, wx: 'despejado', q: matchMedia('(pointer:coarse)').matches ? 'baja' : 'media', dens: 60, assist: true, auto: true, snd: true, clock: false };
try { Object.assign(S, JSON.parse(localStorage.getItem('lpav') || '{}')); } catch { /* sin almacenamiento */ }
for (const [k, p] of [['car', 'id'], ['place', 'p'], ['wx', 'w'], ['q', 'q']]) if (Q.get(p)) S[k] = Q.get(p); if (Q.get('h')) S.hour = +Q.get('h');
if (!CARS[S.car]) S.car = 'compacto'; if (!PLACES[S.place]) S.place = 'santacatalina'; if (!WEATHER[S.wx]) S.wx = 'despejado'; if (!QUAL[S.q]) S.q = 'media';
const save = () => { try { localStorage.setItem('lpav', JSON.stringify(S)); } catch { /* sin almacenamiento */ } };

const fail = e => { console.error(e); window.done = 2; $('load').hidden = false; $('load').classList.remove('out'); $('lmsg').textContent = 'No se pudo iniciar el juego: ' + (e.message || e) + '. Hace falta un navegador con WebGL 2 y, si lo abres en tu equipo, un servidor local (lo explica el README).'; };
const prog = (v, m) => { $('lbar').style.width = (v * 100).toFixed(1) + '%'; if (m) $('lmsg').textContent = m; };
const tick = () => new Promise(r => setTimeout(r, 0));

let r, scene, cam, sky, city, sh, mir, post, props, tf, fx, snd, pl, rig, nav, extra = [], q = { ...QUAL[S.q] }, state = 'load', started = false, scale = 1, wet = { v: 0, pud: 0, rain: 0 }, camK = 0, ctl = { thr: 0, brk: 0, steer: 0, hb: 0 }, back = false, dirtySky = true, skyT = 0, refillT = 0, safe = null, sunk = 0, flipT = 0;

function resize() { const W = innerWidth, H = innerHeight; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const s = Math.min(q.scale, q.scale > 1 ? devicePixelRatio : 1) * scale; post.resize(Math.max(320, W * s | 0), Math.max(180, H * s | 0)); post.had = false; }
function gfx() { // cadena de render según la calidad
  if (sh) { sh.rt.dispose(); mir.rt.dispose(); for (const t of [post.scene, post.fx, post.fb, post.fc, ...post.B]) t.dispose(); }
  const mx = Math.min(q.shadow, r.capabilities.maxTextureSize); r.setPixelRatio(q.scale > 1 ? Math.min(devicePixelRatio, 2) : 1); sh = new Shadows(r, mx); sh.last.set(9, 9, 9); mir = new Mirror(r, ...q.mir); post = new Post(r, q); U.uShTaps.value = q.taps; city && (city.R = q.R); scale = 1; resize();
}
const target = () => q.cars * S.dens / 60 | 0;
function drive(e, d, i, s) { const p = tf.pos(e, d, i, s); return [p[0], p[1], Math.atan2(p[3], p[2])]; }
function spot(x, z, yaw) { // punto de carril legal más cercano
  const h = nav.near(x, z, e => nav.ok(e) && e.cl < 8 && e.L > 12) || nav.near(x, z, e => nav.ok(e)); const e = h.e, q0 = city.at(e, h.s); let d = 1; if (!e.ow) d = yaw === undefined ? (h.off >= 0 ? 1 : -1) : q0[2] * Math.cos(yaw) + q0[3] * Math.sin(yaw) >= 0 ? 1 : -1; const m = Math.min(e.L / 2, 9), s = clamp(d > 0 ? h.s : e.L - h.s, m, e.L - m); return drive(e, d, tf.nl(e, d) - 1, s);
}
function place(x, z, yaw) { pl.v.reset(x, z, yaw, city.height(x, z, 1e9)); pl.skids.cut(); rig.cut(); post.had = false; post.cut = true; safe = [x, z, yaw]; sunk = 0; flipT = 0; for (const c of tf.cars) if (!c.parked && Math.hypot(c.x - x, c.z - z) < 12) c.dead = true; tf.cars = tf.cars.filter(c => !c.dead); }
async function goto(x, z, yaw) { const p = yaw === undefined ? spot(x, z) : [x, z, yaw]; state = 'wait'; for (let i = 0; i < 900 && !city.ready(p[0], p[1]); i++) { city.update(p[0], p[1]); await new Promise(r => setTimeout(r, 20)); } place(...p); fill(); props.update(r, p[0], p[1], tf, sky.night, true); }
function fill() { const p = pl.v.p; for (let i = 0; i < 400 && tf.cars.filter(c => !c.parked).length < tf.max; i++) tf.spawn(p[0], p[2], false); }

const phys = {
  height: (x, z, y) => city.height(x, z, y), onRoad: (x, z) => city.onRoad(x, z), eachWall: (x, z, R, f) => { if (pl && city.height(pl.v.p[0], pl.v.p[2], pl.v.p[1]) - city.ground(pl.v.p[0], pl.v.p[2]) > 2.5) return; city.eachWall(x, z, R, f); },
  eachPole: (x, z, R, f) => { props.eachPole(x, z, R, f); for (const p of extra) if (Math.hypot(p[0] - x, p[1] - z) < R + p[2]) f(...p); },
  gnormal: (x, z) => { const h = city.height(x, z, pl.v.p[1]), e = 1.2, F = h - city.ground(x, z) > .6 ? (a, b) => city.height(a, b, pl.v.p[1]) : (a, b) => city.ground(a, b), a = F(x + e, z) - F(x - e, z), b = F(x, z + e) - F(x, z - e); if (Math.abs(a) > 2 || Math.abs(b) > 2) return [0, 1, 0]; const l = Math.hypot(a, 2 * e, b); return [-a / l, 2 * e / l, -b / l]; },
  grip: (x, z) => (city.onRoad(x, z) ? 1 : .86) * (1 - .27 * wet.v)
};

function setSky() { const w = WEATHER[S.wx]; sky.set(S.hour % 24, w); const a = U.uAmb.value, s = U.uSunCol.value, L = (a.x + a.y + a.z) / 3 + (s.x + s.y + s.z) / 3 * .3; post.fin.u.ex.value = clamp(1.5 / (L + .42), .3, 2.6 - 1 * w.wet * sky.night); post.fin.u.tint.value.set(...(w.dust ? [1.2, .98, .7] : [1.05, 1, .93])); post.pfx.u.vS.value = w.vol * .02 * (1 + sky.night * 1.5); dirtySky = false; }

async function boot() {
  const ctx = $('gl').getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!ctx) throw new Error('este navegador no tiene WebGL 2'); if (!window.Worker) throw new Error('este navegador no admite Web Workers');
  r = new T.WebGLRenderer({ canvas: $('gl'), context: ctx, antialias: false }); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = false; scene = new T.Scene(); cam = new T.PerspectiveCamera(56, innerWidth / innerHeight, .12, 30000); cam.layers.set(0);
  r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(new Error('la tarjeta gráfica se reinició; recarga la página y baja la calidad')); });
  city = new City(scene); city.R = q.R; const op = q.R < 2 ? 512 : 1024; city.ortho = new Ortho({ baja: 9, media: 12, alta: 20, ultra: 30 }[S.q] || 12, op); await city.ortho.init(); await city.load(v => prog(v * .6, `Descargando calles, edificios y relieve… ${Math.round(v * 100)} %`));
  prog(.62, 'Fabricando asfalto, estuco, cantería y adoquín…'); await tick();[U.uTA.value, U.uTB.value] = bake(r, q.tex); gfx();
  prog(.7, 'Calculando el cielo…'); await tick(); sky = new Sky(r, scene); setSky();
  prog(.74, 'Levantando 39.526 edificios…'); await tick(); const P0 = PLACES[S.place], px = +(Q.get('x') || P0[1]), pz = +(Q.get('z') || P0[2]); city.phys = phys;
  nav = new Nav(city); props = new Props(scene, city, q); tf = new Traffic(scene, city, { cars: target(), parked: 200 }); city.onTile = (a, b) => { tf.park(a, b); refillT = Math.max(refillT, .01); }; city.onDrop = (a, b) => tf.unpark(a, b);
  city.start(px, pz); city.w.onerror = e => fail(new Error('falló la generación de la ciudad: ' + (e.message || 'Web Worker bloqueado')));
  prog(.8, 'Plantando palmeras y colgando rótulos…'); await tick(); extra = landmarks(scene, city); city.mon = new Monuments(scene, city); extra.push(...city.mon.poles); fx = new Particles(scene); snd = new Sound(); pl = new Player(scene, phys, fx, snd); pl.set(S.car, S.col); rig = new Rig(cam, city);
  tf.sound = (k, x, z, j) => { const d = Math.hypot(x - pl.v.p[0], z - pl.v.p[2]), g = 1 / (1 + d * .08); if (k === 'claxon') snd.horn(.14 * g, .35); else if (k === 'choque') snd.hit(Math.min(1, j / 9000) * g); };
  const sp = spot(px, pz, Q.get('yaw') ? +Q.get('yaw') : undefined); let k = 0; while (!city.ready(sp[0], sp[1]) || (city.nChunks || 0) < 12 && !city.allChunks) { city.update(sp[0], sp[1]); prog(.8 + Math.min(.17, k++ * .0006)); await new Promise(r => setTimeout(r, 25)); }
  { const w = WEATHER[S.wx]; wet = { v: w.wet, pud: w.pud, rain: w.rain }; }
  apply(); await goto(...(Q.get('raw') ? [px, pz, +Q.get('yaw')] : sp)); prog(.98, 'Compilando sombreadores…'); await tick(); ui(); refresh();
  const hot = window.claude?.hot, st = d => { if (d && d.p) { Object.assign(S, d.S); refresh(); goto(...d.p).then(() => go()); } }; hot?.snapshot?.(() => started ? { S, p: [pl.v.p[0], pl.v.p[2], pl.v.yaw] } : {}); if (hot?.ready) hot.ready(st);
  state = 'menu'; if (Q.get('go')) go(); else $('menu').hidden = false; if (Q.get('cam')) rig.mode = +Q.get('cam'); prog(1); last = performance.now(); requestAnimationFrame(loop);
}
function apply() { pl.v.assist = S.assist; pl.v.auto = S.auto; tf.max = target(); snd.mute(!S.snd); }
function go() { started = true; $('menu').hidden = true; $('map').hidden = true; $('hud').hidden = false; state = 'play'; rig.cut(); post.had = false; if (S.snd && navigator.userActivation?.isActive !== false) { try { snd.init(); } catch { /* sin audio */ } } apply(); save(); $('gl').focus(); }
function menu() { state = 'pause'; $('menu').hidden = false; $('hud').hidden = true; $('go').textContent = 'Seguir'; snd.mute(true); refresh(); }

// ---------- bucle ----------
let last = 0, frames = 0, ft = 16, ftT = 0, hudT = 0;
function sim(dt) {
  const v = pl.v; v.step(dt, ctl); ctl.up = ctl.down = 0; tf.update(dt, v); tf.collidePlayer(v); if (tf.cars.length < 900 && Math.random() < .5) tf.spawn(v.p[0], v.p[2], true); pl.shift = 0;
  if (city.onRoad(v.p[0], v.p[2]) && v.w.every(w => w.ground) && v.up[1] > .9) { if (!safe || Math.hypot(safe[0] - v.p[0], safe[1] - v.p[2]) > 12) safe = [v.p[0], v.p[2], v.yaw]; }
  if (v.p[1] < -.6 && city.isSea(v.p[0], v.p[2])) { if (!sunk) { sunk = .001; snd.on && snd.hit(.5); for (let i = 0; i < 140; i++) fx.emit(3, v.p[0] + (Math.random() - .5) * 4, .1, v.p[2] + (Math.random() - .5) * 4, (Math.random() - .5) * 7, 3 + Math.random() * 7, (Math.random() - .5) * 7, 1.1 + Math.random(), .16, 0); toast('Al agua. La grúa te devuelve a la calzada.'); } v.v = v.v.map((a, i) => a * (1 - dt * 2.5) + (i === 1 ? dt * 6 : 0)); sunk += dt; if (sunk > 2.2) recover(); }
  else if (v.up[1] < .25 && Math.hypot(...v.v) < 1.5) { flipT += dt; if (flipT > 2.5) { recover(true); toast('Coche volcado: de vuelta al carril'); } } else flipT = 0; if (v.p[1] < -20 || !v.p.every(Number.isFinite)) recover();
}
function recover(rep) { const p = safe || [0, 0, 0], s = rep ? spot(pl.v.p[0], pl.v.p[2], pl.v.yaw) : spot(p[0], p[1], p[2]); place(...s); pl.repair(); }
function loop(t) {
  requestAnimationFrame(loop); const raw = Math.min(.25, (t - last) / 1000); last = t; if (state === 'load' || state === 'wait' || document.hidden) return; frame(Math.min(raw, .05), raw);
}
function frame(dt, raw = dt) {
  try {
    input(dt); U.uTime.value += state === 'pause' ? 0 : dt; const w = WEATHER[S.wx], k = 1 - Math.exp(-dt * (state === 'play' ? .8 : 5)); wet.v += (w.wet - wet.v) * k; wet.pud += (w.pud - wet.pud) * k; wet.rain += (w.rain - wet.rain) * k; U.uWet.value = wet.v; U.uPud.value = wet.pud; U.uRain.value = wet.rain;
    if (S.clock && state === 'play') { S.hour = (S.hour + dt / 120) % 24; skyT += dt; if (skyT > 1.5) { skyT = 0; dirtySky = true; } } if (dirtySky) setSky();
    if (state !== 'pause') { let n = Math.max(1, Math.ceil(dt / .021)); if (state === 'menu') { const c = ctl; ctl = { thr: 0, brk: 0, steer: .35, hb: 1 }; sim(dt); ctl = c; } else while (n--) sim(dt / Math.max(1, Math.ceil(dt / .021))); }
    const v = pl.v, p = v.p; if (state !== 'pause') pl.sync(dt, sky.night, wet.v); city.update(p[0], p[2]); if (refillT > 0 && (refillT += dt) > .25) { refillT = 0; props.last[0] = 1e9; }
    if (state === 'play') { rig.update(dt, pl, back); if (rig.didCut) { rig.didCut = false; post.cut = true; post.had = false; } } else rig.menu(dt, pl, innerWidth > 700 ? [-Math.min(430, innerWidth) / 2, 0] : [0, innerHeight * .28]);
    props.update(r, p[0], p[2], tf, sky.night); tf.draw(sky.night, cam, pl); fx.weather({ ...w, rain: wet.rain > .05 ? wet.rain : 0 }, v.v); fx.flush(); draw(dt); frames++; hud(dt, raw);
    if (snd.on) { const sl = Math.max(...v.w.map(a => a.ground && city.onRoad(v.p[0], v.p[2]) ? a.slip : 0)), e = city.isSea(p[0] + 60, p[2]) || city.isSea(p[0] - 60, p[2]) || city.isSea(p[0], p[2] - 60); state === 'play' && snd.update(v, sl, wet.rain, e ? 1 : 0, pl.id); }
  } catch (e) { state = 'load'; fail(e); }
}
const N = new T.Vector3(), PT = new T.Vector3(), FW = new T.Vector3();
function draw(dt) {
  r.info.reset(); FW.set(0, 0, -1).transformDirection(cam.matrixWorld); FW.y = 0; FW.normalize(); const g = pl.g.position; sh.render(scene, g, FW); U.uMirOn.value = 0;
  const nearSea = [0, 1, 2, 3, 4, 5, 6, 7].some(i => [90, 220].some(d => city.isSea(g.x + Math.cos(i * .785) * d, g.z + Math.sin(i * .785) * d)));
  if (wet.v > .03) { const c = cam.position, X = g.x + FW.x * 9, Z = g.z + FW.z * 9, n = phys.gnormal(X, Z); N.set(...n); PT.set(X, city.height(X, Z, g.y + 1), Z); if (PT.y < g.y - 3 || PT.y > g.y + 3) PT.set(g.x, g.y, g.z); mir.render(scene, cam, PT, N); void c; } else if (nearSea) { city.seaM.visible = false; mir.render(scene, cam, PT.set(0, 0, 0), N.set(0, 1, 0)); city.seaM.visible = true; }
  post.render(scene, cam, dt);
}

// ---------- controles ----------
const K = {}, hit = {}; let gpPrev = [];
const ACT = { menu: () => state === 'play' ? menu() : started && !$('menu').hidden && go(), map: () => $('map').hidden ? openMap() : closeMap(), cam: () => { rig.mode = (rig.mode + 1) % CAMS.length; rig.cut(); rig.oy = rig.op = 0; post.had = false; post.cut = true; toast('Cámara: ' + CAMS[rig.mode]); }, reset: () => { recover(true); toast('Coche reparado y en su carril'); } };
addEventListener('keydown', e => {
  if (e.target.matches?.('input') && !['Escape'].includes(e.key)) return; const k = e.code; if (e.repeat) { if (/^Arrow|Space/.test(k) && state === 'play') e.preventDefault(); return; } if (k === 'Escape') { if (!$('map').hidden) closeMap(); else ACT.menu(); return; } if (k === 'KeyM' && state !== 'load' && $('menu').hidden) { ACT.map(); return; } if (state !== 'play') return; if (/^Arrow|Space/.test(k)) e.preventDefault(); K[k] = 1;
  if (k === 'KeyC') ACT.cam(); else if (k === 'KeyR') ACT.reset(); else if (k === 'KeyL') { pl.lights = pl.on ? 'off' : 'on'; toast(pl.lights === 'on' ? 'Luces encendidas' : 'Luces apagadas'); } else if (k === 'KeyB') snd.horn(.5, .5, pl.id === 'guagua'); else if (k === 'KeyH') $('hud').style.opacity = $('hud').style.opacity === '0' ? '' : '0'; else if (k === 'KeyE') ctl.up = 1; else if (k === 'KeyQ') ctl.down = 1; else if (k === 'KeyF') $('fps').hidden = !$('fps').hidden; else if (k === 'Comma') pl.ind = pl.ind < 0 ? 0 : -1; else if (k === 'Period') pl.ind = pl.ind > 0 ? 0 : 1;
});
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; }); document.addEventListener('visibilitychange', () => snd && snd.mute(document.hidden || !S.snd || state !== 'play'));
function input(dt) {
  if (window.__drv) { Object.assign(ctl, window.__drv); return; } const k = (...a) => a.some(c => K[c]) ? 1 : 0; let thr = k('KeyW', 'ArrowUp') || hit.g ? 1 : 0, brk = k('KeyS', 'ArrowDown') || hit.b ? 1 : 0, st = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + (hit.r ? 1 : 0) - (hit.l ? 1 : 0), hb = k('Space') || hit.h ? 1 : 0; back = !!K.KeyV; let an = false;
  const gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.mapping === 'standard'); if (gp) { const b = i => gp.buttons[i]?.value || 0, ax = i => Math.abs(gp.axes[i]) < .1 ? 0 : (gp.axes[i] - Math.sign(gp.axes[i]) * .1) / .9, on = i => b(i) > .5 && !gpPrev[i]; thr = Math.max(thr, b(7)); brk = Math.max(brk, b(6)); if (ax(0)) { st = Math.sign(ax(0)) * Math.abs(ax(0)) ** 1.6; an = true; } hb = hb || b(0) > .5; if (Math.abs(ax(2)) + Math.abs(ax(3)) > 0) rig.drag(ax(2) * dt * 420, ax(3) * dt * 320); if (state === 'play') { if (on(3)) ACT.cam(); if (on(1)) ACT.reset(); if (on(2)) snd.horn(.5, .5); if (on(5)) ctl.up = 1; if (on(4)) ctl.down = 1; if (on(9)) ACT.menu(); } gpPrev = gp.buttons.map(x => x.value > .5); }
  ctl.thr = thr; ctl.brk = brk; ctl.steer = clamp(st, -1, 1); ctl.hb = hb; ctl.analog = an;
}

// ---------- interfaz ----------
let toastT; const toast = m => { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); };
const btns = (el, items, get, set) => { el.replaceChildren(...items.map(([k, a, b, c]) => { const n = document.createElement('button'); n.dataset.v = k; if (c) { n.style.setProperty('--c', c); n.setAttribute('aria-label', a); } else { n.append(a); if (b) { const s = document.createElement('small'); s.textContent = b; n.append(s); } } n.onclick = () => { set(k); refresh(); save(); }; return n; })); el._get = get; };
const hh = h => `${Math.floor(h % 24)}:${String(Math.floor(h * 60 % 60)).padStart(2, '0')}`;
function refresh() { for (const id of ['cars', 'cols', 'places', 'wx', 'qual']) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === String($(id)._get()))); $('hour').value = S.hour; $('hourv').textContent = hh(S.hour); $('dens').value = S.dens; $('densv').textContent = S.dens ? S.dens + ' %' : 'Sin tráfico'; for (const k of ['clock', 'assist', 'auto', 'snd']) $(k).checked = S[k]; }
function ui() {
  btns($('cars'), Object.entries(CARS).map(([k, c]) => [k, c.name, c.desc]), () => S.car, k => { S.car = k; S.col = null; pl.set(k); apply(); place(pl.v.p[0], pl.v.p[2], pl.v.yaw); pl.sync(0, sky.night, wet.v); });
  btns($('cols'), COLS.map((c, i) => [c, 'Color ' + (i + 1), '', c]), () => S.col, c => { S.col = c; pl.color(c); });
  btns($('places'), Object.entries(PLACES).map(([k, p]) => [k, p[0]]), () => S.place, async k => { S.place = k; const b = state; await goto(PLACES[k][1], PLACES[k][2]); state = b === 'wait' ? 'menu' : b; if (state === 'pause') state = 'menu'; pl.sync(0, sky.night, wet.v); });
  btns($('wx'), Object.entries(WEATHER).map(([k, w]) => [k, w.name]), () => S.wx, k => { S.wx = k; dirtySky = true; if (state === 'pause') state = 'menu'; });
  btns($('qual'), Object.entries(QUAL).map(([k, x]) => [k, x.name]), () => S.q, k => { S.q = k; q = { ...QUAL[k] }; gfx(); dirtySky = true; tf.max = target(); });
  $('hour').oninput = e => { S.hour = +e.target.value; dirtySky = true; $('hourv').textContent = hh(S.hour); save(); }; $('dens').oninput = e => { S.dens = +e.target.value; tf.max = target(); const mv = tf.cars.filter(c => !c.parked); if (mv.length > tf.max) { const kill = new Set(mv.slice(tf.max)); tf.cars = tf.cars.filter(c => !kill.has(c)); } else fill(); refresh(); save(); };
  for (const k of ['clock', 'assist', 'auto', 'snd']) $(k).onchange = e => { S[k] = e.target.checked; if (k === 'snd' && S.snd) snd.init(); apply(); save(); }; $('go').onclick = go; for (const b of $('btns').children) b.onclick = () => { ACT[b.dataset.k](); b.blur(); $('gl').focus(); };
  const gl = $('gl'); let drag = null; gl.onpointerdown = e => { drag = [e.clientX, e.clientY, e.pointerId]; gl.focus(); }; addEventListener('pointermove', e => { if (drag && drag[2] === e.pointerId && state === 'play') { rig.drag(e.clientX - drag[0], e.clientY - drag[1]); drag[0] = e.clientX; drag[1] = e.clientY; } }); addEventListener('pointerup', e => { if (drag && drag[2] === e.pointerId) drag = null; }); addEventListener('pointercancel', () => drag = null);
  if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('touch'); $('touch').hidden = false; for (const b of $('touch').querySelectorAll('button')) { const s = v => e => { e.preventDefault(); hit[b.dataset.t] = v; b.classList.toggle('on', !!v); }; b.onpointerdown = s(1); b.onpointerup = b.onpointercancel = b.onpointerleave = s(0); } }
  addEventListener('resize', () => { resize(); if (!$('map').hidden) drawMap(); }); mapUI();
}
const arc = (el, a, b) => { const p = x => { const t = Math.PI * (1 + x); return `${(110 + 90 * Math.cos(t)).toFixed(1)} ${(120 + 90 * Math.sin(t)).toFixed(1)}`; }; el.setAttribute('d', `M${p(a)}A90 90 0 0 1 ${p(Math.max(b, a + .001))}`); };
let miniT = 0, curE = null, reT = 0;
function hud(dt, raw) {
  ft += (raw * 1000 - ft) * .06; ftT += raw; if (ftT > 2.5 && frames > 90 && !window.__fix) { ftT = 0; if (ft > 24 && scale > .55) { scale = Math.max(.55, scale * .86); resize(); } else if (ft < 14.5 && scale < 1) { scale = Math.min(1, scale * 1.1); resize(); } } if (state !== 'play') return;
  const v = pl.v, s = Math.abs(v.speed) * 3.6; hudT += dt; $('kmh').textContent = Math.round(s); const x = clamp(v.rpm / v.s.red, 0, 1.03) * .92; arc($('arc'), 0, x); if (!hud.r) { arc($('arcr'), .87, 1); hud.r = 1; } $('gear').textContent = v.gear < 0 ? 'R' : v.gear === 0 ? 'N' : v.gear; if (hudT < .12) return; hudT = 0;
  $('tL').classList.toggle('on', !!pl.on); $('tT').classList.toggle('on', S.assist && v.tcs < .8 && v.thr > .1); $('tH').classList.toggle('on', !!v.hb); const h = city.nearEdge(v.p[0], v.p[2], e => !(e.fl & 2) && e.cl < 9 && !!e.nm), n = h && h.d < h.e.w / 2 + 9 ? city.roads.names[h.e.nm] : ''; if (n !== curE) { curE = n; $('street').textContent = n; }
  const e2 = city.nearEdge(v.p[0], v.p[2], e => !(e.fl & 2) && e.cl < 8), lim = e2 && e2.d < e2.e.w / 2 + 2 ? e2.e.kmh : 0; $('lim').hidden = !lim; if (lim) { $('lim').textContent = lim; $('lim').classList.toggle('over', s > lim + 8); }
  nav.mini($('mini'), v.p[0], v.p[2], v.yaw, tf, 170 + Math.min(160, s * 1.4)); if (nav.route) { const f = nav.follow(v.p[0], v.p[2]); if (f.rem < 22) { nav.route = nav.dest = null; toast('Has llegado'); $('nav').hidden = true; } else { $('nav').hidden = false; const m = d => d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'; $('nav').textContent = f.tn && f.tn.d < 350 ? `A ${m(f.tn.d)}, ${f.tn.dir}` : `Quedan ${m(f.rem)}`; reT += .12; if (f.dev > 45 && reT > 2) { reT = 0; nav.plan(v.p[0], v.p[2], v.yaw, ...nav.dest); } } } else $('nav').hidden = true;
  if (!$('fps').hidden) $('fps').textContent = `${(1000 / ft).toFixed(0)} fps  escala ${(scale * 100).toFixed(0)} %\n${r.info.render.calls} llamadas  ${(r.info.render.triangles / 1e6).toFixed(2)} M triángulos\nx ${v.p[0].toFixed(0)}  z ${v.p[2].toFixed(0)}`;
}
// ---------- mapa ----------
const M = { x: 0, z: 0, k: .3, sel: null };
function openMap() { if (state !== 'play') return; state = 'pause'; $('map').hidden = false; $('hud').hidden = true; M.x = pl.v.p[0]; M.z = pl.v.p[2]; M.k = Math.max(.16, innerWidth / 5200); drawMap(); snd.mute(true); }
function closeMap() { $('map').hidden = true; $('hud').hidden = false; state = 'play'; snd.mute(!S.snd); $('gl').focus(); }
function drawMap() { const c = $('mapc'), d = Math.min(2, devicePixelRatio), W = c.width = innerWidth * d, H = c.height = innerHeight * d, x = c.getContext('2d'), k = M.k * d, E = city.ext, b = nav.big; x.setTransform(k, 0, 0, k, W / 2 - M.x * k, H / 2 - M.z * k); x.drawImage(b, E[0], E[1], E[2], E[3]); nav.path(x, 5 / M.k); x.font = `700 ${17 / M.k}px "Saira Condensed",sans-serif`; x.textAlign = 'center'; x.lineWidth = 4 / M.k; x.strokeStyle = '#06323e'; x.fillStyle = '#fff'; for (const p in PLACES) { const [n, a, z] = PLACES[p]; x.strokeText(n, a, z); x.fillText(n, a, z); } if (M.sel) { x.fillStyle = '#ff5b3a'; x.beginPath(); x.arc(...M.sel, 8 / M.k, 0, 7); x.fill(); x.stroke(); } const v = pl.v; x.save(); x.translate(v.p[0], v.p[2]); x.rotate(v.yaw + Math.PI / 2); x.scale(1 / M.k, 1 / M.k); x.fillStyle = '#ff5b3a'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill(); x.restore(); }
function mapUI() {
  const c = $('mapc'), P = new Map(); let mv = 0; c.onpointerdown = e => { P.set(e.pointerId, [e.clientX, e.clientY]); mv = 0; try { c.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } }; c.onpointermove = e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; mv += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const o = [...P.entries()].find(a => a[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); M.k = clamp(M.k * b / a, .05, 3); } else { M.x -= dx / M.k; M.z -= dy / M.k; } p[0] = e.clientX; p[1] = e.clientY; drawMap(); };
  c.onpointerup = e => { P.delete(e.pointerId); if (mv < 6) { const x = M.x + (e.clientX - innerWidth / 2) / M.k, z = M.z + (e.clientY - innerHeight / 2) / M.k; M.sel = [x, z]; const v = pl.v; nav.plan(v.p[0], v.p[2], v.yaw, x, z); $('mgo').disabled = false; drawMap(); } }; c.onpointercancel = e => P.delete(e.pointerId); c.addEventListener('wheel', e => { e.preventDefault(); const f = Math.exp(-e.deltaY * .0014), k = clamp(M.k * f, .05, 3), dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2; M.x += dx / M.k - dx / k; M.z += dy / M.k - dy / k; M.k = k; drawMap(); }, { passive: false });
  $('mx').onclick = closeMap; $('mclr').onclick = () => { nav.route = nav.dest = M.sel = null; $('mgo').disabled = true; drawMap(); }; $('mgo').onclick = async () => { const s = M.sel; closeMap(); if (!s) return; nav.route = nav.dest = null; toast('Viajando…'); await goto(...s); state = 'play'; };
}
window.juego = { ctl: c => Object.assign(ctl, c), get v() { return pl.v; }, get tf() { return tf; }, get city() { return city; }, get props() { return props; }, get rig() { return rig; }, get pl() { return pl; }, get r() { return r; }, get post() { return post; }, get nav() { return nav; }, get cam() { return cam; }, S, U, sim, frame, goto, place, spot, fill, setState: s => state = s, get state() { return state; }, wet, sky: () => { dirtySky = true; } };
boot().then(async () => { const n = +(Q.get('n') || 0); if (n) { state = 'wait'; for (let i = 0; i < 300 && !city.allChunks; i++) await new Promise(r => setTimeout(r, 50)); if (Q.get('free')) { cam.position.set(...Q.get('free').split(',').slice(0, 3).map(Number)); const f = Q.get('free').split(',').slice(3).map(Number); rig.update = rig.menu = () => { cam.lookAt(...f); cam.fov = 60; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; } window.__fix = 1; state = Q.get('go') ? 'play' : 'menu'; const b = state; state = 'wait'; const pre = +(Q.get('pre') || 0); for (let i = 0; i < pre * 30; i++) sim(1 / 30); for (let i = 0; i < n; i++) { state = b; frame(1 / 30); state = 'wait'; } } $('load').classList.add('out'); setTimeout(() => $('load').hidden = true, 900); await new Promise(r => setTimeout(r, n ? 950 : 0)); window.done = 1; }).catch(fail);
