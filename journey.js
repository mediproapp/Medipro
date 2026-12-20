'use strict';
// Each scene takes visitors to an interactive section. The user controls motion and audio.
const worlds=[
 ['Estudia Medicina','a tu ritmo.','Organiza tus clases, prepara el MIR y dirige tu propio hospital virtual con Medi, el búho que aprende contigo.','medi','download','Descargar Medipro','descargar'],
 ['Un bloque,','un objetivo.','Elige la asignatura, ajusta el pomodoro y estudia bajo las constelaciones de Medipro.','m04','clock','Probar Enfoque','funciones'],
 ['Hoy estás','de guardia.','Recibe pacientes, elige pruebas y gestiona tu hospital virtual. Con cada sesión de estudio te acercas al nivel 10.','m19','hospital','Visitar el hospital','hospital'],
 ['Medi aprende','contigo.','Explora tu mapa de hábitos y descubre cómo se conectan tus horarios, tus descansos y tus tareas pendientes.','m13','spark','Conocer a Medi','medi']
];
const sound=$('#sound');
let audioContext=null,soundOn=false;
function tone(level=0){
 if(!audioContext||!soundOn||document.hidden)return;
 const now=audioContext.currentTime;
 const root=[523.25,587.33,659.26,783.99][level%4];
 for(const [i,n] of [1,1.5,2].entries()){
  const osc=audioContext.createOscillator(),gain=audioContext.createGain(),t=now+.068*i;
  osc.frequency.value=root*n;osc.type='sine';gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.034/(1+i*.7),t+.019);gain.gain.exponentialRampToValueAtTime(.0001,t+.65);
  osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+.7)
 }
}
sound.onclick=()=>{
 try{audioContext||=new (window.AudioContext||window.webkitAudioContext)();audioContext.resume();soundOn=!soundOn}catch{sound.hidden=true;return}
 sound.setAttribute('aria-pressed',soundOn);sound.title=soundOn?'Silenciar efectos':'Activar sonido';sound.setAttribute('aria-label',sound.title);sound.innerHTML=icon(soundOn?'unmute':'mute');tone(0)
};
document.addEventListener('click',e=>{if(e.target.closest('.node,.demoNav button,.targets button,.wardNav button,.collectible,.sizes button,#openPack,.reelItem'))tone(1)});
const zRot=(P,deg)=>{const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return P.map(([x,y])=>[.5+(x-.5)*c-(y-.5)*s,.5+(x-.5)*s+(y-.5)*c])};
const zChain=n=>Array.from({length:n-1},(_,i)=>[i,i+1]);
const ZCONS=(()=>{const L=[];
 {const P=[[.5,-.04],[.1,.1],[.5,.24],[.9,.1],[.93,.36],[.2,.3],[.8,.3],[.13,.62],[.87,.62],[.24,.9],[.76,.9],[.4,1],[.6,1],[.46,.5],[.54,.5],[.5,.59]],E=[[0,1],[1,2],[2,3],[3,0],[3,4],[1,5],[3,6],[5,7],[6,8],[7,9],[8,10],[9,11],[10,12],[11,12],[13,14],[14,15],[15,13]];
  for(const cx of[.34,.66]){const o=P.length;for(let i=0;i<6;i++){const a=i/6*6.2832;P.push([cx+.095*Math.cos(a),.39+.095*Math.sin(a)])}for(let i=0;i<6;i++)E.push([o+i,o+(i+1)%6])}
  L.push({n:'Medi',w:.86,P,E})}
 L.push({n:'Estetoscopio',w:.9,P:[[.16,.02],[.2,.24],[.34,.44],[.48,.02],[.44,.24],[.34,.64],[.42,.84],[.58,.88],[.68,.74],[.8,.6],[.94,.7],[.86,.86],[.72,.78]],
  E:[[0,1],[1,2],[3,4],[4,2],[2,5],[5,6],[6,7],[7,8],[8,12],[9,10],[10,11],[11,12],[12,9]]});
 L.push({n:'Libro',w:1.25,P:[[.04,.1],[.27,.03],[.5,.15],[.73,.03],[.96,.1],[.96,.88],[.73,.81],[.5,.95],[.27,.81],[.04,.88]],E:[...zChain(10),[9,0],[2,7]]});
 L.push({n:'Cápsula',w:1.05,P:zRot([[.25,.35],[.5,.35],[.75,.35],[.86,.39],[.9,.5],[.86,.61],[.75,.65],[.5,.65],[.25,.65],[.14,.61],[.1,.5],[.14,.39]],-35),E:[...zChain(12),[11,0],[1,7]]});
 L.push({n:'Café',w:.95,P:[[.14,.36],[.74,.36],[.67,.9],[.21,.9],[.74,.48],[.92,.54],[.88,.72],[.7,.74],[.32,.26],[.38,.13],[.33,0],[.52,.26],[.58,.13],[.53,0],[.06,.98],[.82,.98]],
  E:[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[8,9],[9,10],[11,12],[12,13],[14,15]]});
 L.push({n:'Corazón',w:1,P:[[.5,.24],[.3,.05],[.08,.14],[.04,.4],[.22,.66],[.5,.96],[.78,.66],[.96,.4],[.92,.14],[.7,.05]],E:[...zChain(10),[9,0]]});
 L.push({n:'Electrocardiograma',w:2.1,P:[[0,.56],[.22,.56],[.29,.44],[.35,.56],[.43,.56],[.48,.08],[.54,.96],[.6,.5],[.7,.56],[.77,.4],[.85,.56],[1,.56]],E:zChain(12)});
 L.push({n:'Jeringa',w:1,P:zRot([[.18,.4],[.68,.4],[.68,.6],[.18,.6],[.68,.5],[1,.5],[.18,.5],[.04,.5],[.04,.38],[.04,.62],[.34,.4],[.34,.47],[.5,.4],[.5,.47]],-30),
  E:[[0,1],[1,2],[2,3],[3,0],[4,5],[6,7],[8,9],[10,11],[12,13]]});
 L.push({n:'Matraz',w:.85,P:[[.38,0],[.62,0],[.6,.36],[.92,.96],[.08,.96],[.4,.36],[.23,.68],[.77,.68]],E:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[6,7]]});
 {const P=[],E=[];for(let i=0;i<9;i++){const y=i/8,x=.5+.36*Math.sin(i*.8);P.push([x,y],[1-x,y])}for(let i=0;i<8;i++)E.push([2*i,2*i+2],[2*i+1,2*i+3]);for(let i=0;i<9;i++)if(Math.abs(Math.sin(i*.8))>.45)E.push([2*i,2*i+1]);L.push({n:'ADN',w:.55,P,E})}
 L.push({n:'Cruz',w:1,P:[[.36,0],[.64,0],[.64,.36],[1,.36],[1,.64],[.64,.64],[.64,1],[.36,1],[.36,.64],[0,.64],[0,.36],[.36,.36]],E:[...zChain(12),[11,0]]});
 return L})();
