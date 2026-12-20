'use strict';
// Fragmentos de Medipro 3.4.0 · © 2026 Jaime Andrés González González
const S={settings:{focus:25,brk:5,zen:true}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const TODAY=()=>ymd(new Date());
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const wdi=s=>(parse(s).getDay()+6)%7;
const num=(x,d=1)=>(Math.round(x*10**d)/10**d).toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d});
const DN=['lun','mar','mié','jue','vie','sáb','dom'],DI=['L','M','X','J','V','S','D'];
const DL=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const MN=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const COLORS=['#e4572e','#0b7a6e','#5b5bd6','#c98a12','#c2417a','#2f74c0','#4a8c5c','#8a6a4a'];
const TYPES={examen:'Examen',clase:'Clase',estudio:'Estudio',entrega:'Entrega',otro:'Otro'};
const PRIO=['Normal','Importante','Urgente'];
const mimg=(k,cls='')=>MEDI[k]?`<img src="${MEDI[k]}" alt="Medi" class="${cls}">`:'';
const FLAME='<svg viewBox="0 0 24 24" fill="currentColor" class="flame"><path d="M12.5 2c.6 3.4 5.5 5.7 5.5 11a6 6 0 0 1-12 0c0-2.6 1.3-4.4 2.6-5.6.1 1.8.9 3 2.1 3.6-.5-3.6.6-6.6 1.8-9z"/></svg>';
const SHIELD='<svg viewBox="0 0 24 24" fill="currentColor" class="shield"><path d="M12 2.5 4.5 5.4V11c0 4.8 3.2 9 7.5 10.5 4.3-1.5 7.5-5.7 7.5-10.5V5.4z"/></svg>';
const TROPHY='<svg viewBox="0 0 40 40"><path d="M12 6h16v8a8 8 0 0 1-16 0z" fill="#f2b632"/><path d="M12 9H7.5a5 5 0 0 0 5.5 6M28 9h4.5a5 5 0 0 1-5.5 6" fill="none" stroke="#f2b632" stroke-width="2.6"/><path d="M18 21.5h4v6h-4z" fill="#d99a1e"/><path d="M13 33h14l-2-5.5H15z" fill="#d99a1e"/><path d="m20 8.5 1.5 3.1 3.4.5-2.4 2.4.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.4-2.4 3.4-.5z" fill="#fff" opacity=".9"/></svg>';
const gem=(c,big)=>`<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 42 13.5v21L24 45 6 34.5v-21z" fill="${c}"/><path d="M24 3 42 13.5 24 24 6 13.5z" fill="#fff" opacity=".3"/><path d="M24 24v21L6 34.5v-21z" fill="#000" opacity=".14"/><path d="m24 12 9.5 5.5v11L24 34l-9.5-5.5v-11z" fill="#fff" opacity=".2"/></svg>`;
/* ligas con nombres del hospital; cada una conserva el color y el trofeo de siempre (bronce, plata, oro…) */
const LG=[['Estudiante','#b0743c',300,'bronce'],['Interno','#98a2ad',420,'plata'],['R1','#d4a017',560,'oro'],['R2','#14a06f',720,'esmeralda'],['R3','#d1293f',900,'rubi'],['R4','#7c4ddb',1100,'amatista'],['R5','#9a6cf0',1320,'opalo'],['Adjunto','#c9b48f',1560,'perla'],['Jefe de servicio','#4a4a55',1820,'obsidiana'],['Eminencia','#7fc2e6',0,'diamante']];
const lgi=(i,cls='lgimg')=>MEDI['lg_'+LG[i][3]]?`<img src="${MEDI['lg_'+LG[i][3]]}" alt="Liga ${LG[i][0]}" class="${cls}">`:gem(LG[i][1]);
const lgDown=i=>i?Math.round(LG[i-1][2]*0.6):0;
const TITLES=[[1,'Novato del aula'],[3,'Estudiante aplicado'],[6,'Alumno interno'],[10,'Residente R1'],[15,'Residente R2'],[20,'Residente R3'],[25,'Residente R4'],[30,'Adjunto'],[40,'Jefe de servicio'],[50,'Catedrático']];
const title=l=>TITLES.filter(x=>l>=x[0]).pop()[1];
const CHECK='<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const subOf=id=>S.subjects.find(s=>s.id===id)||{id:'',name:'Sin asignatura',color:'#9a9ca5'};
const chip=id=>{const s=subOf(id);return`<span class="chip" style="--c:${esc(s.color)}">${esc(s.name)}</span>`};
const fmtD=s=>{const d=parse(s);return`${DN[(d.getDay()+6)%7]} ${d.getDate()} ${MN[d.getMonth()].slice(0,3)}`};
const rel=s=>{if(!s)return'';const n=diff(TODAY(),s);return n===0?'Hoy':n===1?'Mañana':n===-1?'Ayer':fmtD(s)};
const fmtM=m=>{m=Math.round(m);const h=Math.floor(m/60),r=m%60;return h?(h+' h'+(r?' '+r+' min':'')):r+' min'};
const hrs=m=>(Math.round(m/6)/10).toString().replace('.',',');
const minsOn=(d,sub)=>S.sessions.filter(x=>x.date===d&&(!sub||x.sub===sub)).reduce((a,x)=>a+(+x.min||0),0);
const subOpts=(none='Sin asignatura')=>[['',none],...S.subjects.filter(s=>!s.off).map(s=>[s.id,s.name]),...S.subjects.filter(s=>s.off).map(s=>[s.id,s.name+' (no la curso)'])];
const mondayOf=d=>addDays(d,-wdi(d));
const fmtMin=m=>m>=60?`${Math.floor(m/60)} h${m%60?' '+m%60+' min':''}`:`${m} min`;
const stepsOf=x=>Array.isArray(x.steps)?x.steps:[];
let taskRow=function(x){const t=TODAY(),late=!x.done&&x.due&&x.due<t,st=stepsOf(x),sd=st.filter(s=>s.d).length;
 return`<li class="task ${x.done?'on':''}"><button class="chk" data-act="tt" data-id="${esc(x.id)}" aria-label="${x.done?'Marcar pendiente':'Marcar hecha'}: ${esc(x.title)}">${CHECK}</button>
 <div class="tb" data-act="et" data-id="${esc(x.id)}"><div class="tt">${esc(x.title)}</div><div class="meta">${x.sub?chip(x.sub):''}${(x.tags||[]).map(tagChip).join('')}${x.due?`<span class="${late?'late':''}">${late?'Atrasada · ':''}${rel(x.due)}</span>`:''}${x.prio>0?`<span class="flag p${x.prio}">${PRIO[x.prio]}</span>`:''}${x.est?`<span class="est">≈ ${fmtMin(+x.est)}</span>`:''}${st.length?`<span class="stp">${sd}/${st.length} pasos</span>`:''}${x.notes?'<span>Con notas</span>':''}</div></div></li>`};
{const r0=taskRow;taskRow=function(x){let h=r0(x);if(!x||x.done)return h;try{const p=fHasP(x);
 if(p){const r=mRest(x);h=h.replace('<div class="meta">',`<div class="meta"><span class="tprog" style="--p:${x.prog}%"${x.resume&&x.resume.note?` title="Lo dejaste en: ${esc(x.resume.note)}"`:''}><i></i>${x.prog} % · quedan ≈${fmtM(r.min)}</span>`)}
 const lab=p?'Retomar':'Empezar un pomodoro con';h=h.replace(/<\/li>\s*$/,`<button type="button" class="tplay${p?' on':''}" data-fp="go" data-id="${esc(x.id)}" aria-label="${lab} «${esc(x.title)}»" title="${p?'Retomar':'Enfocarte en esta tarea'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z"/></svg></button></li>`)}catch(e){}return h}}
