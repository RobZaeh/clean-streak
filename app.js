const KEY="clean-streak-v1", DAY=864e5;
const BASE_MS=[1,3,7,14,30,60,90,180];
function addYears(t,n){const d=new Date(t);d.setFullYear(d.getFullYear()+n);return d.getTime()}
function calSpan(start,now){const a=new Date(start),b=new Date(now);let y=b.getFullYear()-a.getFullYear(),m=b.getMonth()-a.getMonth(),d=b.getDate()-a.getDate();
  if(b.getHours()*60+b.getMinutes()<a.getHours()*60+a.getMinutes())d--;
  if(d<0){m--;d+=new Date(b.getFullYear(),b.getMonth(),0).getDate()}
  if(m<0){y--;m+=12}return{y,m,d}}
function fmtLong(start,end){const {y,m,d}=calSpan(start,end),p=[];if(y)p.push(y+" "+(y===1?"Jahr":"Jahre"));if(m)p.push(m+" "+(m===1?"Monat":"Monate"));if(d||!p.length)p.push(d+" "+(d===1?"Tag":"Tage"));return p.join(", ")}
function msList(start,now){
  const L=BASE_MS.map(d=>({at:start+d*DAY,b:d,s:d===1?"Tag":"Tage",name:d+" "+(d===1?"Tag":"Tage")}));
  const yrs=Math.max(2,calSpan(start,now).y+1);
  for(let y=1;y<=yrs;y++)L.push({at:addYears(start,y),b:y,s:y===1?"Jahr":"Jahre",name:y+" "+(y===1?"Jahr":"Jahre"),yr:true});
  return L}
const CATALOG={
  "Alkohol":["Alkohol","Bier","Wein","Schnaps","Komasaufen"],
  "Nikotin & Tabak":["Zigaretten","Dampfen","Snus","Nikotinbeutel","Tabak"],
  "Cannabis":["Cannabis","THC-Vapes"],
  "Andere Substanzen":["Schlafmittel","Schmerzmittel","Nasenspray","Andere Substanz"],
  "Essen & Koffein":["Zucker","Süßigkeiten","Softdrinks","Energy-Drinks","Koffein","Fast Food","Junkfood","Snacken am Abend"],
  "Sexualverhalten":["Masturbation","Pornografie"],
  "Körperbezogen":["Nägelkauen","Skin-Picking","Haareziehen","Lippenbeißen","Wangenbeißen","Fingerknacken"],
  "Impulsives Verhalten":["Glücksspiel","Sportwetten","Online-Shopping","Kaufsucht"],
  "Soziales":["Fluchen","Lügen","Tratschen","Wut","Aufschieben"],
  "Technologie":["Doomscrolling","Soziale Medien","Instagram","TikTok","Kurzvideos","YouTube","Videospiele","Dating-Apps","Chatbots (KI)","Handy im Bett"]
};
const STEPS=["what","start","days","times","cost","why"];
let state=load(), ui={confirm:null, wiz:null};

function uid(){return Math.random().toString(36).slice(2,10)}
function cur(){return state.habits.find(h=>h.id===state.active)||state.habits[0]}
function today(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtDur(ms){ms=Math.max(0,ms);const d=Math.floor(ms/DAY),h=Math.floor(ms%DAY/36e5);return d>0?`${d} T ${h} h`:`${h} h ${Math.floor(ms%36e5/6e4)} min`}
function fmtDate(t){return new Date(t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}
function fmtNum(n,d=0){return n.toLocaleString("de-DE",{maximumFractionDigits:d,minimumFractionDigits:d})}
function fmtMin(m){m=Math.round(m);if(m<60)return m+" min";const h=Math.floor(m/60);if(h<48)return h+" h "+(m%60?m%60+" min":"");return fmtNum(h/24,1)+" Tage"}
function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,2400)}
function localInput(t){const d=new Date(t-new Date(t).getTimezoneOffset()*6e4);return d.toISOString().slice(0,16)}
const GRACE_DAYS=3;
function dayStart(t){const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()}
function deadline(h){const d=new Date(dayStart(Math.max(h.lastConfirm||0,h.start)));d.setDate(d.getDate()+GRACE_DAYS+1);return d.getTime()}
async function expireStreaks(){
  const now=Date.now();let hit=[];
  state.habits.forEach(h=>{
    if(h.requireCheckin===false||h.start>now)return;
    const dl=deadline(h);if(now<dl)return;
    const end=Math.max(h.lastConfirm||h.start,h.start), ms=end-h.start;
    h.resets.push({at:h.start,ms,note:"Verfallen: "+GRACE_DAYS+" Tage ohne Check-in",auto:true});
    h.best=Math.max(h.best||0,ms);h.start=now;h.lastConfirm=now;hit.push(h.name)});
  if(hit.length){if(!await save())return false;setTimeout(()=>toast("Serie verfallen ("+hit.join(", ")+"): "+GRACE_DAYS+" Tage ohne Check-in. Dein Rekord bleibt."),300)}
  return hit.length>0}