function swipeArea(el,handler){
 let point=null;
 el.addEventListener('touchstart',e=>{if(e.touches.length===1)point=e.touches[0]},{passive:true});
 el.addEventListener('touchend',e=>{if(!point)return;const x=e.changedTouches[0].clientX-point.clientX,y=e.changedTouches[0].clientY-point.clientY;if(Math.abs(x)>46&&Math.abs(x)>Math.abs(y)*1.5)handler(x<0?1:-1);point=null},{passive:true})
}

const hero=$('.hero'),fly=$('.fly'),orbit=$('.orbit'),motion=$('#motion'),tabs=$$('.worlds button'),heroCopy=$('#copy'),primary=$('#primary');
let moving=!matchMedia('(prefers-reduced-motion: reduce)').matches,activeWorld=0,inHero=true,greeting=0,hideGreet,cycleTimer,hovered=false;
const appear=el=>{if(moving)el.animate([{opacity:.32,transform:'translate3d(0,7px,0)'},{opacity:1,transform:'none'}],{duration:285,easing:'ease-out'})};
const reducedMatch=matchMedia('(prefers-reduced-motion: reduce)');
const stars=(index)=>{
 const {P,E,w}=ZCONS[index],xy=P.map(([x,y])=>[+(w*100*x).toFixed(2),+(y*100).toFixed(2)]);
 return '<svg viewBox="-12 -14 '+(100*w+24)+' 128" fill="none" aria-hidden="true"><path stroke="currentColor" stroke-width=".92" d="'+E.map(([a,b])=>'M'+xy[a].join(' ')+'L'+xy[b].join(' ')).join('')+'"/>'+xy.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i%4?1.64:2.52)+'" fill="white"/><circle cx="'+x+'" cy="'+y+'" r="4.5" fill="#b9ddff44"/>').join('')+'</svg>'
};
$('.asterisms').innerHTML=[[1,5,6],[2,4,0],[6,10,1],[0,2,9]].map((set,i)=>'<div class="consts '+(!i?'lit':'')+'">'+set.map(stars).join('')+'</div>').join('');
const starsets=$$('.consts');
const expressions=[
 ['m03','Café','¿Un café y un tema corto para arrancar?'],
 ['m04','Lectura','Primera vuelta. Ahora solo hay que entenderlo.'],
 ['m13','Una idea','Prueba a contármelo como si estuviéramos en el pase de planta.'],
 ['m19','Explicación','Vamos a recorrer el trazado juntos, paso a paso.'],
 ['m07','Victoria','¡Se acabó el parcial! Ese descanso te lo has ganado.'],
 ['m10','Descanso','El repaso puede esperar a mañana. Buenas noches.'],
 ['m01','Alegría','Hoy sí que ha cundido. Guarda ese momento.']
];
const assets=new Map([['medi',$('.actor')]]),ready=new Map();
function prepare(key){
 if(assets.has(key))return;
 const im=new Image();im.decoding='async';im.alt='';im.className='actor';im.dataset.actor=key;im.src='media/'+key+'.webp';fly.append(im);assets.set(key,im);
 ready.set(key,im.decode().catch(()=>{}))
}
for(const k of ['m03','m04','m13','m19','m07'])prepare(k);
let wanted='medi',onStage='medi';
async function swap(key){
 wanted=key;
 if(ready.has(key))await ready.get(key);
 if(key!==wanted||key===onStage||!assets.get(key).naturalWidth)return;
 assets.get(onStage).classList.remove('shown');assets.get(key).classList.add('shown');onStage=key;
}
function rotateLater(){
 clearTimeout(cycleTimer);
 if(inHero&&moving&&!document.hidden&&!hovered&&!document.querySelector('dialog[open]'))cycleTimer=setTimeout(()=>{
 if(scrollY<hero.clientHeight*.3&&!hero.querySelector(':focus-visible')&&!document.querySelector('dialog[open]'))pickWorld(activeWorld+1);
 else rotateLater()
 },16500)
}
function pickWorld(n,manual=false){
 n=(n+4)%4;rotateLater();
 const [a,b,t,key,ic,c,url]=worlds[n];swap(key);
 clearTimeout(hideGreet);$('.hello').classList.remove('show');
 if(n===activeWorld)return;
 activeWorld=n;hero.dataset.scene=n;
 tabs.forEach((v,i)=>{v.setAttribute('aria-pressed',String(i===n));starsets[i].classList.toggle('lit',i===n)});
 heroCopy.innerHTML='<h1>'+a+'<br><em>'+b+'</em></h1><p>'+t+'</p>';appear(heroCopy);
 primary.href='#'+url;primary.innerHTML=icon(ic)+c;
 if(manual)tone(n);
}
tabs.forEach((b,i)=>{b.onclick=()=>pickWorld(i,true);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pickWorld(i+(e.key==='ArrowRight'?1:-1),true);tabs[activeWorld].focus({preventScroll:true})}}});
swipeArea(hero,d=>pickWorld(activeWorld+d,true));
for(const n of [$('.actions'),$('.worlds'),fly]){
 n.onpointerenter=e=>{if(e.pointerType==='mouse'){hovered=true;rotateLater()}};
 n.onpointerleave=()=>{hovered=false;rotateLater()}
}
const hello=$('.hello'),hellos=[['m03','¿Hacemos un descanso?'],['m13','¡Tengo una idea!'],['m07','¡Tú puedes con ese examen!'],['m04','¿Un repaso juntos?']];
fly.onclick=()=>{
 const [key,txt]=hellos[greeting++%hellos.length];
 swap(key===onStage?worlds[activeWorld][3]:key);hello.textContent=txt;hello.classList.add('show');
 clearTimeout(hideGreet);hideGreet=setTimeout(()=>{hello.classList.remove('show');swap(worlds[activeWorld][3])},2900);
 tone(greeting);rotateLater()
};
function setMotion(value){
 moving=value;document.documentElement.classList.toggle('motion',moving);document.documentElement.classList.toggle('still',!moving);
 motion.title=moving?'Pausar animaciones':'Activar animaciones';motion.setAttribute('aria-label',motion.title);motion.innerHTML=icon(moving?'pause':'play');
 rotateLater();syncMotion()
}
new IntersectionObserver(es=>{inHero=es[0].isIntersecting;hero.classList.toggle('away',!inHero);rotateLater()}).observe(hero);
document.addEventListener('visibilitychange',rotateLater);
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',rotateLater));
motion.onclick=()=>setMotion(!moving);reducedMatch.onchange=e=>setMotion(!e.matches);
const reel=$('#reel'),track=$('#poseTrack');
let current=0;
const items=expressions.map(([file,name],i)=>{
 const btn=document.createElement('button');btn.className='stillPose';btn.setAttribute('aria-label',name);
 const im=new Image();im.alt='';im.decoding='async';im.fetchPriority='low';im.src='media/'+file+'.webp';im.decode().catch(()=>{});
 btn.append(im);reel.append(btn);btn.onclick=()=>slide(i===current?i+1:i);
 const dot=document.createElement('button');dot.setAttribute('aria-label','Mostrar '+name);dot.onclick=()=>slide(i);track.append(dot);
 return {btn,dot}
});
function slide(n){
 const count=items.length;
 current=(n+count)%count;
 items.forEach(({btn,dot},i)=>{
 const dist=(i-current+count+3)%count-3;
 const jump=Math.abs(dist-Number(btn.dataset.place))>3;
 if(jump){btn.style.transition='none';btn.animate([{opacity:0},{opacity:Math.abs(dist)===3?0:Math.abs(dist)===2?(innerWidth<761?0:.46):.76}],{duration:moving?230:0});requestAnimationFrame(()=>requestAnimationFrame(()=>btn.style.removeProperty('transition')))}
 btn.dataset.place=dist;btn.setAttribute('aria-pressed',String(!dist));btn.tabIndex=dist?-1:0;btn.setAttribute('aria-hidden',Math.abs(dist)>2?'true':'false');dot.setAttribute('aria-pressed',String(!dist));
 });
 const [,heading,line]=expressions[current];$('#faceTitle').textContent=heading;$('#faceLine').textContent='«'+line+'»'
}
$('#nextPose').onclick=()=>slide(current+1);$('#prevPose').onclick=()=>slide(current-1);
reel.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();slide(current+(e.key==='ArrowRight'?1:-1));items[current].btn.focus({preventScroll:true})}};
swipeArea(reel,x=>slide(current+x));slide(0);
let drag=null,skipTap=false;
reel.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0)return;
 drag=e.clientX;skipTap=false
});
reel.addEventListener('pointermove',e=>{
 if(drag===null||e.buttons!==1 || Math.abs(e.clientX-drag)<9)return;
 reel.classList.add('dragging');if(!reel.hasPointerCapture(e.pointerId))reel.setPointerCapture(e.pointerId)
});
function finishDrag(e){
 if(drag===null)return;
 const dx=e.clientX-drag;drag=null;reel.classList.remove('dragging');
 if(e.type==='pointerup'&&Math.abs(dx)>40){skipTap=true;slide(current+(dx<0?1:-1))}
}
reel.addEventListener('pointerup',finishDrag);
reel.addEventListener('pointercancel',finishDrag);
reel.addEventListener('click',e=>{if(skipTap&&e.detail>0&&e.pointerType!=='touch'){e.stopPropagation();skipTap=false}},true);