function vHoy(){
 const t=TODAY(),d=new Date(),h=d.getHours(),sal=h<6?'Buenas noches':h<13?'Buenos días':h<21?'Buenas tardes':'Buenas noches';
 const done=minsOn(t),goal=+S.settings.daily||180,p=Math.min(1,done/goal),C=2*Math.PI*20;
 const exam=S.events.filter(e=>e.type==='examen'&&e.date>=t).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
 const mon=addDays(t,-wdi(t)),days=[...Array(7)].map((_,i)=>addDays(mon,i)),tot=days.map(x=>minsOn(x)),scale=Math.max(goal,...tot)*1.08;
 const wk=days.map((x,i)=>`<div class="wcol ${x===t?'today':''}" title="${fmtD(x)}: ${fmtM(tot[i])}">${S.subjects.concat([{id:'',color:'#9a9ca5'}]).map(s=>{const m=S.sessions.filter(z=>z.date===x&&(z.sub||'')===s.id).reduce((a,z)=>a+(+z.min||0),0);return m?`<i style="--c:${esc(s.color)};height:${m/scale*100}%"></i>`:''}).join('')}</div>`).join('');
 const tasks=S.tasks.filter(x=>!x.done&&x.due&&x.due<=t).sort((a,b)=>b.prio-a.prio||a.due.localeCompare(b.due));
 const upc=upcoming(t,7).slice(0,5),ed=exam?diff(t,exam.date):0,G=GD,[k,hd,ph]=mood(G),L=S.game.league,need=Math.max(0,25-done);
 return`<section class="hero"><div class="hcopy"><p class="eyebrow">${DL[d.getDay()]}, ${d.getDate()} de ${MN[d.getMonth()]}</p><h1>${sal}${S.name?', <em>'+esc(S.name)+'</em>':''}</h1>
  <p class="hsay"><b>${hd}</b> ${ph}</p><div class="hact"><button class="btn acc" data-go="enfoque">${T.run?'Ver el temporizador':'Empezar a estudiar'}</button></div></div>
  <button class="mbtn hmedi" data-act="medi" aria-label="Otra frase de Medi">${mimg(k)}</button></section>

 <div class="kpis">
  <button class="kpi" data-go="logros"><span class="ki fire">${FLAME}</span><span class="kt"><b class="serif" data-n="${G.streak}">${G.streak}</b><em>${G.streak===1?'día':'días'} de racha · ${G.todayDone?'hoy ya cuenta':'faltan '+fmtM(need)}</em></span></button>
  <button class="kpi" data-go="enfoque"><span class="ki kring"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="tr" cx="24" cy="24" r="20"/><circle class="pr" cx="24" cy="24" r="20" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}"/></svg></span><span class="kt"><b class="serif">${hrs(done)} h</b><em>hoy · meta ${hrs(goal)} h</em></span></button>
  <button class="kpi" data-go="logros"><span class="ki lvl">${G.lvl}</span><span class="kt"><b>Nivel ${G.lvl}</b><em>${title(G.lvl)}</em></span></button>
  <button class="kpi" data-go="logros"><span class="ki lg">${lgi(L,'lgchip')}</span><span class="kt"><b>Liga ${LG[L][0]}</b><em>clasificación semanal</em></span></button>
 </div>
 <div class="hoy">
  <section class="card w2"><h2>Para hoy </h2>
   ${tasks.length?`<ul class="tasks">${tasks.map(taskRow).join('')}</ul>`:'<p class="empty">Nada pendiente para hoy. 🎉</p>'}
   <form class="qadd" data-form="qt"><input class="inp" name="t" placeholder="Añadir tarea para hoy…" aria-label="Nueva tarea para hoy"><button class="btn pri">Añadir</button></form></section>
  <section class="card dark">${exam?`<div><div class="lbl">Próximo examen</div><h2 style="margin:6px 0 0;font-size:19px">${esc(exam.title)}</h2></div><div><div class="big serif">${ed===0?'Hoy':ed+(ed===1?' día':' días')}</div><div class="lbl">${fmtD(exam.date)}${exam.time?' · '+esc(exam.time):''}</div></div>`:`<div><div class="lbl">Próximo examen</div><h2 style="margin:6px 0 0;font-size:19px">Sin exámenes a la vista</h2></div><button class="btn" data-act="ne" data-type="examen" style="align-self:flex-start">Añadir examen</button>`}</section>
 </div>`}
