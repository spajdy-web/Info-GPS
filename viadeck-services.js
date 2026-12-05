/* ViaDeck 0.8.6.0 · prevádzkové úpravy – services, shared duty editing, layovers and long-press controls.
   Loaded only after authenticated ViaDeck core. Does not run for public Live viewer. */
(()=>{
'use strict';
const KEY='gps-info-v071-services';
/* VD081_WORKSPACE */const SESSION_KEY='vd071-running-service-'+(window.VD_ACCESS?.uid||'unknown')+(window.VD_ACCESS?.workspace?.type==='company'?'-'+window.VD_ACCESS.workspace.id:'');
const $=id=>document.getElementById(id);
const CLONE=x=>JSON.parse(JSON.stringify(x));
const MAX_ENTRIES=80,MAX_SERVICES=100,MAX_BYTES=1400000;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(path)=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const icoCalendar=icon('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h3m-3 4h3"/>');
function validHH(x){return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x||''));}
function mins(x){if(!validHH(x))return NaN;const [a,b]=x.split(':').map(Number);return a*60+b;}
function clock(ms){return new Date(ms).toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'});}
function dateLocal(ms=Date.now()){const d=new Date(ms),p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function startOfDay(d){const x=new Date(d+'T00:00:00');return x.getTime();}
function fmtMinutes(t){const seconds=Math.max(0,Math.ceil(t/1000));const total=Math.ceil(seconds/60);return total>=60?Math.floor(total/60)+' h '+String(total%60).padStart(2,'0')+' min':total+' min';}
function routeChoices(){return [...routes,...vdSharedRoutes].filter(r=>r&&r.steps?.length>=2);}
function copyRoute(r){if(!r)return null;const v=CLONE(r);if(!v||!v.id||!Array.isArray(v.steps)||v.steps.length<2)return null;return v;}
function normEntry(e){if(!e||!validHH(e.time)||!e.routeId)return null;
 const snap=copyRoute(e.routeSnapshot);if(!snap)return null;
 return {id:String(e.id||routeUID()).slice(0,100),routeId:String(e.routeId).slice(0,130),routeSource:['local','shared'].includes(e.routeSource)?e.routeSource:null,routeSnapshot:snap,time:e.time,day:Math.max(0,Math.min(3,Number(e.day)||0)),layoverMode:e.layoverMode==='library'?'library':'countdown',layoverDestinationId:typeof e.layoverDestinationId==='string'?e.layoverDestinationId:'',layoverDestinationSnapshot:e.layoverDestinationSnapshot&&typeof e.layoverDestinationSnapshot==='object'?CLONE(e.layoverDestinationSnapshot):null,throughToNext:!!e.throughToNext};
}
function normService(s){if(!s||!s.id)return null;return {id:String(s.id).slice(0,130),name:String(s.name||'Nepomenovaná služba').slice(0,80),date:/^\d{4}-\d{2}-\d{2}$/.test(String(s.date||''))?String(s.date):'',plannerVehicleProfile:s.plannerVehicleProfile&&typeof s.plannerVehicleProfile==='object'?CLONE(s.plannerVehicleProfile):null,items:(Array.isArray(s.items)?s.items:[]).slice(0,MAX_ENTRIES).map(normEntry).filter(Boolean),updatedAt:Number(s.updatedAt)||Date.now()};}
function normStore(x){return {items:(Array.isArray(x?.items)?x.items:[]).slice(0,MAX_SERVICES).map(normService).filter(Boolean),mode:x?.mode==='auto'?'auto':'manual'};}
let store;try{store=normStore(JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{store=normStore({});}
let draft=null,draftShared=false,active=null,manualUntil=0,sharedEditRouteId='';
function writeStore(){const value=JSON.stringify(store);if(value.length>MAX_BYTES)throw Error('Knižnica služieb je príliš veľká. Zmenši počet trás v službách.');localStorage.setItem(KEY,value);}
function allServices(){const shared=(window.VD_ACCESS?.sharedServices||[]).map(normService).filter(Boolean);return [...store.items.map(s=>({...s,_shared:false})),...shared.map(s=>({...s,_shared:true}))];}
function serviceById(id){return allServices().find(s=>s.id===id)||null;}
function notify(t){if(typeof toast==='function')toast(t);else alert(t);}
function selectRoutes(){return routeChoices().map(r=>`<option value="${esc(r.id)}">${esc((r.line?r.line+' · ':'')+r.name+(vdSharedRoutes.some(x=>x.id===r.id)?' · spoločná':''))}</option>`).join('');}
function destOptions(selected){return `<option value="">— Vyber cieľ —</option>`+(selected&&!vdDestinations.some(d=>d.id===selected)?`<option value="${esc(selected)}" selected>Uložený cieľ (už nie je v knižnici)</option>`:'')+vdDestinations.map(d=>`<option value="${esc(d.id)}" ${d.id===selected?'selected':''}>${esc([d.line,d.text].filter(Boolean).join(' · ')||d.code||d.id)}</option>`).join('');}
function createUI(){
 if($('screen-services'))return;
 const style=document.createElement('style');style.textContent=`
 /* Service nav icon uses the same responsive sizing as every other button.
    The old inline 23px override made it visibly lower/bigger on mobile. */
 .bottomnav .navbtn[data-screen="services"] svg{display:block;flex-shrink:0;vertical-align:middle}
 .vd071-list,.vd071-editor{max-width:1020px;margin:0 auto;padding:16px 13px 85px}
 .vd071-editor-head-actions{display:flex;align-items:center;gap:8px}.vd071-icon-save{width:44px;min-width:44px;padding:8px;display:grid;place-items:center}.vd071-icon-save svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 .vd071-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:15px}
 .vd071-head h1,.vd071-head h2{margin:0;font-size:23px}
 .vd071-grid{display:grid;gap:12px}.vd071-card{background:#102a3b;border:1px solid #37566b;border-radius:14px;padding:15px;display:flex;flex-direction:column;gap:8px}
 .vd071-card h3{font-size:17px;margin:0}.vd071-muted{font-size:12px;color:#a9c1d1}.vd071-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
 .vd071-btn{cursor:pointer;border:1px solid #56869c;background:#143d51;color:#e4f9ff;padding:9px 12px;border-radius:10px;font-weight:700;font:inherit;min-height:39px}
 .vd071-btn.primary{background:#147d9b;color:white;border-color:#3bb4d3}.vd071-btn.warn{color:#ffa1a8;border-color:#974b59;background:#401c27}
 .vd071-btn:disabled{opacity:.45;cursor:not-allowed}.vd071-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
 .vd071-field{display:block;color:#b3d2e1;font-size:12px;font-weight:650}.vd071-field input,.vd071-field select{display:block;width:100%;background:#0c1d29;color:#f3fbff;border:1px solid #51758c;border-radius:8px;padding:10px;margin-top:5px;min-height:42px;font:inherit;font-size:14px}
 .vd071-entry{background:#112e3c;border:1px solid #365567;border-radius:13px;padding:12px;margin:12px 0;display:grid;gap:11px}
 .vd071-entry-title{display:flex;justify-content:space-between;align-items:center;gap:8px}.vd071-entry-title strong{font-size:15px}
 .vd071-section{border-top:1px solid #315064;padding-top:13px;margin-top:15px}.vd071-note{padding:12px;background:#0b2333;border-left:3px solid #43c9d5;color:#bedde5;border-radius:7px;font-size:12px;line-height:1.6}
 #vd071-status{position:relative;margin:10px 0;padding:10px 12px;border:1px solid #3d7187;border-radius:9px;background:#10394c;color:#effaff}
 #vd071-layover{margin-top:5px;color:#ffd887;font-size:11px;font-weight:800;letter-spacing:.03em}
 .vd071-modal{max-width:min(96vw,470px);border:1px solid #52869a;border-radius:16px;background:#102635;color:#eaf8fc;padding:21px;max-height:90vh;overflow:auto}
 .vd071-modal::backdrop{background:#000b}.vd071-modal .vd071-field{margin-top:12px}
 #vd071-early-departure:not([open]){display:none!important}
 dialog#vd071-early-departure[open]{position:fixed!important;inset:0!important;z-index:10000!important;box-sizing:border-box!important;width:100vw!important;max-width:none!important;height:100dvh!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;padding:clamp(20px,5vw,56px)!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:28px!important;overflow:auto!important}
 #vd071-early-departure h2{max-width:1000px;margin:0;text-align:center;font-size:clamp(32px,7vw,58px);line-height:1.12}
 #vd071-early-departure .vd071-actions{width:100%;display:flex;flex-direction:column;align-items:center;gap:18px}
 #vd071-early-departure .vd071-btn{width:min(92vw,680px)!important;min-height:100px!important;padding:20px 28px!important;border-radius:20px!important;font-size:clamp(24px,5vw,38px)!important;font-weight:900!important;touch-action:manipulation}
 @media(max-width:390px){.vd071-row{grid-template-columns:1fr}.vd071-head h1,.vd071-head h2{font-size:20px}.vd071-btn{padding:8px 9px}}
 `;document.head.append(style);
 const screen=document.createElement('section');screen.id='screen-services';screen.className='screen';screen.hidden=true;screen.innerHTML=`<div class="vd071-list" id="vd071-list"><div class="vd071-head"><div><div class="screen-eyebrow">KNIŽNICA SLUŽIEB</div><h1>Služby <span class="count-pill" id="vd071-count">0</span></h1></div><button type="button" class="vd071-btn primary" id="vd071-create">+ Pridať službu</button></div><p class="description">Služba spája uložené trasy s plánovanými časmi odchodov. Funguje aj offline, pretože si ukladá kópie použitých trás.</p><div class="vd071-grid" id="vd071-cards"></div></div><div class="vd071-editor" id="vd071-editor" hidden></div>`;
 const after=$('screen-settings');(after?.parentNode||document.querySelector('main')).insertBefore(screen,after||null);
 const nav=document.createElement('button');nav.className='navbtn';nav.dataset.screen='services';nav.type='button';nav.setAttribute('aria-label','Služby');nav.innerHTML=icoCalendar+'<span>Služby</span>';nav.querySelector('svg')?.removeAttribute('style');
 document.querySelector('.bottomnav .nav-inner')?.insertBefore(nav,document.querySelector('[data-screen="settings"]'));
 nav.addEventListener('click',()=>switchScreen('services'));
 $('vd071-create').addEventListener('click',()=>openEditor());
 const details=document.createElement('details');details.className='panel settings-accordion';details.innerHTML=`<summary class="settings-summary"><span>Služby · automatické prepínanie trás</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="settings-contents"><p class="description">Pri manuálnom režime ViaDeck iba pripraví ďalšiu trasu. V automatickom režime ju aktivuje podľa plánovaného odchodu. Dlhé podržanie šípok funguje vždy.</p><label class="vd071-field">Režim prechodu<select id="vd071-mode"><option value="manual">Manuálne – prepína vodič</option><option value="auto">Automaticky – podľa časov služby</option></select></label></div>`;
 $('screen-settings')?.append(details);$('vd071-mode').value=store.mode;
 $('vd071-mode').addEventListener('change',e=>{store.mode=e.target.value==='auto'?'auto':'manual';try{writeStore();}catch(err){notify(err.message);}if(active)active.mode=store.mode;saveSession();notify('Režim služieb: '+(store.mode==='auto'?'automatický':'manuálny')+'.');});
 const modal=document.createElement('dialog');modal.id='vd071-start-dialog';modal.className='vd071-modal';modal.innerHTML=`<h2>Spustiť službu</h2><p class="vd071-muted" id="vd071-start-name"></p><label class="vd071-field">Dátum prvého odchodu<input type="date" id="vd071-start-date" required></label><label class="vd071-field">Začať od trasy<select id="vd071-start-index"></select></label><p class="vd071-note">Časy jednotlivých trás zostávajú podľa služby. Prechod automaticky alebo ručne určuje nastavenie vodiča.</p><div class="vd071-actions"><button class="vd071-btn primary" id="vd071-start-confirm" type="button">▶ Spustiť</button><button class="vd071-btn" id="vd071-start-cancel" type="button">Zrušiť</button></div>`;document.body.append(modal);
 $('vd071-start-cancel').onclick=()=>modal.close();$('vd071-start-confirm').onclick=()=>{const id=modal.dataset.serviceId,day=$('vd071-start-date').value,idx=Number($('vd071-start-index').value);try{launchService(serviceById(id),day,idx);modal.close();}catch(e){notify('Službu sa nepodarilo spustiť: '+e.message);}};
 const done=document.createElement('button');done.type='button';done.className='vd071-btn';done.id='vd071-manual-finish';done.textContent='✓ Potvrdiť príchod · prestoj';done.hidden=true;done.style.cssText='margin:7px 0 0;width:100%;font-size:12px';done.onclick=()=>{if(!active||active.waiting||activeRouteIndex!==currentActiveRoute()?.steps.length-1)return;if(window.VD071?.onRouteArrival?.(currentActiveRoute()?.id))return;routeCompleted=true;update();tick();saveSession();notify('Príchod na poslednú zastávku potvrdený.');};$('routeProgressFooter')?.after(done);
 const info=document.createElement('small');info.id='vd071-layover';info.hidden=true;$('routeDestinationDots')?.parentNode?.append(info);
 const early=document.createElement('dialog');early.id='vd071-early-departure';early.className='vd071-modal';early.innerHTML='<h2>Potvrďte predčasný odchod</h2><div class=\"vd071-actions\"><button type=\"button\" class=\"vd071-btn primary\" data-early-yes>ÁNO · POKRAČOVAŤ</button><button type=\"button\" class=\"vd071-btn\" data-early-no>NIE · ZOSTAŤ</button></div>';document.body.append(early);
 const shift=document.createElement('dialog');shift.id='vd071-shift-dialog';shift.className='vd071-modal';shift.innerHTML='<h2>Posunúť celú službu</h2><p class=\"vd071-muted\">Zadaj počet minút. Kladné číslo posunie odchody neskôr, záporné skôr.</p><label class=\"vd071-field\">Posun v minútach<input id=\"vd071-shift-value\" type=\"number\" step=1 min=-720 max=720 value=0></label><div class=\"vd071-actions\"><button class=\"vd071-btn primary\" id=\"vd071-shift-confirm\" type=\"button\">Použiť posun</button><button class=\"vd071-btn\" id=\"vd071-shift-cancel\" type=\"button\">Zrušiť</button></div>';document.body.append(shift);$('vd071-shift-cancel').onclick=()=>shift.close();$('vd071-shift-confirm').onclick=applyServiceShift;
 installLongPress();renderServices();
}
function renderServices(){if(!$('vd071-cards'))return;const items=allServices();$('vd071-count').textContent=items.length;const host=$('vd071-cards');host.replaceChildren();
 for(const s of items){const card=document.createElement('article');card.className='vd071-card';const name=document.createElement('h3');name.textContent=s.name+(s._shared?' · SPOLOČNÁ':'');
 const times=s.items.map(e=>e.time),meta=document.createElement('div');meta.className='vd071-muted';meta.textContent=s.items.length+' trás · '+(times.length?times[0]+' – '+times[times.length-1]:'bez trás')+(s._shared?' · spoločná databáza':' · osobná');
 const actions=document.createElement('div');actions.className='vd071-actions';
 const action=(label,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.className='vd071-btn '+cls;b.textContent=label;b.onclick=fn;actions.append(b);return b;};
 action('▶ Spustiť',()=>prepareStart(s),'primary').disabled=!s.items.length;
 if(!s._shared)action('Upraviť',()=>openEditor(s));
 action('Kópia',()=>{if(store.items.length>=MAX_SERVICES)return notify('Limit '+MAX_SERVICES+' služieb.');const c=CLONE(s);c.id=routeUID();c.name=s.name+' · kópia';c.updatedAt=Date.now();delete c._shared;store.items.push(c);try{writeStore();renderServices();}catch(e){store.items.pop();notify(e.message);}});
 if(!s._shared){if(window.VD_ACCESS?.owner||window.VD_ACCESS?.canEditCatalog?.services)action('Zverejniť',()=>publishService(s));action('×',()=>{if(active?.id===s.id)return notify('Najskôr ukonči aktívnu službu.');if(!confirm('Odstrániť osobnú službu „'+s.name+'“?'))return;store.items=store.items.filter(x=>x.id!==s.id);writeStore();renderServices();},'warn');}
 else if(window.VD_ACCESS?.owner||window.VD_ACCESS?.canEditCatalog?.services)action('Spravovať',()=>{const access=window.VD_ACCESS,workspace=access?.workspace;if(workspace?.type==='company'){location.assign('./viadeck-company-library.html?company='+encodeURIComponent(workspace.id));}else location.assign('./viadeck-admin.html#vd-admin-services');});
 card.append(name,meta,actions);host.append(card);
 }
 if(!items.length){const empty=document.createElement('p');empty.className='vd071-note';empty.textContent='Zatiaľ nemáš žiadne služby. Vytvor prvú a pridaj existujúce trasy.';host.append(empty);}
}
function addEntry(){if(!draft)return;if(draft.items.length>=MAX_ENTRIES)return notify('Najviac '+MAX_ENTRIES+' trás v službe.');const r=routeChoices()[0];if(!r)return notify('Najprv vytvor aspoň jednu trasu.');let t='04:00',day=0;const prev=draft.items.at(-1);if(prev){const n=mins(prev.time)+15;t=String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0');day=prev.day+(n>=1440?1:0);}draft.items.push({id:routeUID(),routeId:r.id,routeSnapshot:copyRoute(r),time:t,day,layoverMode:'countdown',layoverDestinationId:'',layoverDestinationSnapshot:null});renderEditor();}
function openEditor(s=null,shared=false){draft=s?normService(s):{id:routeUID(),name:'',items:[],updatedAt:Date.now()};draftShared=!!shared;
 if(!draft)return notify('Služba má neplatné údaje.');$('vd071-list').hidden=true;$('vd071-editor').hidden=false;switchScreen('services');renderEditor();}
function renderEditor(){if(!draft)return;const host=$('vd071-editor');host.replaceChildren();
 const head=document.createElement('div');head.className='vd071-head';head.innerHTML=`<div><div class="screen-eyebrow">${draftShared?'SPOLOČNÁ SLUŽBA':'OSOBNÁ SLUŽBA'}</div><h2>${esc(draft.name||'Nová služba')}</h2></div><div class="vd071-editor-head-actions"><button type="button" class="vd071-btn primary vd071-icon-save" id="vd071-save-top" aria-label="Uložiť službu" title="Uložiť službu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h13l4 4v14H3V3h1Z"/><path d="M7 3v6h10V3M7 21v-7h10v7"/><path d="M9 17h6"/></svg></button><button type="button" class="vd071-btn" id="vd071-close-editor">× Zavrieť</button></div>`;host.append(head);
 head.querySelector('#vd071-close-editor').onclick=closeEditor;head.querySelector('#vd071-save-top').onclick=saveEditor;
 const name=document.createElement('label');name.className='vd071-field';name.textContent='Názov / číslo služby';const input=document.createElement('input');input.value=draft.name;input.placeholder='Napr. 93/3';input.maxLength=80;input.addEventListener('input',()=>{draft.name=input.value;head.querySelector('h2').textContent=input.value||'Nová služba';});name.append(input);host.append(name);
 const hint=document.createElement('p');hint.className='vd071-note';hint.textContent='Každý riadok je jedno vykonanie existujúcej trasy. Čas patrí odchodu z prvej zastávky. Deň +1 používaj pri jazde po polnoci. Medzi trasami môžeš zapnúť prejazdovú konečnú.';host.append(hint);
 const entries=document.createElement('div');host.append(entries);const choices=selectRoutes();
 draft.items.forEach((e,i)=>{
  const item=document.createElement('article');item.className='vd071-entry';const opts=routeChoices().some(r=>r.id===e.routeId)?choices:choices+`<option value="${esc(e.routeId)}">${esc(e.routeSnapshot?.name||e.routeId)} · uložená kópia</option>`;
  item.innerHTML=`<div class="vd071-entry-title"><strong>${i+1}. Trasa · ${esc(e.routeSnapshot?.name||'')}</strong><div class="vd071-actions"><button class="vd071-btn" type="button" data-up aria-label="Posunúť vyššie">↑</button><button class="vd071-btn" type="button" data-down aria-label="Posunúť nižšie">↓</button><button class="vd071-btn warn" type="button" data-remove aria-label="Odobrať trasu">×</button>${i===0?'<button class="vd071-btn" type="button" data-shift title="Posunúť všetky odchody" aria-label="Posunúť všetky odchody">◷▶</button>':''}${i>0?'<button class="vd071-btn" type="button" data-prev-arrival title="Nastaviť odchod podľa príchodu predošlej trasy" aria-label="Nastaviť odchod podľa príchodu predošlej trasy">↳◷</button>':''}</div></div><div class="vd071-row"><label class="vd071-field">Trasa<select data-route>${opts}</select></label><label class="vd071-field">Odchod<input data-time type="time" value="${esc(e.time)}"></label></div><div class="vd071-row"><label class="vd071-field">Deň služby<select data-day><option value="0">Deň 1</option><option value="1">Deň 2 (+24 h)</option><option value="2">Deň 3 (+48 h)</option><option value="3">Deň 4 (+72 h)</option></select></label><label class="vd071-field">Cieľ počas prestoja pred touto trasou<select data-layover><option value="countdown">Odchod o X minút</option><option value="library">Cieľ z knižnice</option></select></label></div><label class="vd071-field" data-dest-wrap>Cieľ z knižnice<select data-dest>${destOptions(e.layoverDestinationId)}</select></label><div class="vd071-muted">Prestojový cieľ končí 1:30 pred plánovaným odchodom. Potom nastúpi cieľ trasy.</div><button class="vd071-btn" type="button" data-through>${e.throughToNext?'✓ PREJAZDOVÁ KONEČNÁ':'＋ PREJAZDOVÁ KONEČNÁ'}</button>`;
  entries.append(item);item.querySelector('[data-route]').value=e.routeId;item.querySelector('[data-day]').value=String(e.day);item.querySelector('[data-layover]').value=e.layoverMode;
  const destwrap=item.querySelector('[data-dest-wrap]');destwrap.hidden=e.layoverMode!=='library';
  const swap=to=>{if(to<0||to>=draft.items.length)return;[draft.items[i],draft.items[to]]=[draft.items[to],draft.items[i]];renderEditor();};
  item.querySelector('[data-up]').onclick=()=>swap(i-1);item.querySelector('[data-down]').onclick=()=>swap(i+1);
  item.querySelector('[data-remove]').onclick=()=>{draft.items.splice(i,1);renderEditor();};
  item.querySelector('[data-shift]')?.addEventListener('click',()=>openShiftDialog());
  item.querySelector('[data-prev-arrival]')?.addEventListener('click',()=>setTimeFromPreviousArrival(i));
  item.querySelector('[data-route]').onchange=ev=>{const r=routeChoices().find(r=>r.id===ev.target.value);if(!r)return;e.routeId=r.id;e.routeSnapshot=copyRoute(r);item.querySelector('strong').textContent=(i+1)+'. Trasa · '+r.name;};
  item.querySelector('[data-time]').onchange=ev=>{if(validHH(ev.target.value))e.time=ev.target.value;};
  item.querySelector('[data-day]').onchange=ev=>{e.day=Number(ev.target.value)||0;};
  item.querySelector('[data-layover]').onchange=ev=>{e.layoverMode=ev.target.value;destwrap.hidden=e.layoverMode!=='library';};
  item.querySelector('[data-dest]').onchange=ev=>{e.layoverDestinationId=ev.target.value;const d=vdDestinations.find(x=>x.id===e.layoverDestinationId);e.layoverDestinationSnapshot=d?CLONE(d):null;};
  const through=item.querySelector('[data-through]');through.hidden=i===draft.items.length-1;through.onclick=()=>{e.throughToNext=!e.throughToNext;through.textContent=e.throughToNext?'✓ PREJAZDOVÁ KONEČNÁ':'＋ PREJAZDOVÁ KONEČNÁ';};
 });
 const actions=document.createElement('div');actions.className='vd071-actions vd071-section';const add=document.createElement('button');add.className='vd071-btn';add.textContent='+ Pridať trasu';add.onclick=addEntry;actions.append(add);
 const save=document.createElement('button');save.className='vd071-btn primary';save.textContent=draftShared?'Uložiť spoločnú službu':'Uložiť službu';save.onclick=saveEditor;actions.append(save);host.append(actions);
}
function setTimeFromPreviousArrival(index){
 if(index<1||!draft)return;const previous=draft.items[index-1],target=draft.items[index];
 const [hour,minute]=previous.time.split(':').map(Number),serviceBase=Date.UTC(2000,0,1);
 const start=serviceBase+(Number(previous.day)||0)*86400000+(hour*60+minute)*60000;
 const times=typeof routeSchedule==='function'?routeSchedule(previous.routeSnapshot,start):[];
 const arrival=times.at(-1)?.arrival;
 if(!Number.isFinite(arrival)){notify('Čas príchodu sa nedá vypočítať. Doplň jazdné časy alebo cestnú geometriu predošlej trasy.');return;}
 const day=Math.floor((arrival-serviceBase)/86400000),d=new Date(arrival);
 if(day<0||day>3){notify('Vypočítaný príchod je mimo rozsahu dní služby.');return;}
 target.day=day;target.time=String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');renderEditor();
}
function openShiftDialog(){if(!draft?.items?.length)return;const d=$('vd071-shift-dialog');$('vd071-shift-value').value='0';d.showModal();}
function applyServiceShift(){const d=$('vd071-shift-dialog'),delta=Number($('vd071-shift-value').value);if(!Number.isInteger(delta)||Math.abs(delta)>720){notify('Zadaj posun v celých minútach, najviac ±720.');return;}
 const updates=draft.items.map(e=>{const absolute=(Number(e.day)||0)*1440+mins(e.time)+delta,day=Math.floor(absolute/1440),minute=((absolute%1440)+1440)%1440;return {day,time:String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')};});
 if(updates.some(x=>x.day<0||x.day>3)){notify('Posun by presunul trasu mimo dostupné dni služby.');return;}
 if(delta!==0&&!confirm('Posunúť všetkých '+updates.length+' odchodov o '+(delta>0?'+':'')+delta+' min?'))return;
 draft.items.forEach((e,i)=>Object.assign(e,updates[i]));d.close();renderEditor();
}
function closeEditor(){if(!confirm('Zavrieť editor? Neukladané zmeny sa zahodia.'))return;draft=null;draftShared=false;$('vd071-editor').hidden=true;$('vd071-list').hidden=false;renderServices();}
function validateService(s){if(!s.name.trim())throw Error('Zadaj názov služby.');if(!s.items.length)throw Error('Pridaj aspoň jednu trasu.');if(s.items.some(e=>!validHH(e.time)||!e.routeSnapshot||e.routeSnapshot.steps.length<2))throw Error('Niektorá trasa má neplatný čas alebo chýba.');
 let prev=-1,previousArrival=null;for(const e of s.items){const dep=e.day*1440+mins(e.time);if(dep<=prev)throw Error('Časy odchodov musia v zozname postupovať dopredu. Pri prechode cez polnoc nastav Deň 2.');
  if(previousArrival!==null&&dep<previousArrival)throw Error('Trasy sa časovo prekrývajú: ďalšia odchádza skôr, než predchádzajúca podľa zadaných jazdných dôb skončí.');
  let duration=0,complete=true;const route=e.routeSnapshot;
  for(let j=1;j<route.steps.length;j++){const t=typeof routeEffectiveTravel==='function'?routeEffectiveTravel(route,j):route.steps[j].travelMin;
    if(!Number.isFinite(t)){complete=false;break;}duration+=t+(j<route.steps.length-1?(Number(route.steps[j].dwellMin)||0):0);}
  previousArrival=complete?dep+duration:null;prev=dep;
 }
 const len=JSON.stringify(s).length;if(len>180000)throw Error('Služba obsahuje príliš veľa dát ('+Math.round(len/1000)+' kB). Skús rozdeliť službu alebo skrátiť geometrie trás.');
}
async function saveEditor(){if(!draft)return;const prepared=normService({...draft,name:draft.name.trim(),updatedAt:Date.now()});try{validateService(prepared);if(draftShared){if(!(window.VD_ACCESS?.owner||window.VD_ACCESS?.canEditCatalog?.services))throw Error('Na úpravu spoločnej služby nemáš oprávnenie.');await saveSharedService(prepared);notify('Spoločná služba uložená.');}
 else{const original=store.items.slice(),idx=store.items.findIndex(x=>x.id===prepared.id);if(idx<0)store.items.push(prepared);else store.items[idx]=prepared;try{writeStore();}catch(e){store.items=original;throw e;}notify('Osobná služba uložená.');}
 draft=null;draftShared=false;$('vd071-editor').hidden=true;$('vd071-list').hidden=false;renderServices();}catch(e){notify('Ukladanie: '+e.message);}}
async function saveSharedService(s){
 const stopIds=[...new Set(s.items.flatMap(e=>e.routeSnapshot.steps.map(st=>st.stopId)))];
 const sharedPath=window.VD_ACCESS?.workspace?.type==='company'?'companies/'+window.VD_ACCESS.workspace.id+'/catalog':'shared';
 const existing=(await window.VD_ACCESS.database.ref(sharedPath+'/stops').once('value')).val()||{};
 const unshared=stopIds.filter(id=>!existing[id]&&!seedOriginal.some(st=>st.id===id));
 if(unshared.length)throw Error('Služba používa '+unshared.length+' zastávok, ktoré nie sú spoločné. Najprv ich publikuj v Administrácii: '+unshared.slice(0,3).map(id=>findStop(id)?.name||id).join(', '));
 await window.VD_ACCESS.saveCatalogItem('services',s);}
async function publishService(s){try{if(!(window.VD_ACCESS?.owner||window.VD_ACCESS?.canEditCatalog?.services))throw Error('Nemáš oprávnenie publikovať služby.');const copy=CLONE(s);copy.id='shared-service-'+routeUID();copy.updatedAt=Date.now();delete copy._shared;for(const e of copy.items)e.routeSnapshot.announcements=[];validateService(copy);if(!confirm('Publikovať službu „'+s.name+'“ '+(window.VD_ACCESS?.workspace?.type==='company'?'len členom spoločnosti '+window.VD_ACCESS.workspace.name:'všetkým schváleným vodičom')+'? Vznikne nezávislá spoločná kópia.'))return;await saveSharedService(copy);notify('Spoločná služba publikovaná.');}catch(e){notify(e.message);}}
function prepareStart(s){if(!s?.items?.length)return;const d=$('vd071-start-dialog');d.dataset.serviceId=s.id;$('vd071-start-name').textContent=s.name+' · '+s.items.length+' trás';$('vd071-start-date').value=dateLocal();const sel=$('vd071-start-index');sel.replaceChildren();s.items.forEach((x,i)=>sel.append(new Option((i+1)+'. '+x.time+' · '+(x.routeSnapshot?.name||''),String(i))));sel.value='0';d.showModal();}
function schedule(s,day){const [y,m,d]=String(day).split('-').map(Number);if(!y||!m||!d)throw Error('Zadaj platný deň služby.');return s.items.map(e=>{const [h,n]=e.time.split(':').map(Number);return new Date(y,m-1,d+e.day,h,n,0,0).getTime();});}
function saveSession(){try{if(active)sessionStorage.setItem(SESSION_KEY,JSON.stringify({...active,manualUntil}));else sessionStorage.removeItem(SESSION_KEY);}catch(e){console.warn('[ViaDeck] Session save',e);}}
function launchService(s,day,idx=0){if(!s?.items?.length)throw Error('Služba je prázdna.');const starts=schedule(s,day);idx=Math.max(0,Math.min(s.items.length-1,idx));if(active&&!confirm('Ukončiť aktuálnu službu a spustiť „'+s.name+'“?'))return;if(currentActiveRoute()&&!active&&!confirm('Ukončiť samostatne spustenú trasu a začať službu?'))return;
 const snapshot=normService(s);active={id:s.id,name:s.name,items:snapshot.items,starts,idx:-1,mode:store.mode,autoHandled:idx-1,manualUntil:0,waiting:true,startedAt:Date.now()};
 switchTo(idx,'start');switchScreen('home');saveSession();notify('Služba „'+s.name+'“ spustená. Režim: '+(active.mode==='auto'?'automatický':'manuálny')+'.');}
function switchTo(i,why){if(!active||i<0||i>=active.items.length)return false;const entry=active.items[i];if(!entry.routeSnapshot?.steps?.length)return false;
 active.idx=i;active.autoHandled=Math.max(active.autoHandled,i);manualUntil=why==='manual'?Date.now()+3000:0;active.waiting=why==='through'?false:Date.now()<active.starts[i];
 if(state.mode==='demo')stopDemo();
 activeRouteId=entry.routeSnapshot.id;vdDestinationOverride=null;state.carouselTurnHold=null;activeRouteIndex=0;routeCompleted=false;activeRouteStartEpoch=active.starts[i];routeLastDelayMs=0;resetVoiceRouteState();resetStopProgress();resetRouteDetection();refreshActiveRouteMapLayer();
 update();saveSession();if(why!=='start')notify('Služba '+active.name+' · '+(i+1)+'/'+active.items.length+' · '+entry.routeSnapshot.name+'.');
 if(typeof vdLivePublish==='function'&&vdLive.session)void vdLivePublish(true);
 return true;
}
function currentRoute(id){return active&&active.items[active.idx]?.routeSnapshot?.id===id?active.items[active.idx].routeSnapshot:null;}
function beforeStandaloneRoute(){if(!active)return true;if(!confirm('Ukončiť službu „'+active.name+'“ a spustiť samostatnú trasu?'))return false;active=null;saveSession();resetLayover();return true;}
function beforeEndRoute(){if(!active)return true;if(!confirm('Ukončiť celú službu „'+active.name+'“?'))return false;active=null;saveSession();resetLayover();return true;}
function isWaiting(){return !!active?.waiting;}
function beforeManualStep(delta){if(!active?.waiting||delta<=0)return Promise.resolve(true);const d=$('vd071-early-departure');if(!d)return Promise.resolve(false);return new Promise(resolve=>{const yes=d.querySelector('[data-early-yes]'),no=d.querySelector('[data-early-no]');if(!yes||!no)return resolve(false);let settled=false;const finish=value=>{if(settled)return;settled=true;if(d.open)d.close();yes.removeEventListener('click',accept);no.removeEventListener('click',cancel);d.removeEventListener('cancel',cancel);d.removeEventListener('click',backdropCancel);if(value){active.waiting=false;manualUntil=Date.now()+10000;active.manualUntil=manualUntil;saveSession();update();}resolve(value);};const accept=()=>finish(true),cancel=()=>finish(false),backdropCancel=event=>{if(event.target===d)cancel();};yes.addEventListener('click',accept);no.addEventListener('click',cancel);d.addEventListener('cancel',cancel);d.addEventListener('click',backdropCancel);if(d.open)d.close();d.showModal();});}
function panelFlow(){if(!active)return null;const idx=active.idx;if(idx>=active.items.length-1)return routeCompleted?{ended:true,name:active.name}:null;const next=active.items[idx+1];return {ended:false,name:active.name,leg:idx+2,total:active.items.length,start:active.starts[idx+1],route:next.routeSnapshot};}
function willThroughNext(routeId){return !!(active&&active.items[active.idx]?.routeSnapshot?.id===routeId&&active.items[active.idx]?.throughToNext&&active.idx<active.items.length-1);}
function onRouteArrival(routeId){if(!active||active.items[active.idx]?.routeSnapshot?.id!==routeId)return false;const entry=active.items[active.idx];if(!entry.throughToNext||active.idx>=active.items.length-1)return false;const next=active.idx+1;active.items[active.idx].throughToNext=false;active.waiting=false;manualUntil=Date.now()+10000;active.manualUntil=manualUntil;const moved=switchTo(next,'through');if(moved)notify('Prejazdová konečná · pokračuje trasa '+(next+1)+'/'+active.items.length+'.');return moved;}
function resetLayover(){const n=$('vd071-layover');if(n)n.hidden=true;const b=$('vd071-manual-finish');if(b)b.hidden=true;}
function arrowRouteJump(delta){if(!active)return false;const target=active.idx+delta;if(target<0||target>=active.items.length){notify('Si na '+(delta<0?'prvej':'poslednej')+' trase služby.');return true;}
 const passed=active.starts.reduce((n,t,i)=>t<=Date.now()?i:n,-1);active.autoHandled=Math.max(active.autoHandled,passed);return switchTo(target,'manual');}
function installLongPress(){for(const [id,delta] of [['routePrevBtn',-1],['routeNextBtn',1]]){const b=$(id);if(!b)continue;let timer=null,longFired=false;
 const start=e=>{if(!active||e.button>0)return;longFired=false;timer=setTimeout(()=>{timer=null;longFired=true;arrowRouteJump(delta);},800);};
 const cancel=()=>{if(timer){clearTimeout(timer);timer=null;}};
 b.addEventListener('pointerdown',start);['pointerup','pointercancel','pointerleave','blur'].forEach(k=>b.addEventListener(k,cancel));
 b.addEventListener('click',e=>{if(longFired){e.preventDefault();e.stopImmediatePropagation();longFired=false;}},true);
 b.addEventListener('contextmenu',e=>{if(active)e.preventDefault();});
 b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){if(e.repeat||timer)return;start({button:0});}});b.addEventListener('keyup',cancel);
 }}
function canJump(delta){return !!active && active.idx+delta>=0 && active.idx+delta<active.items.length;}
function liveDestination(){if(!active)return null;const waiting=layover();return waiting?{name:waiting.name,line:waiting.line}:null;}
// A manual destination is a temporary override, not a permanent route edit.
// It expires when the active stop changes: on a freshly started route, this
// means immediately after the first stop is passed. This also handles a
// mid-route manual override at the next stop. A custom layover message selected
// on a completed route may remain until the next route is activated.
let overrideSeen=null,overrideRouteId='',overrideStopIndex=-1,overrideWasCompleted=false;
function expireManualDestinationIfNeeded(){
 const route=currentActiveRoute(),override=vdDestinationOverride;
 if(!route||!override||override.routeId!==route.id){
  overrideSeen=null;overrideRouteId='';overrideStopIndex=-1;return false;
 }
 if(override!==overrideSeen){
  overrideSeen=override;overrideRouteId=route.id;
  overrideStopIndex=activeRouteIndex;overrideWasCompleted=routeCompleted;
 }
 if(route.id===overrideRouteId&&activeRouteIndex===overrideStopIndex&&
    (overrideWasCompleted||!routeCompleted))return false;
 vdDestinationOverride=null;
 overrideSeen=null;overrideRouteId='';overrideStopIndex=-1;
 destinationSignSignature='';
 if(typeof vdLivePublish==='function'&&typeof vdLive!=='undefined'&&vdLive?.session)
  void vdLivePublish(true);
 return true;
}
function layover(){if(!active)return null;const idx=active.idx,entry=active.items[idx],now=Date.now();if(!entry)return null;
 const nextIndex=active.waiting?idx:routeCompleted?idx+1:-1;
 if(nextIndex<0||nextIndex>=active.items.length)return null;
 const next=active.items[nextIndex],delta=active.starts[nextIndex]-now;
 // Inside the last 90 seconds always show the next route's destination,
 // even if a manual layover message was previously selected.
 if(delta<=90000){const r=next.routeSnapshot;const dest=routeDestinationAt(r,0);return {name:dest?.name||dest?.stop?.name||r.name,line:dest?.line||r.line||'',status:delta>0?'Odchod '+clock(active.starts[nextIndex]):'Odchod naplánovaný '+clock(active.starts[nextIndex]),time:delta};}
 const override=vdDestinationOverride?.routeId===currentActiveRoute()?.id?vdDestinationOverride:null;
 if(override)return {name:override.text||' ',line:override.line||'',status:'Ručne nastavený cieľ · odchod '+clock(active.starts[nextIndex]),time:delta};
 const d=next.layoverDestinationSnapshot||vdDestinations.find(x=>x.id===next.layoverDestinationId);
 if(next.layoverMode==='library'&&d?.text)return {name:d.text,line:d.line||'',status:'Odchod '+clock(active.starts[nextIndex]),time:delta};
 return {name:'ODCHOD O '+fmtMinutes(delta),line:'',status:'Plánovaný odchod '+clock(active.starts[nextIndex]),time:delta};
}
// One owner for the destination panel while a duty is waiting: the existing
// core time renderer can run every second, but it must not leave its route
// destination on top of the driver's layover destination.
function paintLayover(){
 const lay=layover(),note=$('vd071-layover');
 if(!lay){if(note)note.hidden=true;return false;}
 if(note){note.hidden=false;note.textContent=active.name+' · '+lay.status+(active.mode==='manual'?' · ďalšia trasa manuálne':'');}
 $('routeDestinationName').textContent=lay.name;
 $('routeDestinationLine').textContent=lay.line;
 $('routeDestinationLine').hidden=!lay.line;
 syncDestinationSign(lay.line,lay.name);
 $('routeDestinationTime').textContent=clock(active.starts[active.waiting?active.idx:active.idx+1]);
 $('routeDestinationEstimate').hidden=true;
 return true;
}
function tick(){expireManualDestinationIfNeeded();if(!active)return;const now=Date.now();const done=$('vd071-manual-finish');if(done){done.hidden=active.waiting||routeCompleted||activeRouteIndex!==currentActiveRoute()?.steps.length-1;}
 if(active.waiting&&now>=active.starts[active.idx])active.waiting=false;
 if(active.mode==='auto'&&now>manualUntil){const due=[];for(let i=active.autoHandled+1;i<active.items.length;i++)if(active.starts[i]<=now)due.push(i);if(due.length){const n=due[due.length-1];if(n>active.idx){switchTo(n,'auto');}else active.autoHandled=Math.max(active.autoHandled,n);}}
 paintLayover();
}
function restore(){try{const snap=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');if(!snap)return;if(!Array.isArray(snap.items)||!Array.isArray(snap.starts)||snap.idx<0||snap.idx>=snap.items.length)return;const age=Date.now()-Number(snap.startedAt);if(age<0||age>48*3600000)return;
 active={...snap,items:snap.items.map(normEntry).filter(Boolean),mode:store.mode};manualUntil=Number(snap.manualUntil)||0;
 if(!active.items[active.idx]){active=null;return;}const e=active.items[active.idx];activeRouteId=e.routeSnapshot.id;activeRouteIndex=0;activeRouteStartEpoch=active.starts[active.idx];routeCompleted=!!snap.routeCompleted;resetRouteDetection();update();notify('Aktívna služba „'+active.name+'“ obnovená po aktualizácii stránky.');
 }catch(e){console.warn('[ViaDeck] Recovery failed',e);active=null;}}
function openHashEditor(){const a=window.VD_ACCESS;if(!(a?.owner||a?.canEditCatalog?.services||a?.canEditCatalog?.routes))return;const m=location.hash.match(/^#vd-shared-(service|route)-edit=([^&]+)$/);if(!m)return;if(a.workspace?.type==='company'&&!a.canEditCatalog?.[m[1]==='service'?'services':'routes'])return;
 const id=decodeURIComponent(m[2]);history.replaceState(null,'',location.pathname+location.search);const editRoot=window.VD_ACCESS?.workspace?.type==='company'?'companies/'+window.VD_ACCESS.workspace.id+'/catalog':'shared';
 if(m[1]==='service'){window.VD_ACCESS.database.ref(editRoot+'/services/'+id).once('value').then(s=>{const record=s.val();if(!record?.json)throw Error('Spoločná služba chýba.');openEditor(JSON.parse(record.json),true);}).catch(e=>notify('Editor služby: '+e.message));return;}
 window.VD_ACCESS.database.ref(editRoot+'/routes/'+id).once('value').then(s=>{const record=s.val();if(!record?.json)throw Error('Trasa chýba.');const r=normalizeRoutes([JSON.parse(record.json)])[0];if(!r)throw Error('Neplatné údaje trasy.');sharedEditRouteId=id;
 if(!vdSharedRoutes.some(x=>x.id===id))vdSharedRoutes.push(r);
 switchScreen('route');openRouteEditor(id);$('routeEditorTitle').textContent='Upraviť spoločnú trasu';
 }).catch(e=>notify('Editor spoločnej trasy: '+e.message));}
async function saveSharedRouteDraft(current){if(!(window.VD_ACCESS?.owner||window.VD_ACCESS?.canEditCatalog?.routes)||!sharedEditRouteId)return;
 const id=sharedEditRouteId;if(id!==current.id)throw Error('ID spoločnej trasy sa zmenilo.');
 const r=normalizeRoutes([current])[0];if(!r||r.steps.length<2)throw Error('Neplatná trasa.');
 const sharedRoot=window.VD_ACCESS?.workspace?.type==='company'?'companies/'+window.VD_ACCESS.workspace.id+'/catalog':'shared';
 const sharedStops=(await window.VD_ACCESS.database.ref(sharedRoot+'/stops').once('value')).val()||{};
 const missing=[...new Set(r.steps.map(s=>s.stopId))].filter(id=>!sharedStops[id]&&!seedOriginal.some(s=>s.id===id));
 if(missing.length)throw Error('Pred úpravou spoločnej trasy publikuj aj '+missing.length+' jej osobných zastávok.');
 r.announcements=[];
 const saved=await window.VD_ACCESS.saveCatalogItem('routes',r,{requireExisting:true});
 sharedEditRouteId='';routeDraft=null;routeDraftDirty=false;$('routeEditor').hidden=true;$('routeBrowse').hidden=false;const i=vdSharedRoutes.findIndex(x=>x.id===id);if(i>=0)vdSharedRoutes[i]=r;renderRouteLibrary();notify('Spoločná trasa aktualizovaná (verzia '+saved.version+').');const workspace=window.VD_ACCESS?.workspace;location.assign(workspace?.type==='company'?'./viadeck-company-library.html?company='+encodeURIComponent(workspace.id):'./viadeck-admin.html#vd-admin-routes');
}
function clearSharedEditor(){sharedEditRouteId='';}
function exportStore(){return CLONE(store);}
function importStore(raw){const next=normStore(raw);if(!Array.isArray(raw?.items))throw Error('Záloha služieb má neplatný formát.');const previous=store;store=next;try{writeStore();renderServices();}catch(e){store=previous;throw e;}}
// The original route panel and the service module both update the same DOM.
// Repaint a layover synchronously after every core time update, before the
// browser gets a chance to render the wrong destination.
const originalCoreTimeUpdate=typeof updateTimeDisplays==='function'?updateTimeDisplays:null;
if(originalCoreTimeUpdate){
 updateTimeDisplays=function(...args){
  // Run before the original renderer paints: no stale manual destination can
  // flash when GPS advances or the driver taps the next-stop arrow.
  expireManualDestinationIfNeeded();
  const result=originalCoreTimeUpdate.apply(this,args);
  if(active)paintLayover();
  return result;
 };
}
window.VD071={currentRoute,renderServices,openEditor,sharedRouteEditId:()=>sharedEditRouteId,saveSharedRouteDraft,exportStore,importStore,beforeStandaloneRoute,beforeEndRoute,beforeManualStep,onRouteArrival,isWaiting,tick,canJump,arrowRouteJump,liveDestination,panelFlow,willThroughNext,clearSharedEditor};
try{createUI();restore();setInterval(()=>{if(document.visibilityState==='visible'&&active){active.routeCompleted=routeCompleted;tick();if(Date.now()%10000<1000)saveSession();}},1000);setTimeout(openHashEditor,250);}catch(e){console.error('[ViaDeck 0.8.6.0] Inicializácia služieb',e);}
})();

