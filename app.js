'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const icons={
 mute:'M11 4 6 9H2v6h4l5 5zM16 10l5 5m0-5-5 5',unmute:'M11 4 6 9H2v6h4l5 5zM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 play:'!M5.2 4.3A1.45 1.45 0 0 1 7.4 3l12.4 7.7a1.5 1.5 0 0 1 0 2.6L7.4 21a1.45 1.45 0 0 1-2.2-1.3Z',
 pause:'!M5.7 4h4.5v16H5.7zM13.8 4h4.5v16h-4.5z',
 spark:'M10 4q.8 8 8 9-7.2.7-8 9-1-8.3-8-9 7-1 8-9ZM19 2v6m-3-3h6',
 menu:'M3 6h18M3 12h18M3 18h18',x:'M5 5l14 14M19 5 5 19',chev:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',up:'M5 12l7-7 7 7M12 5v15',
 windows:'!M2 4.5 10 3.4v7.9H2zm9.3-1.3L22 1.7v9.6H11.3zM2 12.6h8v8L2 19.5zm9.3 0H22v9.7l-10.7-1.5z',
 android:'!M1 18a11 11 0 0 1 5.2-9.2L4.1 5.2a.63.63 0 0 1 1.1-.6L7.3 8a11.8 11.8 0 0 1 9.4 0l2.1-3.4a.63.63 0 0 1 1.1.6l-2.1 3.6A11 11 0 0 1 23 18ZM6 13a1.1 1.1 0 1 0 2.2 0A1.1 1.1 0 0 0 6 13Zm9.8 0a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 0 0-2.2 0Z',
 moon:'M20 14.5A9 9 0 0 1 9.5 4 9 9 0 1 0 20 14.5Z',sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 layout:'M3 4h18v16H3zM3 9h18M9 9v11',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 hand:'M9 13V4a1.6 1.6 0 1 1 3.2 0v7-3a1.6 1.6 0 1 1 3.2 0v3-1a1.6 1.6 0 1 1 3.2 0v2a1.6 1.6 0 1 1 3.2 0v4a6 6 0 0 1-6 6h-3a7 7 0 0 1-5-2l-5-6a1.8 1.8 0 0 1 2.6-2.4L9 15',
 calculator:'M5 2h14v20H5zM8 6h8v3H8zM8 13h.2M12 13h.2M16 13h.2M8 17h.2M12 17h.2M16 17h.2',
 hospital:'M5 21V3h14v18M2 21h20M12 6v6M9 9h6M10 21v-5h4v5', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
 cards:'M8 6h13v16H8zM5 18l-3-14 13-2 .4 1M14.5 10v7m-3.5-3.5h7',
 question:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-2 1.2-2 1.6-2 3M12 17.5v.1',shield:'M12 2 3 6v5q1 7 9 11 8-4 9-11V6zM8 11l3 3 5-5',
 tasks:'M10 6h11M10 12h11M10 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2',check:'M5 12l4 4L19 6',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2zM7 3v4M17 3v4M3 10h18M8 15h.5M13 15h.5',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 book:'M12 6q-5-3-10-2v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15',
 chart:'M4 20v-6m8 6V4m8 16V9',goal:'M19 7a9 9 0 1 1-4-3M16 12a4 4 0 1 1-4-4M12 12l9-10M17 3v4h4',
 grad:'M2 9l10-6 10 6-10 6zM6 12v5q6 5 12 0v-5M22 9v7',
 pulse:'M2 12h5l3-9 4 18 3-9h5',sync:'M3 5v6h6M21 19v-6h-6M3 11a9 9 0 0 1 17-3M21 13a9 9 0 0 1-17 3',heart:'M12 21 3 12C-2 4 7 0 12 7c5-7 14-3 9 5z',
 pen:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M14 21h7',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6'
};
function svg(name){
 const d=icons[name],fill=d.startsWith('!');
 return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(fill?'currentColor':'none')+'" fill-rule="evenodd" stroke="'+(fill?'none':'currentColor')+'" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+(fill?d.slice(1):d)+'"/></svg>'
}
const icon=n=>'<i data-icon="'+n+'">'+svg(n)+'</i>';
$$('i[data-icon]').forEach(x=>x.innerHTML=svg(x.dataset.icon));
const head=$('#top'),menu=$('.menuBtn'),links=$$('nav a');
function showMenu(open){
 head.classList.toggle('open',open);menu.setAttribute('aria-expanded',open);
 menu.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');menu.innerHTML=icon(open?'x':'menu')
}
menu.onclick=()=>showMenu(!head.classList.contains('open'));
document.addEventListener('click',e=>{if(head.classList.contains('open')&&!e.composedPath().includes(menu))showMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&head.classList.contains('open')){showMenu(false);menu.focus()}});
function navigation(){
 head.classList.toggle('solid',scrollY>35);$('.readline').style.setProperty('--reading',scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight));
 let active=links.filter(a=>$(a.hash).getBoundingClientRect().top<=innerHeight*.32).pop();{const nv=$('#niveles');if(nv&&active){const t=nv.getBoundingClientRect().top;if(t<=innerHeight*.32&&$(active.hash).getBoundingClientRect().top<t)active=null}}
 links.forEach(a=>{let current=a===active&&$('#descargar').getBoundingClientRect().top>innerHeight*.45;a.classList.toggle('current',current);if(current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
addEventListener('scroll',navigation,{passive:true});navigation();
addEventListener('resize',()=>{if(innerWidth>1000&&head.classList.contains('open'))showMenu(false);navigation()});
const watch=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');watch.unobserve(e.target)}}),{rootMargin:'0px 0px 50px 0px'});
$$('.reveal').forEach(el=>watch.observe(el));
const film=$('#film'),video=$('video'),info=$('#info');
$$('[data-film]').forEach(b=>b.onclick=()=>{film.showModal();video.currentTime=Number(b.dataset.start)||0;video.play().catch(()=>{})});
film.onclose=()=>{video.pause();video.currentTime=0};
$$('[data-info]').forEach(b=>b.onclick=()=>info.showModal());
$$('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$$('dialog').forEach(d=>d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom))d.close()}));

function choices(container,data,fn){
 const box=$(container);
 box.innerHTML=data.map(([t,i])=>'<button type="button">'+(i?icon(i):'')+t+'</button>').join('');
 const bs=Array.from(box.children);
 function select(index){bs.forEach((b,j)=>b.setAttribute('aria-pressed',j===index));fn(index)}
 bs.forEach((b,j)=>b.onclick=()=>select(j));select(0);return select
}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const format=n=>n.toLocaleString('es-ES',{maximumFractionDigits:2});
const tg=$('#target'),ans=$('#answered');
function grade(){
 const count=+ans.max,grade=Number(tg.value),n=Number(ans.value),min=Math.ceil((.3*count*grade+n)/4-1e-8),best=n*10/count;
 $('#tg').textContent=format(grade)+' / 10';$('#ans').textContent=n+' / '+count;
 $('#result').innerHTML=min>n?'<b>Máximo de '+format(best)+'</b>Necesitas contestar al menos '+Math.ceil(grade*count/10-1e-8)+' preguntas para optar a esa nota.':'<b>'+min+(min===1?' acierto':' aciertos')+'</b>'+(n-min)+(n-min===1?' fallo':' fallos')+' · '+(count-n)+' en blanco<br>Nota de '+format((min-(n-min)/3)*10/count)+' sobre 10';
 $('.grade img').src='media/'+(min>n?'m13':min===count?'m07':'m19')+'.webp'
}
tg.oninput=ans.oninput=grade;grade();
const directory=[
 ['Organización',[
 ['tasks','Hoy y tareas','Reúne tus clases y pendientes del día. Crea tareas con etiquetas, duración y asignatura. Si una queda pendiente, Medi busca otro hueco y tú decides.'],
 ['calendar','Calendario y horario','Importa archivos .ics, registra exámenes y reserva tiempo para las prácticas. Revisa la semana para encontrar horas libres.'],
 ['book','Asignaturas y Notion','Agrupa las materias por curso y semestre. Abre tus apuntes, busca dentro de las páginas y consulta los materiales que ya están guardados sin conexión.'],
 ['goal','Objetivos','Fija una fecha y una meta por horas o por pasos. Cada bloque de estudio suma tiempo automáticamente al objetivo que le corresponde.']
 ]],
 ['Estudio',[
 ['clock','Enfoque','Monta una sesión según el tiempo disponible o elige «Hasta terminar». Alterna tareas y descansos, pausa y retoma desde donde te quedaste.'],
 ['moon','Concentración máxima','Estudia bajo un cielo de estrellas, con lluvia, cafetería o ruido de fondo. Mantén el reloj flotante mientras consultas apuntes en vista dividida.'],
 ['calculator','Exámenes y notas','Revisa la cuenta atrás de los últimos siete días. Combina test y notas directas, configura pesos y penalizaciones, y calcula cuánto necesitas en cada parte.'],
 ['spark','Recomendaciones de Medi','Compara el tiempo previsto con el real. Medi usa el historial y tus apuntes para estimar la duración de tareas parecidas y sugerir cuándo hacerlas.']
 ]],
 ['Carrera',[
 ['grad','Expediente','Revisa tu plan de estudios, las asignaturas superadas y la media ponderada. Consulta la evolución de tus notas durante la carrera.'],
 ['hospital','Prácticas','Guarda por rotación el servicio, el centro, los turnos y los días pendientes. Cada rotación tiene una libreta de apuntes e historias clínicas que puedes exportar a PDF.'],
 ['pen','Trabajo de fin de grado','Organiza las fases del TFG, los datos de tu tutor y las reuniones. Las fechas de entrega aparecen en el calendario y puedes exportar el seguimiento a PDF.'],
 ['goal','Objetivo MIR','Fija un número de orden objetivo y la fecha de examen. Ordena tus especialidades y hospitales preferidos y compara tus opciones con las referencias que introduzcas.']
 ]],
 ['Bibliomed',[
 ['book','Fármacos e interacciones','Busca fichas de fármacos, revisa dosis y estudia las interacciones desde la biblioteca de consulta.'],
 ['pulse','Laboratorio y calculadoras','Repasa valores de laboratorio y abre calculadoras como Glasgow, IMC, anión gap o aclaramiento de creatinina.'],
 ['search','Síntomas y algoritmos','Practica el diagnóstico diferencial a partir de síntomas y consulta los esquemas de urgencias como material de estudio.'],
 ['heart','Exploración, tríadas y siglas','Repasa maniobras de exploración, consulta tríadas clínicas y descifra las abreviaturas de tus apuntes.']
 ]],
 ['Progreso',[
 ['chart','Estadísticas y resúmenes','Compara tus horas por materia, las rachas y las franjas en que rindes más. Revive tu semana y tu cuatrimestre en formato de historias.'],
 ['spark','Misiones y liga','Suma experiencia, supera misiones diarias, desbloquea logros y sube de nivel. La liga semanal te da una meta a corto plazo.'],
 ['cards','Álbum de guardia','Alcanza el nivel 5 para abrir sobres. Colecciona cartas, sube sus estrellas con repetidas y canjea fragmentos por cartas comunes, raras o épicas.'],
 ['hospital','Hospital virtual','Alcanza el nivel 10 e invierte los medis que ganas al estudiar en ampliar tu hospital. Gestiona al equipo y toma decisiones sobre pacientes simulados durante la guardia.']
 ]],
 ['Ajustes',[
 ['sun','Diseño a tu gusto','Elige el tema, el color y el fondo de pantalla. Personaliza el menú y activa el modo ligero si tu dispositivo lo necesita.'],
 ['sync','Sincronización local','Vincula Windows y Android por wifi con un código QR. Puedes hacer copias de seguridad de tus datos y recuperarlas desde los ajustes.'],
 ['spark','Memoria de Medi','Explora las relaciones entre tu horario, el esfuerzo y el progreso. Revisa sus conclusiones, corrígelas, exporta la información o borra la memoria.'],
 ['layout','Accesos rápidos y avisos','Utiliza la búsqueda general, configura notificaciones y consulta el widget de Android. Si quieres volver a ver el recorrido guiado, lo encontrarás en Ajustes.']
 ]]
];
const selectGroup=choices('#groups',directory.map(x=>[x[0]]),i=>{
 const dest=$('#catalogList'),changed=dest.childElementCount>0;dest.innerHTML=directory[i][1].map(([ic,t,d])=>'<div class="feature">'+icon(ic)+'<div><h3>'+t+'</h3><p>'+d+'</p></div></div>').join('');if(changed)appear(dest)
});
const packages={
 win:{name:'Medipro-Instalador-6.2.0.exe',len:131827922,parts:8,hash:'21d56147ae98e7dfb483ec2063b6297407e14a3a39ff8d38e6b7a2265cbad48f'},
 android:{name:'Medipro-6.2.0.apk',len:35263296,parts:1,hash:'65d0641440c4e97c63d10df4c895db7779529a49f78af0de47e465639beab99f'}
};
$('#hashes').innerHTML=Object.values(packages).map(d=>'<div><b>'+d.name+'</b><code>'+d.hash+'</code></div>').join('');
let controller,saveURL;
const transfer=$('#transfer'),dlStatus=$('#status'),progress=$('#transfer progress'),saveAgain=$('#saveAgain'),cancel=$('#stopDl');
async function getInstaller(key){
 if(controller)return;
 const d=packages[key];controller=new AbortController();const {signal}=controller;
 transfer.hidden=false;saveAgain.hidden=true;progress.hidden=false;progress.value=0;cancel.hidden=false;
 if(saveURL){URL.revokeObjectURL(saveURL);saveURL=null}
 $$('[data-download]').forEach(x=>x.disabled=true);
 dlStatus.textContent='Preparando '+d.name+'…';
 if(transfer.getBoundingClientRect().bottom>innerHeight)transfer.scrollIntoView({block:'center'});
 try{
 const out=new Uint8Array(d.len);let received=0;
 for(let i=0;i<d.parts;i++){
 const path='downloads/'+d.name+(d.parts>1?'.part'+String(i).padStart(2,'0'):'');
 const start=received;
 for(let retry=0;retry<3;retry++){
 try{
 received=start;const r=await fetch(path,{signal});
 if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw new Error('Unavailable');
 const reader=r.body.getReader();
 while(true){const {done,value}=await reader.read();if(done)break;out.set(value,received);received+=value.length;
 let pct=Math.floor(99*received/d.len);progress.value=pct;dlStatus.textContent='Descargando Medipro · '+pct+' %'}
 if(received-start!==(d.parts>1?Math.min(d.len-start,16777216):d.len))throw new Error('Bad length');
 break
 }catch(err){if(signal.aborted||retry===2)throw err;dlStatus.textContent='Reconectando…';await new Promise(r=>setTimeout(r,800))}
 }
 }
 dlStatus.textContent='Comprobando el archivo…';
 const buf=await crypto.subtle.digest('SHA-256',out);
 if(signal.aborted)throw new Error('Canceled');
 if(Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')!==d.hash)throw new Error('Integrity');
 const blob=new Blob([out],{type:key==='win'?'application/octet-stream':'application/vnd.android.package-archive'});saveURL=URL.createObjectURL(blob);
 saveAgain.download=d.name;saveAgain.href=saveURL;saveAgain.hidden=false;saveAgain.click();
 progress.value=100;dlStatus.textContent=key==='win'?'Archivo verificado. Ábrelo para instalar: si Windows dice «Windows protegió su PC», pulsa «Más información» y «Ejecutar de todas formas».':'Archivo verificado. Ábrelo en el móvil: si te lo pide, permite instalar aplicaciones de origen desconocido.';
 }catch(e){progress.hidden=true;dlStatus.textContent=signal.aborted?'Descarga cancelada.':e.message==='Integrity'?'La verificación ha fallado. El archivo no se ha guardado.':'No se pudo completar la descarga. Comprueba tu conexión y vuelve a elegir el dispositivo.'}
 finally{controller=null;cancel.hidden=true;$$('[data-download]').forEach(x=>x.disabled=false)}
}
cancel.onclick=()=>controller?.abort();
$$('[data-download]').forEach(b=>b.onclick=()=>getInstaller(b.dataset.download));