let T={mode:'focus',run:false,end:0,left:0,sub:''};T.left=S.settings.focus*60;
const tDur=()=>(T.cd&&T.cd[T.mode])||(T.mode==='focus'?+S.settings.focus:+S.settings.brk)*60;
const tLeft=()=>T.run?Math.max(0,Math.round((T.end-Date.now())/1000)):T.left;
const mmss=s=>pad(Math.floor(s/60))+':'+pad(s%60);
const TICKS=(()=>{let o='<g class="tks">';for(let i=0;i<60;i++){const a=i/60*2*Math.PI,l=i%5?47.2:45.6,c=Math.cos(a),n=Math.sin(a);o+=`<line x1="${(50+49*c).toFixed(2)}" y1="${(50+49*n).toFixed(2)}" x2="${(50+l*c).toFixed(2)}" y2="${(50+l*n).toFixed(2)}"${i%5?'':' class="mj"'}/>`}return o+'</g>'})();
function vFoco(){const t=TODAY(),todays=S.sessions.filter(x=>x.date===t),tot=todays.reduce((a,x)=>a+(+x.min||0),0),C=2*Math.PI*42,s=subOf(T.sub);
 const per=S.subjects.map(x=>({s:x,m:minsOn(t,x.id)})).filter(x=>x.m);
 return`<div class="head"><div><h1>Enfoque</h1><p>Bloques de concentración con descansos. Cada bloque terminado suma a tus objetivos.</p></div></div>
 <div class="focus"><section class="card timer"><div class="seg" role="group" aria-label="Modo"><button data-act="tm" data-m="focus" aria-pressed="${T.mode==='focus'}">Concentración</button><button data-act="tm" data-m="brk" aria-pressed="${T.mode==='brk'}">Descanso</button></div>
 <div class="tring ${T.run?'run':''} ${T.mode==='brk'?'brk':''}" style="--c:${T.mode==='brk'?'#14a06f':s.id?esc(s.color):'var(--acc)'}"><i class="tglow" aria-hidden="true"></i><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="tgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient></defs>${TICKS}<circle class="tr" cx="50" cy="50" r="42"/><circle class="pr" id="tRing" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-tLeft()/tDur())}"/>${(()=>{const a=tLeft()/tDur()*2*Math.PI;return`<circle class="hd" id="tHead" cx="${(50+42*Math.cos(a)).toFixed(2)}" cy="${(50+42*Math.sin(a)).toFixed(2)}" r="2.6"/>`})()}</svg>
 <div class="in"><div class="t serif" id="tTime">${mmss(tLeft())}</div><div class="lbl">${T.mode==='brk'?'Descanso':esc(s.name)}</div></div></div>
 <div class="tctl"><button class="btn acc" data-act="tgo" id="tGo">${T.run?'Pausar':tLeft()<tDur()?'Continuar':'Empezar'}</button><button class="btn" data-act="trs">Reiniciar</button>${T.mode==='focus'?'<button class="btn ghost" data-act="tfin">Terminar y guardar</button>':''}${T.run&&T.mode==='focus'?'<button class="btn ghost" data-act="zen">Modo inmersivo</button>':''}</div>
 <label class="sw2 zsw"><input type="checkbox" data-zen ${S.settings.zen!==false?'checked':''}><span></span><div><b>Concentración máxima al empezar</b><p class="lbl">Pantalla sin distracciones, con tus tareas y la Bibliomed a mano.</p></div></label>
 <div class="durs"><label>Asignatura <select class="sel" data-tsub style="width:auto;margin-left:6px">${subOpts().map(([v,l])=>`<option value="${esc(v)}" ${v===T.sub?'selected':''}>${esc(l)}</option>`).join('')}</select></label></div>
 <div class="durs"><div class="seg">${[[25,5],[50,10],[90,15]].map(([a,b])=>`<button data-act="tdur" data-a="${a}" data-b="${b}" aria-pressed="${+S.settings.focus===a&&+S.settings.brk===b}">${a}/${b}</button>`).join('')}</div></div></section>
 <section class="card">${(()=>{const[k,h,p]=mood(GD);return`<div class="mhead" style="margin-bottom:18px"><button class="mbtn" data-act="medi" aria-label="Otra frase de Medi">${mimg(k)}</button><div class="bub" style="flex:1"><h2 style="font-size:26px!important">${h}</h2><p>${p}</p></div></div>`})()}${(()=>{const P=S.tasks.filter(x=>!x.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(b.prio||0)-(a.prio||0));return`<h2>Tareas pendientes </h2>${P.length?`<ul class="tasks ftasks">${P.slice(0,6).map(taskRow).join('')}</ul>${P.length>6?`<p class="lbl" style="margin:4px 0 0">y ${P.length-6} más</p>`:''}`:'<p class="empty">Nada pendiente. Buen momento para un bloque.</p>'}<div style="margin:10px 0 24px"><button class="btn ghost" data-act="nt">Nueva tarea</button></div>`})()}<h2>Hoy <span class="lbl">${fmtM(tot)}</span></h2>${per.length?per.map(x=>`<div class="srow"><span class="chip" style="--c:${esc(x.s.color)}">${esc(x.s.name)}</span><b>${fmtM(x.m)}</b><div class="bar" style="--c:${esc(x.s.color)}"><i style="width:${x.m/Math.max(tot,1)*100}%"></i></div></div>`).join(''):'<p class="empty">Todavía no hay sesiones hoy.</p>'}
</section></div>`}
const DNL=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const HK={clase:['Clase','#5b6cff'],practicas:['Prácticas','#17b38a'],seminario:['Seminario','#9b6bff'],otro:['Otro','#59607a']};
const t2m=s=>{const[a,b]=String(s||'0:0').split(':').map(Number);return(a||0)*60+(b||0)},m2t=m=>pad(Math.floor(m/60)%24)+':'+pad(Math.round(m%60));
const nowM=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
function weekGrid(edit,mon){mon=mon||hwMon();const days=[0,1,2,3,4,5,6].map(i=>addDays(mon,i)),per=days.map(d=>slotsOn(d));const show=[0,1,2,3,4].concat([5,6].filter(i=>per[i].length));
 const all=per.flat();let h0=8*60,h1=20*60;all.forEach(x=>{h0=Math.min(h0,Math.floor(t2m(x.s)/60)*60);h1=Math.max(h1,Math.ceil(t2m(x.e)/60)*60)});const ph=44/60,H=(h1-h0)*ph;
 const t=TODAY(),n=nowM();
 return`<div class="wg" style="--cols:${show.length};--h:${H}px"><div class="wgh"><span></span>${show.map(i=>{const d=days[i],x=parse(d);return`<b class="${d===t?'on':''}">${DNL[i]}<small>${x.getDate()} ${MN[x.getMonth()].slice(0,3)}</small></b>`}).join('')}</div>
 <div class="wgb"><div class="wgt">${Array.from({length:(h1-h0)/60+1},(_,i)=>`<span style="top:${i*60*ph}px">${pad(h0/60+i)}:00</span>`).join('')}</div>
 ${show.map(i=>{const d=days[i];return`<div class="wgd ${d===t?'on':''}" ${edit?`data-ux="slotnew" data-k="${i}" data-date="${d}" data-h0="${h0}"`:''}>${d===t&&n>=h0&&n<=h1?`<i class="wgnow" style="top:${(n-h0)*ph}px"></i>`:''}${per[i].map(x=>{const c=x.sub?subOf(x.sub).color:(HK[x.k]||HK.clase)[1],rt=repTxt(x);return`<button type="button" class="wgs ${x.rep&&x.rep!=='sem'?'var':''}" data-ux="slot" data-k="${esc(x.id)}" data-date="${d}" style="top:${(t2m(x.s)-h0)*ph}px;height:${Math.max(22,(t2m(x.e)-t2m(x.s))*ph-2)}px;--c:${esc(c)}" title="${esc(rt||'Todas las semanas')}"><b>${esc(x.t||(x.sub?subOf(x.sub).name:(HK[x.k]||HK.clase)[0]))}</b><span>${esc(x.s)}–${esc(x.e)}${x.l?' · '+esc(x.l):''}</span></button>`}).join('')}</div>`}).join('')}</div></div>`}