function rate(h){return (h.daysPerWeek??0)/7*(h.timesPerDay??0)} // Vorkommen pro Tag

/* ---------- Assistent ---------- */
function startWizard(){
  ui.wiz={step:0,q:"",what:"",custom:false,start:Date.now(),future:false,daysPerWeek:0,timesPerDay:0,minutes:"",cost:"",why:"",label:""};
  ui.confirm=null; render();
}
function wizValid(w){
  const s=STEPS[w.step];
  if(s==="what")return !!w.what.trim();
  if(s==="start")return !isNaN(w.start);
  return true;
}
function renderWizard(){
  const w=ui.wiz, s=STEPS[w.step], used=state.habits.map(h=>h.what);
  let q="",body="";
  if(s==="what"){
    q="Womit hörst du auf?";
    const f=w.q.trim().toLowerCase();
    let list="";
    for(const [cat,items] of Object.entries(CATALOG)){
      const m=items.filter(i=>!f||i.toLowerCase().includes(f)||cat.toLowerCase().includes(f));
      if(!m.length)continue;
      list+=`<div class="cat-h">${esc(cat)}</div>`+m.map(i=>{
        const u=used.includes(i);
        return `<button class="opt ${u?"used":""}" data-pick="${esc(i)}" aria-pressed="${w.what===i&&!w.custom}" ${u?"disabled":""}>${esc(i)}</button>`}).join("");
    }
    body=`<input class="search" id="wSearch" placeholder="Suchen" value="${esc(w.q)}" autocomplete="off" aria-label="Suchen">
      <div class="cats">${list||`<p class="hint" style="padding:12px 20px">Nichts gefunden. Leg es unten selbst an.</p>`}
        <div class="cat-h">Eigene</div>
        <div style="padding:12px 20px" class="field"><label class="lbl" for="wCustom">Eigene Gewohnheit hinzufügen</label>
          <input id="wCustom" placeholder="z. B. Nachts Kühlschrank" maxlength="40" value="${w.custom?esc(w.what):""}"></div>
      </div>`;
  }
  if(s==="start"){
    q=w.future?"Ab wann möchtest du tracken?":"Wann war das Startdatum deiner Abstinenz?";
    body=`<div class="field"><label class="lbl" for="wStart">${w.future?"Startzeitpunkt (Zukunft)":"Clean seit"}</label>
      <input id="wStart" type="datetime-local" value="${localInput(w.start)}"></div>
      <button class="linkish" data-act="togglefuture">${w.future?"Doch ab jetzt oder einem vergangenen Datum":"Tracke ab einem zukünftigen Datum"}</button>`;
  }
  if(s==="days"){
    q=`An wie vielen Tagen pro Woche hattest du mit „${esc(w.what)}" zu tun?`;
    body=`<p class="hint">Im Durchschnitt, bevor du mit dem Tracking begonnen hast.</p>
      <div class="stepper"><output>${w.daysPerWeek} ${w.daysPerWeek===1?"Tag":"Tage"}</output>
        <button data-act="dpw-" aria-label="weniger" ${w.daysPerWeek<=0?"disabled":""}>−</button><button data-act="dpw+" aria-label="mehr" ${w.daysPerWeek>=7?"disabled":""}>+</button></div>
      <div class="week">${["Mo","Di","Mi","Do","Fr","Sa","So"].map((d,i)=>`<button data-dpw="${i+1}" class="${i<w.daysPerWeek?"on":""}" aria-label="${i+1} Tage">${d}</button>`).join("")}</div>`;
  }
  if(s==="times"){
    q="Wie oft an diesen Tagen?";
    body=`<p class="hint">Im Durchschnitt pro Tag, an dem es vorkam.</p>
      <div class="stepper"><output>${w.timesPerDay} ${w.timesPerDay===1?"Mal":"Male"}</output>
        <button data-act="tpd-" aria-label="weniger" ${w.timesPerDay<=0?"disabled":""}>−</button><button data-act="tpd+" aria-label="mehr">+</button></div>
      ${w.daysPerWeek&&w.timesPerDay?`<div class="preview">Das sind etwa <b>${fmtNum(w.daysPerWeek*w.timesPerDay)}</b> Mal pro Woche, hochgerechnet <b>${fmtNum(w.daysPerWeek*w.timesPerDay*52)}</b> Mal im Jahr.</div>`:""}`;
  }
  if(s==="cost"){
    q="Was hat dich ein Mal gekostet?";
    body=`<p class="hint">Optional. Daraus rechnet die App aus, wie viel Zeit und Geld du zurückgewinnst.</p>
      <div class="row">
        <div class="field"><label class="lbl" for="wMin">Zeit pro Mal (Minuten)</label><input id="wMin" type="number" inputmode="decimal" min="0" step="1" value="${esc(w.minutes)}" placeholder="0"></div>
        <div class="field"><label class="lbl" for="wCost">Kosten pro Mal (€)</label><input id="wCost" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(w.cost)}" placeholder="0"></div>
      </div>`;
  }
  if(s==="why"){
    q="Erinnere dich daran, warum du das tust";
    body=`<p class="hint">Du siehst es jeden Tag beim Öffnen. Beschreib ein Gefühl, positiv oder negativ, je nachdem was stärker ist.</p>
      <div class="field"><label class="lbl" for="wWhy">Dein Warum</label><textarea id="wWhy" maxlength="200">${esc(w.why)}</textarea></div>
      <div class="field"><label class="lbl" for="wLabel">Anzeigename (optional, für Diskretion)</label><input id="wLabel" maxlength="40" value="${esc(w.label)}" placeholder="${esc(w.what)}"></div>
      <p class="hint">Der Anzeigename erscheint überall statt „${esc(w.what)}", z. B. „Projekt X".</p>`;
  }
  const last=w.step===STEPS.length-1, skippable=["days","times","cost"].includes(s);
  return `<section class="wiz" aria-live="polite">
    <div class="wiz-head"><div class="wiz-steps">${STEPS.map((_,i)=>`<i class="${i<=w.step?"on":""}"></i>`).join("")}</div>
      <p class="wiz-q">${q}</p></div>
    <div class="wiz-body">${body}</div>
    <div class="wiz-foot">
      <button data-act="wback">${w.step===0?(state.habits.length?"Abbrechen":"Zurück"):"Zurück"}</button>
      <button class="btn-primary" data-act="wnext" ${wizValid(w)?"":"disabled"}>${last?"Fertig":skippable&&!(s==="cost"?(w.minutes||w.cost):(s==="days"?w.daysPerWeek:w.timesPerDay))?"Überspringen":"Weiter"}</button>
    </div></section>`;
}
function readWizInputs(){
  const w=ui.wiz;if(!w)return;
  const g=id=>document.getElementById(id);
  if(g("wCustom")&&g("wCustom").value.trim()){w.what=g("wCustom").value.trim();w.custom=true}
  if(g("wStart")){const t=new Date(g("wStart").value).getTime();if(!isNaN(t))w.start=t}
  if(g("wMin"))w.minutes=g("wMin").value;
  if(g("wCost"))w.cost=g("wCost").value;
  if(g("wWhy"))w.why=g("wWhy").value;
  if(g("wLabel"))w.label=g("wLabel").value;
}
async function finishWizard(){
  const w=ui.wiz,id=uid();
  state.habits.push({id,what:w.what,name:(w.label.trim()||w.what),why:w.why.trim(),start:w.start,
    daysPerWeek:w.daysPerWeek,timesPerDay:w.timesPerDay,minutes:+w.minutes||0,cost:+w.cost||0,checkins:[],resets:[],best:0,lastConfirm:Date.now(),requireCheckin:true});
  state.active=id;if(!await save())return;ui.wiz=null;render();toast("Angelegt. Ein Tag nach dem anderen.");
}