const study=$('#estudioApp'),brainFrame=$('#brainApp');
let brainVisible=false;
function syncMotion(){
 study.contentWindow?.setMotionMode?.(moving);
 brainFrame.contentWindow?.setMotionMode?.(moving&&brainVisible)
}
new IntersectionObserver(entries=>{brainVisible=entries[0].isIntersecting;syncMotion()}).observe(brainFrame);
brainFrame.onload=syncMotion;
const demoLabels=[['Hoy','tasks','Añade una tarea o marca una como hecha. El botón de reproducción inicia un pomodoro.'],['Horario','calendar','Cambia de semana y toca una clase para consultar el aula y la hora.'],['Enfoque','clock','Elige la duración y pulsa Empezar para entrar en Concentración máxima.'],['Asignaturas','book','Abre una asignatura para ver el examen y sus tareas pendientes.'],['Estadísticas','chart','El color de cada día representa los minutos de estudio acumulados.']];
let viewIndex=0;
function matchStudy(n){viewIndex=n;$('#viewName').textContent=demoLabels[n][0];$('#viewHint').textContent=demoLabels[n][2];$$('.demoNav button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n))}
const demoChoice=choices('.demoNav',demoLabels,n=>{matchStudy(n);study.contentWindow?.present?.(n)});
study.addEventListener('sample',e=>matchStudy(e.detail));study.onload=()=>{demoChoice(viewIndex);syncMotion();paintTheme()};
let night=false;
function paintTheme(){const doc=study.contentDocument;if(!doc)return;doc.documentElement.dataset.theme=night?'dark':'light';$('.demoWindow').classList.toggle('dark',night);$('#theme').innerHTML=icon(night?'sun':'moon')}
$('#theme').onclick=()=>{night=!night;paintTheme()};
primary.onclick=()=>{if(activeWorld===1)demoChoice(2)};
setMotion(moving);
const wards=[
 ['Admisión','visita','En la planta baja, los pacientes entran por Admisión o llegan en ambulancia. Desde el triaje pasan a la sala que necesitan.'],
 ['Urgencias','urgencias','En triaje decides la prioridad. En Urgencias y Observación puedes seguir la evolución de cada paciente.'],
 ['Quirófanos','criticos','Coordina el bloque quirúrgico, la reanimación posoperatoria y los servicios de Cardiología.'],
 ['Pediatría','maternidad','La planta maternoinfantil reúne Maternidad, UCI neonatal, Pediatría y Urgencias infantiles.']
];
let ward=0;const photo=$('#ward'),big=$('#bigMap'),sim=$('#sim'),guard=$('#guardia');
const changeWard=choices('.wardNav',wards.map(w=>[w[0]]),n=>{
 ward=n;const [name,file,description]=wards[n];$('#wardText').textContent=description;
 const next=new Image();next.src='media/'+file+'.webp';next.decode().then(()=>{if(ward!==n)return;photo.src=next.src;photo.alt='Hospital Medipro · '+name;appear(photo)}).catch(()=>{if(ward===n)photo.src=next.src});
});
$('#prev').onclick=()=>changeWard((ward+3)%4);$('#next').onclick=()=>changeWard((ward+1)%4);
swipeArea($('.screen'),dir=>changeWard((ward+dir+4)%4));
$('#expandMap').onclick=()=>{$('#mapName').textContent=wards[ward][0]+' · Hospital Medipro';$('#bigImg').src='media/'+wards[ward][1]+'.webp';$('#bigImg').alt='Vista ampliada de '+wards[ward][0];big.classList.remove('magnify');$('#zoomMap').textContent='Acercar';big.showModal()};
$('#zoomMap').onclick=()=>{const z=big.classList.toggle('magnify');$('#zoomMap').textContent=z?'Alejar':'Acercar';const el=$('.mapScroll');el.scrollLeft=(el.scrollWidth-el.clientWidth)/2;el.scrollTop=(el.scrollHeight-el.clientHeight)/2};
$$('[data-shift]').forEach(b=>b.onclick=()=>{
 const n=b.dataset.shift;$('#hospitalTitle').textContent=({caso:'Mi guardia · Caso guiado',revisar:'Mi guardia · Seguimiento',codigo:'Código · Simulación de 20 s'})[n];
 guard.classList.toggle('emergency',n==='codigo');sim.src='guardia.html?'+n+(moving?'':'&quiet');guard.showModal()
});
sim.addEventListener('finish',()=>guard.close());guard.onclose=()=>sim.src='about:blank';

$$('.sizes button').forEach(b=>b.onclick=()=>{
 ans.max=b.dataset.size;ans.value=ans.max;tg.value=ans.max==='200'?'5':'7';grade();$$('.sizes button').forEach(v=>v.setAttribute('aria-pressed',v===b));appear($('#result'))
});
const xp=$('#xp'),goals=$$('[data-xp]');
let tier=-1;
function updateLevels(){
 const total=+xp.value;
 let level=1,threshold=0;
 while(total>=threshold+100+50*(level-1)){threshold+=100+50*(level-1);level++}
 const status=level>=10?2:level>=5?1:0;
 if(status!==tier){
 $('#levelOwl').src='media/'+['m04','m07','m19'][status]+'.webp';appear($('#levelOwl'));
 if(tier>=0)tone(status);
 tier=status;
 }
 xp.style.setProperty('--amount',total/27+'%');$('#levelLabel').textContent='Nivel '+level;
 $('#xpLabel').textContent=total+' XP';$('#xpTip').textContent=status===0?'Te faltan '+(700-total)+' XP para abrir tu primer sobre.':status===1?'¡Álbum desbloqueado! Te faltan '+(2700-total)+' XP para el hospital.':'¡Nivel 10! Ya puedes dirigir tu hospital.';
 goals.forEach(b=>{
 const ok=+b.dataset.xp<=total;b.classList.toggle('available',ok);
 b.lastElementChild.innerHTML=svg(ok?'check':'lock');
 b.setAttribute('aria-label',(ok?'Ir a ':'Simular desbloqueo de ')+(b.dataset.xp==='700'?'Álbum':'Hospital'))
 })
}
goals.forEach(b=>b.onclick=()=>{if(+xp.value>= +b.dataset.xp){location.hash=b.dataset.xp==='700'?'album':'hospital'}else{xp.value=b.dataset.xp;updateLevels()}});
xp.oninput=updateLevels;updateLevels();

const cards=$('#cards'),packBtn=$('#openPack'),group=[{"id": 1, "name": "Tríada de Beck", "rank": 0, "rarity": "Común", "group": "Cardiología", "svg": "<svg width=\"100%\" height=\"100%\" viewBox=\"0 0 202 150\" preserveAspectRatio=\"xMidYMid slice\" role=\"img\" aria-label=\"Tríada de Beck\"><defs><radialGradient id=\"ac001\" cx=\"50%\" cy=\"42%\" r=\"78%\"><stop offset=\"0\" stop-color=\"#f8dae5\"/><stop offset=\"1\" stop-color=\"#eb99b6\"/></radialGradient><pattern id=\"ac001p\" width=\"14\" height=\"14\" patternUnits=\"userSpaceOnUse\"><circle cx=\"2\" cy=\"2\" r=\"1.3\" fill=\"#601731\" opacity=\".13\"/></pattern></defs>\n  <rect width=\"202\" height=\"150\" fill=\"url(#ac001)\"/><rect width=\"202\" height=\"150\" fill=\"url(#ac001p)\"/><path d=\"M0 112 H40 L48 98 L56 124 L64 104 L70 112 H202\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" opacity=\".55\"/>\n  <ellipse cx=\"101\" cy=\"122\" rx=\"40\" ry=\"6\" fill=\"#601731\" opacity=\".16\"/><g transform=\"translate(55 20) scale(.92)\"><path d=\"M42 26 V10 M53 29 V8 M60 25 C61 14 70 10 76 15\" fill=\"none\" stroke=\"#601731\" stroke-width=\"9\" stroke-linecap=\"round\"/><path d=\"M42 26 V10 M53 29 V8 M60 25 C61 14 70 10 76 15\" fill=\"none\" stroke=\"#e06691\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><path d=\"M50 90 C22 72 8 54 13 37 C17 22 34 17 44 28 L50 34 L56 28 C66 17 83 22 87 37 C92 54 78 72 50 90Z\" fill=\"#d6336c\" stroke=\"#601731\" stroke-width=\"3.5\" stroke-linejoin=\"round\"/><path d=\"M48 40 C52 56 44 66 54 80\" fill=\"none\" stroke=\"#601731\" stroke-width=\"2.5\" stroke-linecap=\"round\" opacity=\".5\"/><ellipse cx=\"30\" cy=\"40\" rx=\"7\" ry=\"10\" fill=\"#fff\" opacity=\".4\" transform=\"rotate(-25 30 40)\"/></g>\n  <g transform=\"translate(8 8)\"><rect width=\"63\" height=\"20\" rx=\"10\" fill=\"#601731\" opacity=\".88\"/><svg x=\"5\" y=\"3\" width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 5 5 18h14z\"/><circle cx=\"12\" cy=\"5\" r=\"1.6\"/><circle cx=\"5\" cy=\"18\" r=\"1.6\"/><circle cx=\"19\" cy=\"18\" r=\"1.6\"/></svg><text x=\"22\" y=\"14\" font-family=\"Inter, system-ui, sans-serif\" font-size=\"9.5\" font-weight=\"700\" fill=\"#fff\">Tríada</text></g></svg>"}, {"id": 12, "name": "Signo de Rovsing", "rank": 0, "rarity": "Común", "group": "Digestivo", "svg": "<svg width=\"100%\" height=\"100%\" viewBox=\"0 0 202 150\" preserveAspectRatio=\"xMidYMid slice\" role=\"img\" aria-label=\"Signo de Rovsing\"><defs><radialGradient id=\"ac012\" cx=\"50%\" cy=\"42%\" r=\"78%\"><stop offset=\"0\" stop-color=\"#fbe9d9\"/><stop offset=\"1\" stop-color=\"#f4c397\"/></radialGradient><pattern id=\"ac012p\" width=\"14\" height=\"14\" patternUnits=\"userSpaceOnUse\"><circle cx=\"2\" cy=\"2\" r=\"1.3\" fill=\"#683c15\" opacity=\".13\"/></pattern></defs>\n  <rect width=\"202\" height=\"150\" fill=\"url(#ac012)\"/><rect width=\"202\" height=\"150\" fill=\"url(#ac012p)\"/><path d=\"M0 112 H40 L48 98 L56 124 L64 104 L70 112 H202\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" opacity=\".55\"/>\n  <ellipse cx=\"101\" cy=\"122\" rx=\"40\" ry=\"6\" fill=\"#683c15\" opacity=\".16\"/><g transform=\"translate(55 20) scale(.92)\"><path d=\"M44 8 C44 22 38 28 32 38 C20 58 30 84 56 86 C78 88 92 70 86 50 C82 38 70 38 62 46 C56 52 54 58 48 57 C42 56 46 44 50 34 C53 26 56 18 56 8 Z\" fill=\"#e8862e\" stroke=\"#683c15\" stroke-width=\"3.5\" stroke-linejoin=\"round\"/><path d=\"M36 50 C42 66 58 72 74 64\" fill=\"none\" stroke=\"#683c15\" stroke-width=\"2.5\" stroke-linecap=\"round\" opacity=\".45\"/><path d=\"M84 56 C92 62 94 74 88 82\" fill=\"none\" stroke=\"#683c15\" stroke-width=\"7\" stroke-linecap=\"round\"/><ellipse cx=\"38\" cy=\"62\" rx=\"6\" ry=\"9\" fill=\"#fff\" opacity=\".35\"/></g>\n  <g transform=\"translate(8 8)\"><rect width=\"79.5\" height=\"20\" rx=\"10\" fill=\"#683c15\" opacity=\".88\"/><svg x=\"5\" y=\"3\" width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13V7.5a1.5 1.5 0 0 1 3 0V12M10 11.5V5.5a1.5 1.5 0 0 1 3 0v6M13 11.5V6.5a1.5 1.5 0 0 1 3 0V12M16 12V9a1.5 1.5 0 0 1 3 0v5c0 4-3 7-7 7-3 0-5-1.6-6.4-4L4 15a1.5 1.5 0 0 1 2.6-1.5L7 14\"/></svg><text x=\"22\" y=\"14\" font-family=\"Inter, system-ui, sans-serif\" font-size=\"9.5\" font-weight=\"700\" fill=\"#fff\">Palpación</text></g></svg>"}, {"id": 98, "name": "Galeno", "rank": 1, "rarity": "Rara", "group": "Grandes de la medicina", "svg": "<svg width=\"100%\" height=\"100%\" viewBox=\"0 0 202 150\" preserveAspectRatio=\"xMidYMid slice\" role=\"img\" aria-label=\"Galeno\"><defs><radialGradient id=\"ac098\" cx=\"40%\" cy=\"40%\" r=\"80%\"><stop offset=\"0\" stop-color=\"#3b6fe0\"/><stop offset=\"1\" stop-color=\"#132f78\"/></radialGradient><linearGradient id=\"ac098g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffe9a6\"/><stop offset=\".5\" stop-color=\"#d4a73a\"/><stop offset=\"1\" stop-color=\"#9a7414\"/></linearGradient><clipPath id=\"ac098c\"><ellipse cx=\"101\" cy=\"72\" rx=\"44\" ry=\"56\"/></clipPath></defs>\n  <rect width=\"202\" height=\"150\" fill=\"url(#ac098)\"/><g fill=\"#fff\" opacity=\".16\"><circle cx=\"16\" cy=\"20\" r=\"2\"/><circle cx=\"188\" cy=\"28\" r=\"1.6\"/><circle cx=\"180\" cy=\"128\" r=\"2\"/><circle cx=\"24\" cy=\"132\" r=\"1.6\"/><circle cx=\"100\" cy=\"10\" r=\"1.2\"/></g>\n  <g transform=\"translate(-32 4) scale(.94)\"><ellipse cx=\"101\" cy=\"72\" rx=\"50\" ry=\"62\" fill=\"url(#ac098g)\" stroke=\"#6e520c\" stroke-width=\"1.5\"/><ellipse cx=\"101\" cy=\"72\" rx=\"44\" ry=\"56\" fill=\"#eaf1ff\"/><g clip-path=\"url(#ac098c)\"><path d=\"M84 34 C92 22 116 22 124 32 C130 40 128 52 122 56 C126 60 132 66 131 68 C130 70 126 70 124 70 C125 72 124 74 120 76 C122 80 120 84 116 84 C118 88 115 92 110 92 L104 94 C104 100 108 106 116 110 L140 122 L140 140 L58 140 L60 116 C70 108 78 100 78 90 C70 82 70 60 76 48 C78 42 80 38 84 34 Z\" fill=\"#1c2c57\"/><path d=\"M80 40 C74 36 68 44 72 50 C64 52 64 62 72 64 C66 70 70 78 78 76\" fill=\"none\" stroke=\"#1c2c57\" stroke-width=\"9\" stroke-linecap=\"round\"/><path d=\"M80 40 C82 26 100 18 116 24 C104 28 94 34 90 44 Z\" fill=\"#1c2c57\"/><path d=\"M106 88 C116 90 120 84 120 78 C128 86 128 104 118 116 C108 124 96 118 94 108 Z\" fill=\"#1c2c57\"/><path d=\"M78 34 C86 30 92 36 98 32 C104 28 110 32 116 28\" fill=\"none\" stroke=\"#7fb36a\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M96 110 C104 108 112 112 116 118 L106 140 L92 140 Z\" fill=\"#ffffff\" stroke=\"#c9d3ea\" stroke-width=\"1\"/></g></g>\n  <g transform=\"translate(118 36)\"><circle cx=\"38\" cy=\"38\" r=\"38\" fill=\"url(#ac098g)\" stroke=\"#6e520c\" stroke-width=\"1.5\"/><circle cx=\"38\" cy=\"38\" r=\"33\" fill=\"#f7f9ff\"/><g transform=\"translate(9 9) scale(.58)\"><g transform=\"rotate(-40 50 50)\"><rect x=\"12\" y=\"45\" width=\"46\" height=\"10\" rx=\"4\" fill=\"#9aa3b5\" stroke=\"#1b1e27\" stroke-width=\"3\"/><path d=\"M58 45 L78 45 C88 45 92 52 88 55 L58 55 Z\" fill=\"#e6ebf3\" stroke=\"#1b1e27\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M20 50h28\" stroke=\"#fff\" stroke-width=\"2\" opacity=\".7\"/></g></g></g></svg>"}];
const colorList=['#aeddff','#92afff','#d6afff','#ffce57'];
function cardArt(c,prefix){
 const art=c.svg.replaceAll('ac'+String(c.id).padStart(3,'0'),prefix+'art'+c.id);
 return '<small>'+c.rarity+'</small><div class="artBox">'+art+'</div><b>'+c.name+'</b>'
}
function openPack(){
 $('.deck').hidden=true;cards.hidden=false;$('#cardHint').textContent='Toca las cartas para descubrirlas.';packBtn.querySelector('span').textContent='Repetir sobre de prueba';
 cards.innerHTML=group.map((c,i)=>'<button class="collectible" aria-label="Revelar carta '+(i+1)+'" style="--n:'+i+';--tone:'+colorList[c.rank]+'"><div class="cardBack"><img alt="" src="media/brand.webp"></div><div class="cardFace">'+cardArt(c,'pack')+'</div></button>').join('');
 $$('.collectible').forEach((el,i)=>el.onclick=()=>{
 const flip=el.classList.toggle('flipped'),cnt=$$('.flipped').length;
 el.setAttribute('aria-label',flip?group[i].name+' · '+group[i].rarity+' · Ocultar':'Revelar carta '+(i+1));
 $('#cardHint').textContent=cnt===3?'¡Sobre completo! Descubre el resto de la colección en Medipro.':cnt+' de 3 cartas reveladas.'
 })
}
packBtn.onclick=openPack;
const searchDialog=$('#finder'),findInput=$('#findInput');
const pages=[['Demo de estudio','funciones','layout'],['El cerebro de Medi','medi','spark'],['Las expresiones de Medi','gestos','heart'],['Calculadora de notas','examen','calculator'],['Niveles y desbloqueos','niveles','goal'],['Sobre de prueba','album','cards'],['Hospital virtual','hospital','hospital'],['Aviso de 20 segundos','turno','clock'],['Casos clínicos y seguimiento','turno','hospital'],['Preguntas frecuentes','preguntas','question'],['Descargas para Windows y Android','descargar','download']].map(([label,hash,ic])=>({label,hash,ic,group:'Sección'})).concat(directory.flatMap(([group,items],id)=>items.map(([ic,label,d])=>({label,hash:'herramientas',ic,group,id,d}))));
function searchPages(){
 const q=normalize(findInput.value.trim()),result=pages.filter(o=>normalize([o.label,o.group,o.d||''].join(' ')).includes(q));
 $('#found').innerHTML=result.map(o=>'<a href="#'+o.hash+'">'+icon(o.ic)+'<span>'+o.label+'<small>'+o.group+'</small></span>'+icon('chev')+'</a>').join('')||'<p>No hay coincidencias. Prueba «MIR» o «Notion».</p>';
 $$('#found a').forEach((b,i)=>{b.onclick=()=>{const item=result[i];if(item.id!==undefined)selectGroup(item.id);searchDialog.close()}})
}
function openSearch(){searchDialog.showModal();findInput.value='';searchPages();findInput.focus()}
$$('[data-find]').forEach(b=>b.onclick=openSearch);
findInput.oninput=searchPages;findInput.onkeydown=e=>{if(e.key==='Enter')$('#found a')?.click()};
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();openSearch()}});