function heatmap(){const D=minDay(),t=TODAY(),W=26,start=addDays(mondayOf(t),-(W-1)*7),lv=m=>!m?0:m<30?1:m<60?2:m<120?3:m<180?4:5;
 let cells='',months='',lastM=-1;for(let w=0;w<W;w++){const wk=addDays(start,w*7),mo=parse(wk).getMonth();if(mo!==lastM){months+=`<span style="grid-column:${w+2}">${MN[mo].slice(0,3)}</span>`;lastM=mo}
  for(let d=0;d<7;d++){const day=addDays(wk,d);if(day>t){cells+=`<i class="hm-x" style="grid-column:${w+2};grid-row:${d+2}"></i>`;continue}const m=D[day]||0;
   cells+=`<i class="hm-${lv(m)}" style="grid-column:${w+2};grid-row:${d+2}" data-tip="<b>${fmtD(day)}</b><br>${m?fmtM(m)+' de estudio':'Sin estudio'}" tabindex="-1"></i>`}}
 const tot=Object.entries(D).filter(([d])=>d>=start).reduce((a,[,m])=>a+m,0),days=Object.entries(D).filter(([d,m])=>d>=start&&m>0).length;
 return`<section class="card w2"><h2>Calendario de estudio <span class="lbl">últimos 6 meses · ${fmtM(tot)} en ${days} días</span></h2>
 <div class="hm" role="img" aria-label="Minutos de estudio por día en los últimos seis meses"><div class="hmm">${months}</div>${['L','','X','','V','','D'].map((l,i)=>`<b style="grid-row:${i+2}">${l}</b>`).join('')}${cells}</div>
 <div class="hml"><span>Menos</span>${[0,1,2,3,4,5].map(i=>`<i class="hm-${i}"></i>`).join('')}<span>Más</span><span class="lbl" style="margin-left:12px">30 min · 1 h · 2 h · 3 h+</span></div></section>`}
const SEMNOW=()=>{const m=+TODAY().slice(5,7);return m>=2&&m<=7?2:1};
const CSN=['','1.º','2.º','3.º','4.º','5.º','6.º'];
const SEMN=m=>m===1?'1.er semestre':m===2?'2.º semestre':'';
function subCard(s){const t=TODAY(),mon=addDays(t,-wdi(t)),all=S.sessions.filter(x=>x.sub===s.id).reduce((a,x)=>a+(+x.min||0),0),wk=S.sessions.filter(x=>x.sub===s.id&&x.date>=mon).reduce((a,x)=>a+(+x.min||0),0),
  pend=S.tasks.filter(x=>x.sub===s.id&&!x.done).length,ex=S.events.filter(e=>e.sub===s.id&&e.type==='examen'&&e.date>=t).sort((a,b)=>a.date.localeCompare(b.date))[0];
 const ic=s.notion&&s.notion.icon&&!/^https?:/.test(s.notion.icon)?esc(s.notion.icon):`<b>${esc((s.name.trim()[0]||'?').toUpperCase())}</b>`,d=ex?diff(t,ex.date):null;
 return`<section class="card sub" style="--c:${esc(s.color)}" data-act="es" data-id="${esc(s.id)}">
  <div class="subtop"><span class="subic">${ic}</span><div class="subtt"><h3>${esc(s.name)}</h3><p class="${ex&&d<=14?'subex soon':'subex'}">${ex?(d?`Examen en ${d} ${d===1?'día':'días'}`:'Examen hoy')+' · '+fmtD(ex.date):'Sin examen programado'}</p></div></div>
  <div class="subtools">${s.notion?`<button type="button" class="ib" data-ux="ntsub" data-id="${esc(s.id)}" title="Apuntes en Notion" aria-label="Apuntes en Notion">${NLOGO}</button>`:''}<button type="button" class="ib" data-ux="suboff" data-id="${esc(s.id)}" title="No la curso" aria-label="No la curso"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg></button></div>
  <div class="subkv"><div><b>${hrs(wk)}</b><span>h esta semana</span></div><div><b>${hrs(all)}</b><span>h en total</span></div><div><b>${pend}</b><span>${pend===1?'pendiente':'pendientes'}</span></div></div>
  ${s.notion?`<span class="subnt">${NLOGO}Apuntes en Notion</span>`:''}</section>`}
function vAsig2(){const on=S.subjects.filter(s=>!s.off),off=S.subjects.filter(s=>s.off),now=SEMNOW();
 const G=new Map();for(const s of on){const cs=subCS(s)||{c:0,m:0},k=cs.m?`${cs.c}-${cs.m}`:'x';if(!G.has(k))G.set(k,{c:cs.c,m:cs.m,L:[]});G.get(k).L.push(s)}
 const gs=[...G.values()].sort((a,b)=>(!a.m)-(!b.m)||(b.m===now)-(a.m===now)||a.c-b.c||a.m-b.m);
 const imp=NT_OK()?`<button class="btn" data-ux="${NT.tok?'ntimp':'ntgo'}">${NLOGO}Importar de Notion</button>`:'';
 return`<div class="head"><div><h1>Asignaturas</h1><p>Ordenadas por curso y semestre. Toca una para consultar sus tareas y el próximo examen.</p></div><div class="hbtns">${imp}</div></div>
 ${gs.map(g=>`<section class="sgrp${g.m===now?' now':''}"><div class="sgh"><h2>${g.m?SEMN(g.m):'Sin curso ni semestre'}</h2>${g.c?`<span class="sgc">${CSN[g.c]} curso</span>`:''}${g.m===now&&g.m?'<em class="sgnow">Ahora</em>':''}<span class="lbl">${g.L.length} ${g.L.length===1?'asignatura':'asignaturas'}</span>${g.m?'':'<p class="lbl sghint">Edita cada una para decir de qué curso y semestre es.</p>'}</div><div class="subs">${g.L.map(subCard).join('')}</div></section>`).join('')||`<section class="card hrempty">${mimg('hmm','hrmedi')}<div><h2>Añade tus asignaturas</h2><p class="lbl">Créalas a mano o impórtalas de tu Notion. Cada una da color a sus tareas, sesiones y exámenes.</p></div></section>`}
 ${off.length?`<details class="card offsubs"><summary><b>No las curso</b> <span class="lbl">${off.length}</span></summary><p class="lbl">No aparecen en tus tareas, horario ni sesiones. Puedes volver a usarlas cuando quieras.</p><div class="offl">${off.map(s=>`<div class="offi"><i style="background:${esc(s.color)}"></i><b>${esc(s.name)}</b><button type="button" class="btn ghost" data-ux="subon" data-id="${esc(s.id)}">Volver a usar</button></div>`).join('')}</div></details>`:''}`}
 const C=2*Math.PI*92;