/* ---------- Fortschritt ---------- */
function renderTabs(){
  const nav=document.getElementById("tabs");
  nav.innerHTML=state.habits.map(h=>`<button class="tab" role="tab" aria-selected="${h.id===cur()?.id}" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join("");
  nav.hidden=state.habits.length<2||!!ui.wiz;
  document.getElementById("addBtn").hidden=!!ui.wiz||!state.habits.length;
  document.getElementById("exportBtn").disabled=readFailed;
  document.getElementById("reminderCard").hidden=!!ui.wiz;
}
let renderedDay;
function render(){
  renderedDay=today();
  renderTabs();
  const main=document.getElementById("main");
  if(readFailed){
    main.replaceChildren();
    document.getElementById("reminderCard").hidden=true;
    return;
  }
  if(!state.habits.length&&!ui.wiz){ui.wiz={step:0,q:"",what:"",custom:false,start:Date.now(),future:false,daysPerWeek:0,timesPerDay:0,minutes:"",cost:"",why:"",label:""};renderTabs()}
  if(ui.wiz){main.innerHTML=renderWizard();return}
  const h=cur(), now=Date.now(), ms=now-h.start, future=ms<0;
  const days=Math.max(0,Math.floor(ms/DAY)), best=Math.max(h.best||0,ms);
  const L=msList(h.start,now), nextM=L.find(x=>x.at>now), prevAt=([...L].reverse().find(x=>x.at<=now)||{}).at??h.start;
  const pct=future?0:nextM?Math.min(100,(now-prevAt)/(nextM.at-prevAt)*100):100;
  const yrs=future?0:calSpan(h.start,now).y;
  const checked=h.checkins.includes(today()), c=ui.confirm;
  const avoided=Math.max(0,ms/DAY*rate(h));
  const cards=[];
  if(rate(h)>0)cards.push(`<div class="stat big"><span class="lbl">Vermieden</span><b>${avoided<10?fmtNum(Math.floor(avoided*10)/10,1):fmtNum(Math.floor(avoided))} ×</b><small>≈ ${fmtNum(rate(h)*7,1)} pro Woche</small></div>`);
  if(rate(h)>0&&h.minutes>0)cards.push(`<div class="stat big"><span class="lbl">Zeit zurück</span><b>${fmtMin(avoided*h.minutes)}</b><small>${fmtNum(h.minutes)} min pro Mal</small></div>`);
  if(rate(h)>0&&h.cost>0)cards.push(`<div class="stat big"><span class="lbl">Gespart</span><b>${fmtNum(avoided*h.cost,2)} €</b><small>${fmtNum(h.cost,2)} € pro Mal</small></div>`);
  cards.push(`<div class="stat"><span class="lbl">Rekord</span><b>${best>=365*DAY?fmtNum(Math.floor(best/(365.25*DAY)*10)/10,1)+" J":Math.floor(best/DAY)+" T"}</b><small>längste Serie</small></div>`);
  cards.push(`<div class="stat"><span class="lbl">Check-ins</span><b>${h.checkins.length}</b><small>bestätigte Tage</small></div>`);
  cards.push(`<div class="stat"><span class="lbl">Neustarts</span><b>${h.resets.length}</b><small>gesamt</small></div>`);
  const yearProj=rate(h)>0?`<p class="hint">Hochgerechnet auf ein Jahr: ${fmtNum(rate(h)*365)} Mal${h.minutes?`, ${fmtMin(rate(h)*365*h.minutes)}`:""}${h.cost?`, ${fmtNum(rate(h)*365*h.cost,0)} €`:""}.</p>`:"";

  if(cards.length%2)cards[cards.length-1]=cards[cards.length-1].replace('class="stat','class="stat wide');
  main.innerHTML=`<div class="col">
  <section class="hero">
    <div class="hero-top">
      <div><p class="hero-name">${esc(h.name)}</p>${h.why?`<p class="why">${esc(h.why)}</p>`:""}</div>
      <button class="btn-ghost" data-act="edit">Bearbeiten</button>
    </div>
    ${future?`<div><div class="lbl">Start in</div><div class="days" style="font-size:clamp(2.6rem,12vw,4rem)" id="days">${fmtDur(-ms)}</div><div class="clock" id="clock"></div></div>`:`
    <div><div class="counter"><span class="days" id="days" data-day="${days}">${yrs>=1?yrs:days}</span><span class="days-unit">${yrs>=1?(yrs===1?"Jahr":"Jahre"):(days===1?"Tag":"Tage")}</span></div>${yrs>=1?`<div class="sub-long">${fmtLong(h.start,now)} · ${fmtNum(days)} Tage</div>`:""}<div class="clock" id="clock"></div></div>
    <div class="progress"><div class="lbl">${nextM?`Nächster Meilenstein: ${nextM.name} · noch ${fmtDur(nextM.at-now)}`:"Alle Meilensteine erreicht"}</div><div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div></div>
    <div class="actions">
      ${checked?`<button class="done" disabled>✓ Heute geschafft</button>`:`<button class="btn-primary" data-act="checkin">Heute habe ich es geschafft</button>`}
      <button class="btn-danger" data-act="relapse">Rückfall eintragen</button>
    </div>
    ${h.requireCheckin!==false&&!checked?(()=>{const left=deadline(h)-now;return `<p class="grace ${left<DAY?"warn":""}">${left<DAY?"⚠ ":""}Serie verfällt ohne Check-in in ${fmtDur(left)}</p>`})():""}`}
    ${c==="relapse"?`<form class="panel" id="relapseForm">
      <div class="field"><label class="lbl" for="rNote">Auslöser (optional), hilft dir, Muster zu erkennen</label><input id="rNote" maxlength="140" placeholder="z. B. Langeweile, Stress, spät abends"></div>
      <p class="hint">Deine Serie von ${fmtDur(ms)} wird gespeichert, der Zähler startet neu. Ein Rückfall löscht nicht, was du geschafft hast.</p>
      <div class="row"><button type="submit" class="btn-danger">Neu starten</button><button type="button" data-act="cancel">Abbrechen</button></div></form>`:""}
    ${c==="edit"?`<form class="panel" id="editForm">
      <div class="field"><label class="lbl" for="eName">Anzeigename</label><input id="eName" value="${esc(h.name)}" maxlength="40" required></div>
      <div class="field"><label class="lbl" for="eWhy">Warum?</label><textarea id="eWhy" maxlength="200">${esc(h.why)}</textarea></div>
      <div class="field"><label class="lbl" for="eStart">Startzeitpunkt</label><input id="eStart" type="datetime-local" value="${localInput(h.start)}" required></div>
      <div class="row">
        <div class="field"><label class="lbl" for="eDpw">Tage / Woche</label><input id="eDpw" type="number" min="0" max="7" value="${h.daysPerWeek||0}"></div>
        <div class="field"><label class="lbl" for="eTpd">Male / Tag</label><input id="eTpd" type="number" min="0" value="${h.timesPerDay||0}"></div>
      </div>
      <div class="row">
        <div class="field"><label class="lbl" for="eMin">Minuten / Mal</label><input id="eMin" type="number" min="0" value="${h.minutes||0}"></div>
        <div class="field"><label class="lbl" for="eCost">€ / Mal</label><input id="eCost" type="number" min="0" step="0.01" value="${h.cost||0}"></div>
      </div>
      <label class="check"><input type="checkbox" id="eReq" ${h.requireCheckin!==false?"checked":""}> Serie verfällt nach ${GRACE_DAYS} Tagen ohne Check-in</label>
      <div class="row"><button type="submit" class="btn-primary">Speichern</button><button type="button" data-act="cancel">Abbrechen</button></div>
      <div class="row"><button type="button" class="btn-danger" data-act="askdelete">Gewohnheit löschen</button></div></form>`:""}
    ${c==="delete"?`<div class="panel"><p class="hint">„${esc(h.name)}" mit gesamtem Verlauf endgültig löschen?</p>
      <div class="row"><button class="btn-danger" data-act="delete">Endgültig löschen</button><button data-act="cancel">Abbrechen</button></div></div>`:""}
  </section>
  <section class="col" style="gap:8px"><div class="stats">${cards.join("")}</div>${yearProj}</section>
  <section class="card"><h2>Meilensteine</h2>
    <div class="coins">${L.map(x=>`<div class="coin ${x.at<=now&&!future?"got":""} ${x.yr?"yr":""}" title="${x.name}"><b>${x.b}</b>${x.s}</div>`).join("")}</div></section>
  <section class="card"><h2>Verlauf</h2>
    ${h.resets.length?`<ul class="hist">${[...h.resets].reverse().map(r=>`<li><span class="dur">${fmtDur(r.ms)}</span><span class="when">${fmtDate(r.at+r.ms)}</span><span class="note">${r.note?esc(r.note):"<span class='hint'>kein Auslöser notiert</span>"}</span></li>`).join("")}</ul>`:`<p class="empty">Noch kein Rückfall. Weiter so.</p>`}
  </section></div>`;
  tick();
  const f=document.getElementById("rNote");if(f)f.focus();
}
async function tick(){
  if(saving || readFailed)return;
  if(ui.wiz)return;const h=cur();if(!h)return;
  const clock=document.getElementById("clock");if(!clock)return;
  const ms=Date.now()-h.start;
  if(ms<0){clock.textContent="ab "+fmtDate(h.start);return}
  const hh=Math.floor(ms%DAY/36e5),mm=Math.floor(ms%36e5/6e4),ss=Math.floor(ms%6e4/1e3);
  clock.textContent=`+ ${String(hh).padStart(2,"0")}:${String(mm).padStart(2,"0")}:${String(ss).padStart(2,"0")} · seit ${fmtDate(h.start)}`;
  const el=document.getElementById("days");
  if(Math.floor(Date.now()/6e4)!==tick.m){tick.m=Math.floor(Date.now()/6e4);if(await expireStreaks())return render()}
  if(!ui.confirm && (renderedDay!==today() || (el && +el.dataset.day!==Math.floor(ms/DAY)))) render();
}
setInterval(tick,1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden) tick()});

/* ---------- Events ---------- */
document.addEventListener("input",e=>{
  if(e.target.id==="wSearch"){ui.wiz.q=e.target.value;const pos=e.target.selectionStart;render();const s=document.getElementById("wSearch");s.focus();s.setSelectionRange(pos,pos)}
  if(e.target.id==="wCustom"){const v=e.target.value.trim();ui.wiz.what=v;ui.wiz.custom=!!v;
    document.querySelectorAll(".opt[aria-pressed]").forEach(b=>b.setAttribute("aria-pressed","false"));
    document.querySelector('[data-act="wnext"]').disabled=!v}
  if(e.target.id==="wMin"||e.target.id==="wCost"){
    const filled=[document.getElementById("wMin"),document.getElementById("wCost")].some(i=>i&&+i.value>0);
    document.querySelector('[data-act="wnext"]').textContent=filled?"Weiter":"Überspringen"}
});
document.addEventListener("click",async e=>{
  if(saving || readFailed)return;
  const tab=e.target.closest(".tab");
  if(tab){state.active=tab.dataset.id;ui.confirm=null;await save();render();return}
  const pick=e.target.closest("[data-pick]");
  if(pick){ui.wiz.what=pick.dataset.pick;ui.wiz.custom=false;render();return}
  const dpw=e.target.closest("[data-dpw]");
  if(dpw){ui.wiz.daysPerWeek=+dpw.dataset.dpw===ui.wiz.daysPerWeek?0:+dpw.dataset.dpw;render();return}
  const a=e.target.closest("[data-act]")?.dataset.act;if(!a)return;
  const w=ui.wiz;
  if(w){
    readWizInputs();
    if(a==="wnext"){
      if(STEPS[w.step]==="cost" && !["wMin","wCost"].every(id=>document.getElementById(id).reportValidity()))return;
      if(!wizValid(w))return;if(STEPS[w.step]==="start"&&!w.future&&w.start>Date.now())w.start=Date.now();
      if(w.step===STEPS.length-1)return finishWizard();w.step++;render()}
    if(a==="wback"){if(w.step===0){if(state.habits.length){ui.wiz=null;render()}}else{w.step--;render()}}
    if(a==="togglefuture"){w.future=!w.future;w.start=w.future?Date.now()+DAY:Date.now();render()}
    if(a==="dpw-")w.daysPerWeek=Math.max(0,w.daysPerWeek-1),render();
    if(a==="dpw+")w.daysPerWeek=Math.min(7,w.daysPerWeek+1),render();
    if(a==="tpd-")w.timesPerDay=Math.max(0,w.timesPerDay-1),render();
    if(a==="tpd+")w.timesPerDay=Math.min(99,w.timesPerDay+1),render();
    return;
  }
  const h=cur();
  if(a==="checkin" && !h.checkins.includes(today())){h.checkins.push(today());h.lastConfirm=Date.now();if(!await save())return;render();toast("Stark. Wieder ein Tag geschafft.")}
  if(a==="relapse"){ui.confirm=ui.confirm==="relapse"?null:"relapse";render()}
  if(a==="edit"){ui.confirm=ui.confirm==="edit"?null:"edit";render()}
  if(a==="askdelete"){ui.confirm="delete";render()}
  if(a==="cancel"){ui.confirm=null;render()}
  if(a==="delete"){state.habits=state.habits.filter(x=>x.id!==h.id);state.active=state.habits[0]?.id;if(!await save())return;ui.confirm=null;render();toast("Gelöscht.")}
});
document.addEventListener("submit",async e=>{
  e.preventDefault();if(saving || readFailed)return;const h=cur();const g=id=>document.getElementById(id);
  if(e.target.id==="relapseForm"){
    const now=Date.now(),ms=now-h.start;
    h.resets.push({at:h.start,ms,note:g("rNote").value.trim()});
    h.best=Math.max(h.best||0,ms);h.start=now;h.lastConfirm=now;if(!await save())return;ui.confirm=null;render();toast("Neu gestartet. Dein Rekord bleibt.");
  }
  if(e.target.id==="editForm"){
    h.name=g("eName").value.trim()||h.name;h.why=g("eWhy").value.trim();
    const t=new Date(g("eStart").value).getTime();if(!isNaN(t))h.start=t;
    h.daysPerWeek=Math.min(7,Math.max(0,+g("eDpw").value||0));h.timesPerDay=Math.max(0,+g("eTpd").value||0);
    h.minutes=Math.max(0,+g("eMin").value||0);h.cost=Math.max(0,+g("eCost").value||0);
    const req=g("eReq").checked;if(req&&h.requireCheckin===false)h.lastConfirm=Date.now();h.requireCheckin=req;
    if(!await save())return;ui.confirm=null;render();toast("Gespeichert.");
  }
});
document.getElementById("addBtn").onclick=()=>{if(!saving && !readFailed)startWizard()};
document.getElementById("exportBtn").onclick=()=>{
  if(saving || readFailed)return;
  const ta=document.getElementById("backupText");
  ta.value=btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  const fb=()=>{ta.select();toast("Text markiert, bitte selbst kopieren.")};
  try{navigator.clipboard.writeText(ta.value).then(()=>toast("Backup kopiert."),fb)}catch(err){fb()}
};
document.getElementById("importBtn").onclick=async ()=>{
  if(saving)return;
  const raw=document.getElementById("backupText").value.trim();
  let candidate;
  try {
    candidate = validateState(JSON.parse(decodeURIComponent(escape(atob(raw)))), true);
  } catch {
    return toast("Backup ungültig. Bitte den kompletten Text einfügen.");
  }
  if (!confirm("Backup mit " + candidate.habits.length + " Gewohnheiten einspielen? Alle bisherigen Gewohnheiten und Verläufe werden ersetzt.")) return;
  if (!await save(candidate, true)) return;
  ui.wiz = null;
  ui.confirm = null;
  render();
  toast("Backup eingespielt.");
};
/* ---------- Tägliche Erinnerung ---------- */
(function(){
  const t=document.getElementById("remTime"), ti=document.getElementById("remTitle");
  try{const r=JSON.parse(localStorage.getItem(KEY+"-reminder")||"null");if(r){t.value=r.time||t.value;ti.value=r.title||ti.value}}catch(e){toast("Erinnerung konnte nicht geladen werden.")}
  const remember=()=>{try{localStorage.setItem(KEY+"-reminder",JSON.stringify({time:t.value,title:ti.value}))}catch(e){showWarning("Erinnerungseinstellungen konnten nicht gespeichert werden.")}};
  const appUrl=()=>location.origin+location.pathname;
  const pad=n=>String(n).padStart(2,"0");
  const stamp=d=>d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+"T"+pad(d.getHours())+pad(d.getMinutes())+"00";
  function times(){
    const [h,m]=(t.value||"19:00").split(":").map(Number), s=new Date();
    s.setHours(h,m,0,0); if(s<Date.now()) s.setDate(s.getDate()+1);
    return {s, e:new Date(s.getTime()+10*6e4)};
  }
  const title=()=>ti.value.trim()||"Check-in";
  const text=()=>"Hast du es heute geschafft? "+appUrl();
  document.getElementById("remGoogle").onclick=()=>{
    remember(); const {s,e}=times();
    const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Berlin";
    const u="https://calendar.google.com/calendar/render?action=TEMPLATE"+
      "&text="+encodeURIComponent(title())+"&details="+encodeURIComponent(text())+
      "&dates="+stamp(s)+"/"+stamp(e)+"&ctz="+encodeURIComponent(tz)+"&recur="+encodeURIComponent("RRULE:FREQ=DAILY");
    const a=document.createElement("a"); a.href=u; a.target="_blank"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove();
  };
  document.getElementById("remIcs").onclick=()=>{
    remember(); const {s}=times(), now=new Date();
    const utc=now.toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
    const esc=v=>v.replace(/[\\,;]/g,m=>"\\"+m);
    const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Clean Streak//DE","CALSCALE:GREGORIAN","BEGIN:VEVENT",
      "UID:"+uid()+"@clean-streak","DTSTAMP:"+utc,"DTSTART:"+stamp(s),"DURATION:PT10M","RRULE:FREQ=DAILY",
      "SUMMARY:"+esc(title()),"DESCRIPTION:"+esc(text()),"URL:"+appUrl(),
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+esc(title()),"TRIGGER:PT0M","END:VALARM",
      "END:VEVENT","END:VCALENDAR"].join("\r\n");
    const blob=new Blob([ics],{type:"text/calendar"}), a=document.createElement("a");
    a.href=URL.createObjectURL(blob); a.download="clean-streak-erinnerung.ics"; document.body.appendChild(a); a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
    toast("Kalenderdatei geladen. Öffne sie, um den Termin zu speichern.");
  };
})();
async function startApp() {
  if (!readFailed && state.habits.length) {
    // Nur migrierte Daten schreiben, damit die erste Check-in-Frist stabil bleibt.
    if (!await expireStreaks() && saved !== baseline) await save();
  }
  render();
}
startApp();

if ("serviceWorker" in navigator) addEventListener("load", async () => {
  const worker = navigator.serviceWorker;
  if (worker.controller) {
    worker.addEventListener("controllerchange", () => {
      document.getElementById("updateBtn").hidden = false;
    });
  }
  document.getElementById("updateBtn").onclick = () => location.reload();
  try {
    const registration = await worker.register("sw.js", {updateViaCache:"none"});
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(()=>{});
    });
  } catch {
    toast("Offline-Modus konnte nicht eingerichtet werden.");
  }
});