const zenRing=`<div class="zbg" aria-hidden="true"><i class="za a1"></i><i class="za a2"></i><i class="za a3"></i></div><div class="zvig" aria-hidden="true"></div>
 <div class="zcore"><div class="zring" id="zring"><i class="zwave"></i><i class="zwave"></i><div class="zbreath"></div>
 <svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="zgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:#fff"/><stop offset="1" style="stop-color:var(--zc2)"/></linearGradient></defs><circle class="zt" cx="100" cy="100" r="92"/><circle class="zp" id="zpr" cx="100" cy="100" r="92" stroke-dasharray="${C}" stroke-dashoffset="0"/><circle class="zdot" id="zdot" cx="192" cy="100" r="4"/></svg>
 <div class="zin"><div class="zlab" id="zlab">Concentración máxima</div><div class="ztime serif" id="ztime">25:00</div><div class="zsub" id="zsub"></div></div></div>
 <div class="zctl"><button type="button" class="zb" id="zpause">Pausar</button>${true?'':'<button type="button" class="zb ghost" id="zfs">Pantalla completa</button>'}<button type="button" class="zb ghost" id="zout">Salir</button></div></div>
`;
const MB_NODES=[['horario','Horario'],['dias','Días'],['concentracion','Concentración'],['descansos','Descansos'],['duracion','Duración'],['planificacion','Planificación'],['carga','Carga'],['aplazamientos','Aplazamientos'],['asignaturas','Asignaturas'],['constancia','Constancia'],['recuperacion','Recuperación'],['preferencias','Preferencias']];
const MB_LINKS=[['horario','concentracion'],['dias','constancia'],['planificacion','carga'],['aplazamientos','asignaturas'],['descansos','concentracion'],['duracion','planificacion'],['carga','recuperacion'],['preferencias','horario'],['aplazamientos','planificacion'],['constancia','recuperacion']];
let MBfocus='';
let mbGraph;
const MB_COL={horario:'#6d5efc',dias:'#3b82f6',concentracion:'#8b5cf6',descansos:'#14b8a6',duracion:'#0ea5e9',planificacion:'#22c55e',carga:'#f59e0b',aplazamientos:'#ef4444',asignaturas:'#ec4899',constancia:'#f97316',recuperacion:'#10b981',preferencias:'#a855f7'};
const MB_ICO={horario:'🕘',dias:'📅',concentracion:'🎯',descansos:'☕',duracion:'⏱️',planificacion:'🗂️',carga:'🏋️',aplazamientos:'🐢',asignaturas:'📚',constancia:'🔥',recuperacion:'🔋',preferencias:'⭐'};
function mbStr(Mo){const str={};for(const x of Mo.ins){const v={alta:1,media:.66,baja:.36}[x.c]||.3;str[x.node]=Math.max(str[x.node]||0,v)}return str}
mbGraph=function(Mo){const W=580,H=566,cx=W/2,cy=H/2-8,str=mbStr(Mo),N=MB_NODES.length,pos={};
 MB_NODES.forEach(([k],i)=>{const a=-Math.PI/2+i*2*Math.PI/N,rx=206,ry=216;pos[k]=[cx+rx*Math.cos(a),cy+ry*Math.sin(a)]});
 let defs=`<radialGradient id="mbcg" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="color-mix(in srgb,var(--acc) 30%,var(--card,#fff))"/><stop offset="1" stop-color="color-mix(in srgb,var(--acc) 10%,var(--card,#fff))"/></radialGradient>`;
 let s=`<ellipse cx="${cx}" cy="${cy}" rx="100" ry="104" class="mbring"/><ellipse cx="${cx}" cy="${cy}" rx="160" ry="164" class="mbring r2"/><ellipse cx="${cx}" cy="${cy}" rx="250" ry="251" class="mbring r3"/>`;
 for(const[a,c]of MB_LINKS){const v=Math.min(str[a]||0,str[c]||0);if(!v)continue;const[x1,y1]=pos[a],[x2,y2]=pos[c];const mx=(x1+x2)/2,my=(y1+y2)/2,qx=mx+(cx-mx)*.45,qy=my+(cy-my)*.45;
  s+=`<path d="M${x1|0} ${y1|0} Q${qx|0} ${qy|0} ${x2|0} ${y2|0}" class="mbx" style="opacity:${(.35+v*.5).toFixed(2)}"/>`}
 MB_NODES.forEach(([k],i)=>{const v=str[k]||0,[x,y]=pos[k],c=MB_COL[k]||'var(--acc)';const ang=Math.atan2(y-cy,x-cx),bx=cx+Math.cos(ang+.5)*60,by=cy+Math.sin(ang+.5)*46;
  const d=`M${cx} ${cy} Q${bx|0} ${by|0} ${x|0} ${y|0}`;
  if(v){defs+=`<linearGradient id="mbg${i}" gradientUnits="userSpaceOnUse" x1="${cx}" y1="${cy}" x2="${x|0}" y2="${y|0}"><stop offset="0" stop-color="var(--acc)" stop-opacity=".25"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
   s+=`<path d="${d}" class="mbl2${MBfocus===k?' on':''}" stroke="url(#mbg${i})" style="stroke-width:${(1.5+v*4).toFixed(1)};opacity:${(.45+v*.55).toFixed(2)}"/>`;
   if(v>=.5)s+=`<circle r="${(2.4+v*1.4).toFixed(1)}" fill="${c}" class="mbp2" style="color:${c}"><animateMotion dur="${(2.2+((i*7)%10)/6).toFixed(1)}s" repeatCount="indefinite" path="M${x|0} ${y|0} Q${bx|0} ${by|0} ${cx} ${cy}"/></circle>`}
  else s+=`<path d="${d}" class="mbl2 off"/>`});
 MB_NODES.forEach(([k,n])=>{const v=str[k]||0,[x,y]=pos[k],c=MB_COL[k]||'var(--acc)',r=22+v*8,rr=r+6,C=2*Math.PI*rr;
  s+=`<g class="mbnd${v?'':' off'}${MBfocus===k?' on':''}" data-mbn="${k}" tabindex="0" role="button" style="--c:${c}" aria-label="${n}${v?': '+Math.round(v*100)+' % de seguridad':': aún sin datos'}">
  <circle cx="${x|0}" cy="${y|0}" r="${rr|0}" class="trk"/>${v?`<circle cx="${x|0}" cy="${y|0}" r="${rr|0}" class="arc" stroke-dasharray="${(C*v).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${x|0} ${y|0})"/>`:''}
  <circle cx="${x|0}" cy="${y|0}" r="${r|0}" class="bg"/><text x="${x|0}" y="${(y+1)|0}" class="ico">${MB_ICO[k]||'•'}</text>
  <text x="${x|0}" y="${(y+rr+16)|0}" class="lab">${n}</text>${v?`<text x="${x|0}" y="${(y+rr+30)|0}" class="val">${Math.round(v*100)} %</text>`:''}</g>`});
 s+=`<circle cx="${cx}" cy="${cy}" r="54" class="mbhalo"/><circle cx="${cx}" cy="${cy}" r="54" class="mbhalo h2"/><circle cx="${cx}" cy="${cy}" r="54" class="mbcore"/><image href="${AVI.logo||''}" x="${cx-46}" y="${cy-42}" width="92" height="92"/>`;
 return`<svg viewBox="0 0 ${W} ${H}" class="mbg${MBfocus?' foc':''}" role="img" aria-label="Red de conexiones del cerebro de Medi"><defs>${defs}</defs>${s}</svg>`};
function mbSide(Mo){const str=mbStr(Mo),nm=k=>(MB_NODES.find(n=>n[0]===k)||[k,k])[1];
 if(MBfocus){const k=MBfocus,c=MB_COL[k]||'var(--acc)',v=str[k]||0,L=Mo.ins.filter(x=>x.node===k);
  return`<aside class="mbside" style="--c:${c}"><div class="mbsh"><span class="mbsi">${MB_ICO[k]||'•'}</span><div><b>${esc(nm(k))}</b><span>${v?`Seguridad ${Math.round(v*100)} % · ${L.length} ${L.length===1?'cosa aprendida':'cosas aprendidas'}`:'Aún sin datos suficientes'}</span></div></div>
  <div class="mbsbar"><i style="width:${Math.round(v*100)}%"></i></div>
  ${L.length?`<ul>${L.slice(0,5).map(x=>`<li><b>${x.t}</b>${x.d||''}<em>${x.lvl==='largo'?'Largo plazo':'Corto plazo'} · fiabilidad ${x.c}</em></li>`).join('')}</ul>`:'<p class="lbl">Sigue usando el temporizador y las tareas: en cuanto tenga datos de esta parte de ti, te lo cuento aquí.</p>'}
  <p class="mbsfoot"><button class="link" data-mb="nf">Ver todo el cerebro</button></p></aside>`}
 const top=Mo.ins.slice().sort((a,b)=>({alta:3,media:2,baja:1}[b.c]||0)-({alta:3,media:2,baja:1}[a.c]||0)).slice(0,4),act=MB_NODES.filter(([k])=>str[k]);
 return`<aside class="mbside"><div class="mbsh"><span class="mbsi">🧠</span><div><b>${act.length} de ${MB_NODES.length} áreas activas</b><span>Cada conexión se refuerza con lo que haces</span></div></div>
 ${top.length?`<ul>${top.map(x=>`<li style="--c:${MB_COL[x.node]||'var(--acc)'}"><b>${x.t}</b><em>${esc(nm(x.node))} · fiabilidad ${x.c}</em></li>`).join('')}</ul>`:'<p class="lbl">Aún estoy observando cómo estudias.</p>'}
 <p class="mbsfoot">Toca un área para ver lo que sé de esa parte de ti.</p></aside>`}
function hoyRe(){const m=main,G=GD,t=TODAY();
 const hero=m.querySelector('.hero');if(hero&&!hero.querySelector('.hside')){const say=hero.querySelector('.hsay'),md=hero.querySelector('.hmedi');if(say&&md){const w=document.createElement('div');w.className='hside';md.before(w);say.classList.add('hbub');w.append(say,md)}}
 const K=[...m.querySelectorAll('.kpis .kpi')];
 K.forEach(k=>{if(k.dataset.re)return;k.dataset.re='1';
  if(k.querySelector('.ki.fire')){k.classList.add('k-fire');const mon=addDays(t,-wdi(t));let d='';for(let i=0;i<7;i++){const x=addDays(mon,i),v=(G.DM&&G.DM[x])||0;d+=`<i class="${v>=G.min?'on':''} ${x===t?'td':''}"></i>`}k.insertAdjacentHTML('beforeend',`<span class="kdots" aria-hidden="true">${d}</span>`)}
  else if(k.querySelector('.ki.lvl')){k.classList.add('k-lvl');const p=G.need?G.lxp/G.need*100:0;k.insertAdjacentHTML('beforeend',`<span class="kbar"><i style="width:${p.toFixed(1)}%"></i></span><small class="ksm">${Math.max(0,G.need-G.lxp)} XP para el nivel ${G.lvl+1}</small>`)}
  else if(k.querySelector('.ki.lg')){k.classList.add('k-lg');const L=S.game.league,wx=weekXP(mondayOf(t),G),up=LG[L][2],nx=LG[L+1];const em=k.querySelector('.kt em');
   const st=!nx?'Liga máxima':up&&wx>=up?`Ascenso asegurado a ${nx[0]}`:up?`Te faltan ${up-wx} XP para ${nx[0]}`:'';if(em)em.insertAdjacentHTML('afterend',`<b class="kxp">${wx.toLocaleString('es-ES')} XP</b><small class="ksm">${st}</small>`);const ki=k.querySelector('.ki.lg');k.appendChild(ki)}
  else if(k.querySelector('.kring'))k.classList.add('k-ring')});
}




// Presentation state lives only inside these samples.
const qs=s=>document.querySelector(s),main=qs('#main'),zen=qs('#zen'),modal=qs('#detail'),here=document.documentElement;
const cerebral=here.dataset.page==='cerebro',AVI={logo:'media/brand.webp'},MEDI={vamos:'media/medi.webp',estudiando:'media/m04.webp',trofeo:'media/m07.webp',cafe:'media/m03.webp'};
const subjects=['Pediatría','Oftalmología','Cardiología','Neurología','Digestivo','Medicina legal'];
const today=TODAY(),mon=mondayOf(today),fHasP=()=>false,tagChip=()=>'',upcoming=()=>[],NT_OK=()=>false,subCS=()=>({c:5,m:SEMNOW()});
Object.assign(S,{name:'Lucía',subjects:subjects.map((name,i)=>({name,id:'m'+i,color:['#5167e2','#058870','#db4a75','#9d52d9','#cb6206','#1573ad'][i]})),events:subjects.map((title,i)=>({title,sub:'m'+i,time:'09:00',date:addDays(today,7+5*i),type:'examen'})),game:{league:1},tasks:['Repasar cardiopatías congénitas','Preparar el seminario de retina','Corregir el simulacro de ECG'].map((title,i)=>({title,prio:+(i===0),sub:'m'+i,id:'t'+i,est:[25,35,20][i],due:today})),sessions:[]});
S.settings.daily=180;
for(let i=170;i>=0;i--)if(i%6!==5||i<5)for(let k=0;k<2;k++)S.sessions.push({date:addDays(today,-i),min:i?15+5*((i*61+k*23)%18):[60,30][k],sub:'m'+((i+k)%6)});
const minDay=()=>S.sessions.reduce((d,s)=>{d[s.date]=(d[s.date]||0)+s.min;return d},{}),weekXP=m=>S.sessions.filter(s=>s.date>=m).reduce((a,s)=>a+s.min,0);
const GD={lvl:7,streak:5,lxp:92,need:400,min:25,DM:minDay(),todayDone:true},tips=[['vamos','¡Vamos, Lucía!','Hoy tienes tiempo para un bloque de Pediatría.'],['cafe','¿Una pausa?','Estira las piernas antes del próximo bloque.'],['estudiando','Una cosa cada vez.','Empieza por la primera tarea de la lista.']],mood=()=>tips[tip%tips.length];
let tip=0,mode=0,week=0,activeTask='';
const hwMon=()=>addDays(mon,week*7),repTxt=()=>'Todas las semanas',slotsOn=day=>{
 const i=wdi(day);if(i>4)return [];
 return [[i,8+i%2,2,i%2?'Aula 3':'Seminario'],[(i+2)%6,11,2,'Prácticas'],[(i+1)%6,14+i%2,1.5,'Aula 1']].map(([n,t,d,l],j)=>({t:subjects[n],sub:'m'+n,s:m2t(t*60),e:m2t((t+d)*60),l,id:i+'-'+j,k:'clase'}))
};
let clockId;T.sub='m0';
const model={ins:[
 ['horario','Tu mejor franja','Entre las 17 y las 19 h sueles terminar más tareas.'],
 ['concentracion','Bloques cortos','Los bloques de 25 minutos son los que más completas.'],
 ['descansos','Un respiro entre temas','Después de dos bloques sueles hacer una pausa.'],
 ['dias','Tus días más constantes','El martes y el jueves concentran más sesiones.'],
 ['duracion','Tiempo por tarea','Tus repasos de Pediatría suelen durar 30 minutos.'],
 ['asignaturas','Pediatría','Es la asignatura a la que más tiempo has dedicado esta semana.'],
 ['planificacion','Trabajo previsto','Has completado cuatro de tus últimas cinco tareas.'],
 ['carga','Un plan más corto','Te organizas mejor con tres tareas al día.'],
 ['constancia','Cinco días seguidos','Cada uno de estos días has estudiado al menos 25 minutos.'],
 ['aplazamientos','Tareas pendientes','Sueles aplazar los repasos que duran más de una hora.'],
 ['recuperacion','Después del descanso','Te cuesta menos retomar con una tarea corta.'],
 ['preferencias','Tus sesiones','Eliges el modo de concentración al empezar a estudiar.']
].map(([node,t,d],i)=>({node,t,d,c:['alta','media','alta','baja','media'][i%5],lvl:i%3===0?'largo':'corto'}))};
function brain(){
 main.innerHTML='<section class="card w2 mbbrain"><h2>El cerebro de Medi <span class="lbl">12 áreas que aprenden de ti</span></h2><div class="mbbw"><div class="mbgw">'+mbGraph(model)+'</div>'+mbSide(model)+'</div></section>';
 qs('.mbg').setAttribute('role','group');
 main.querySelectorAll('.mbnd').forEach((el,i)=>{const ray=main.querySelectorAll('.mbl2')[i];ray.dataset.channel=el.dataset.mbn;el.setAttribute('aria-pressed','false')});
 function choose(k){MBfocus=MBfocus===k?'':k;
 qs('.mbg').classList.toggle('foc',!!MBfocus);
 for(const n of main.querySelectorAll('.mbnd,.mbl2')){const on=(n.dataset.mbn||n.dataset.channel)===MBfocus;n.classList.toggle('on',on);if(n.dataset.mbn)n.setAttribute('aria-pressed',String(on))}
 qs('.mbside').outerHTML=mbSide(model);qs('.mbbrain h2 span').textContent=MBfocus?'mostrando un área':'12 áreas que aprenden de ti';
 }
 main.onclick=e=>{let b=e.target.closest('[data-mbn],[data-mb]');if(b)choose(b.dataset.mbn||'')};
 main.onkeydown=e=>{if(e.target.closest('[data-mbn]')&&['Enter',' '].includes(e.key)){e.preventDefault();choose(e.target.closest('[data-mbn]').dataset.mbn)}};
}
function elapsed(){let left=tLeft();return 1-left/tDur()}
function paintClock(){
 let left=tLeft(),f=elapsed();
 for(const n of main.querySelectorAll('#tTime'))n.textContent=mmss(left);
 if(qs('#tRing'))qs('#tRing').setAttribute('stroke-dashoffset',2*Math.PI*42*f);
 if(qs('#tHead')){const a=(1-f)*2*Math.PI;qs('#tHead').setAttribute('cx',50+42*Math.cos(a));qs('#tHead').setAttribute('cy',50+42*Math.sin(a))}
 if(!zen.hidden){
  qs('#ztime').textContent=mmss(left);qs('#zpr').setAttribute('stroke-dashoffset',2*Math.PI*92*f);
  qs('#zdot').setAttribute('transform','rotate('+(360*(1-f))+' 100 100)');
  qs('#zpause').textContent=T.run?'Pausar':'Continuar';zen.classList.toggle('paused',!T.run)
 }
 if(left<=0&&T.run)finish()
}
function finish(){
 if(T.mode==='focus'&&elapsed()>0)S.sessions.push({date:today,min:Math.max(1,Math.round(tDur()*elapsed()/60)),sub:T.sub});
 resetTimer(T.mode==='focus'?'brk':'focus'); activeTask='';render()
}
function resetTimer(mode){clearInterval(clockId);T.run=false;T.mode=mode;T.left=tDur();zen.hidden=true}
function toggle(){clearInterval(clockId);if(T.run){T.left=tLeft();T.run=false}else{T.end=Date.now()+T.left*1000;T.run=true;clockId=setInterval(paintClock,250)}}
function immersive(){zen.innerHTML=zenRing;zen.hidden=false;zen.style.setProperty('--zc',subOf(T.sub).color);qs('#zsub').textContent=activeTask||subOf(T.sub).name;paintClock();
 qs('#zpause').onclick=()=>{toggle();paintClock()};qs('#zout').onclick=()=>{zen.hidden=true;render()};qs('#zpause').focus({preventScroll:true})
}
function detail(title,body){modal.innerHTML='<div class="card"><h2>'+esc(title)+'</h2>'+body+'<button class="btn pri" data-close>Cerrar</button></div>';modal.showModal();modal.querySelector('[data-close]').onclick=()=>modal.close()}
function render(){
 if(mode===0){main.innerHTML=vHoy();hoyRe()}
 if(mode===1){main.innerHTML='<div class="head"><div><h1>Horario</h1><p>Tus clases y prácticas de cada semana.</p></div><div class="hwnav"><button class="ib" data-w="-1" aria-label="Semana anterior">‹</button><button class="btn ghost" data-w="0">Hoy</button><button class="ib" data-w="1" aria-label="Semana siguiente">›</button></div></div><div class="card aj"><div class="weekbox">'+weekGrid(false,hwMon())+'</div></div>'}
 if(mode===2){main.innerHTML=vFoco();if(activeTask&&T.mode==='focus')qs('#tTime+.lbl').textContent=activeTask;paintClock()}
 if(mode===3){main.innerHTML=vAsig2();for(const n of main.querySelectorAll('.sub')){n.role='button';n.tabIndex=0;n.querySelector('.subtools')?.remove();n.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();n.click()}}}}
 if(mode===4){main.innerHTML='<div class="head"><div><h1>Estadísticas</h1></div></div>'+heatmap()+vHoy().split('<div class="hoy">')[0].split('</section>')[1];main.querySelectorAll('[data-tip]').forEach(x=>{x.title=x.dataset.tip.replaceAll('<br>',' · ').replace(/<[^>]*>/g,'')})}
}
function select(n){
 if(!zen.hidden)zen.hidden=true;
 if(mode===2&&n!==2&&T.run)toggle();
 mode=n;render();window.frameElement?.dispatchEvent(new CustomEvent('sample',{detail:n}));
}
function events(){
 main.onsubmit=e=>{e.preventDefault();let field=e.target.elements.t;if(field.value.trim()&&S.tasks.length<18){S.tasks.unshift({id:uid(),title:field.value.trim().slice(0,90),due:today});render()}};
 main.onchange=e=>{let n=e.target;if(n.matches('[data-zen]'))S.settings.zen=n.checked;if(n.matches('[data-tsub]')){T.sub=n.value;activeTask='';render()}};
 main.onclick=e=>{const el=e.target.closest('button,[data-act],[data-go]');if(!el)return;let a=el.dataset;
 if(a.go==='enfoque')return select(2);
 if(a.go==='logros'){if(mode!==4)select(4);else detail('Progreso','<p>'+esc(el.textContent)+' · Ejemplo de perfil de estudio.</p>');return}
 if(a.w!=null){week=+a.w?week+Number(a.w):0;return render()}
 if(a.ux==='slot'){const s=slotsOn(a.date).find(x=>x.id===a.k);detail(s.t,'<p>'+fmtD(a.date)+' · '+s.s+'–'+s.e+'</p><p>'+s.l+'</p>');return}
 const task=S.tasks.find(x=>x.id===a.id);
 if(a.fp&&task){resetTimer('focus');T.sub=task.sub||'';activeTask=task.title;select(2);toggle();render();if(S.settings.zen)immersive();return}
 switch(a.act){
 case 'medi':tip++;break;
 case 'tt':task.done=!task.done;break;
 case 'nt':select(0);qs('.qadd input').focus();return;
 case 'et':detail(task.title,'<p>'+esc(subOf(task.sub).name)+(task.est?' · '+fmtM(task.est):'')+'</p>');return;
 case 'es':{const s=subOf(a.id),list=S.tasks.filter(t=>t.sub===s.id&&!t.done);detail(s.name,'<p>Próximo examen · '+fmtD(S.events.find(t=>t.sub===s.id).date)+'</p><h3>Tareas pendientes</h3><p>'+(list.map(t=>esc(t.title)).join('<br>')||'Nada pendiente.')+'</p>');return}
 case 'tdur':S.settings.focus=+a.a;S.settings.brk=+a.b;resetTimer(T.mode);break;
 case 'tm':resetTimer(a.m);break;
 case 'trs':resetTimer(T.mode);break;
 case 'tgo':toggle();if(T.run&&S.settings.zen&&T.mode==='focus'){immersive();return}break;
 case 'zen':immersive();return;
 case 'tfin':finish();return;
 default:return
 } render()
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!zen.hidden){zen.hidden=true;render()}});
}
if(cerebral)brain();else{events();render()}
window.present=select;
window.setMotionMode=enabled=>{
 here.classList.toggle('static',!enabled);
 const svg=qs('.mbg');if(svg)enabled?svg.unpauseAnimations():svg.pauseAnimations();
};
function fitParent(){if(window.frameElement)window.frameElement.style.height=(main.offsetHeight+2)+'px'}
new ResizeObserver(fitParent).observe(main);fitParent();
