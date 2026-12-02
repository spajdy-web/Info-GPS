/* ViaDeck 0.8.5 – company catalog. Company writes are allowed only for owner/planner
   by Firebase Rules. Drivers get a guarded read-only list and private-copy actions. */
(()=>{'use strict';
const api=window.VD_ACCESS,ws=api?.workspace;
if(!api?.database||ws?.type!=='company'||!/^[0-9]{6}$/.test(ws.id))return;
const pageMode=document.body.dataset.vdPage==='library';
const db=api.database,root='companies/'+ws.id+'/catalog';
const canManage=!!(api.canEditCatalog?.stops&&api.canEditCatalog?.routes&&api.canEditCatalog?.services);
const kinds={stops:'Zastávky',routes:'Trasy',services:'Služby'};
const $=id=>document.getElementById(id);
const nameOf=(x,id)=>String(x?.name||id||'Bez názvu');
const byName=(a,b)=>a.name.localeCompare(b.name,'sk');
const escapeHTML=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Do not display edit/delete controls for company stops in the ordinary stop list.
// This also eliminates the misleading client-side "delete company stop" behavior.
function guardStopList(){
 const host=$('stopsLibrary');if(!host||typeof allStops!=='function')return;
 const stopById=new Map(allStops().map(stop=>[stop.id,stop])),sharedStopIds=new Set((api.sharedStops||[]).map(stop=>stop.id));
 host.querySelectorAll('.stop-row').forEach(row=>{
  const stop=stopById.get(row.dataset.vdStopId);if(!stop||!sharedStopIds.has(stop.id))return;
  const actions=row.querySelector('.stop-row-actions');if(!actions)return;
  for(const button of [...actions.querySelectorAll('button')]){
   if(['Upraviť zastávku','Odobrať zastávku'].includes(button.title))button.remove();
  }
  if(!actions.querySelector('[data-vd-private-copy]')){
   const copy=document.createElement('button');copy.type='button';copy.className='mini-icon';copy.textContent='⧉';
   copy.dataset.vdPrivateCopy='1';copy.title='Vytvoriť osobnú kópiu firemnej zastávky';
   copy.setAttribute('aria-label','Osobná kópia: '+stop.name);
   copy.onclick=()=>{
    const clone=JSON.parse(JSON.stringify(stop));clone.id=null;
    if(Array.isArray(clone.platformDetails))clone.platformDetails=clone.platformDetails.map(p=>({...p,id:''}));
    if(typeof openStopEditor==='function'){
     openStopEditor(clone);document.querySelectorAll('#platformInputs > *').forEach(row=>{row.dataset.platformId='';});const title=$('stopDialogTitle');if(title)title.textContent='Osobná kópia zastávky';
    }
   };actions.append(copy);
  }
 });
}
const stopHost=$('stopsLibrary');if(stopHost){
 window.addEventListener('vd-stop-library-rendered',guardStopList);guardStopList();
}
// Replace the old global "Navrhnúť ako spoločnú" action in a company workspace.
// A company driver never sees it; owner/planner publish only to this company.
function guardRouteList(){
 const host=$('routeLibrary');if(!host)return;
 const shared=typeof vdSharedRoutes!=='undefined'&&Array.isArray(vdSharedRoutes)?vdSharedRoutes:[];
 const personal=typeof routes!=='undefined'&&Array.isArray(routes)?routes:[];
 const sharedById=new Map(shared.map(r=>[r.id,r])),personalById=new Map(personal.map(r=>[r.id,r])),sharedIds=new Set(sharedById.keys());
 host.querySelectorAll('.route-card').forEach(card=>{
  const source=card.dataset.vdRouteShared==='1'?sharedById:personalById,r=source.get(card.dataset.vdRouteId);if(!r)return;const actions=card.querySelector('.route-card-actions');if(!actions)return;
  for(const button of [...actions.querySelectorAll('button')])if(button.textContent.includes('Navrhnúť ako spoločnú'))button.remove();
  if(canManage&&!sharedIds.has(r.id)&&!actions.querySelector('[data-vd-publish-company]')){
   const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent='Publikovať firme';b.dataset.vdPublishCompany='1';
   b.onclick=()=>{if(window.VD_COMPANY_CATALOG?.publish)void window.VD_COMPANY_CATALOG.publish('routes',r).catch(e=>alert('Firemné publikovanie: '+e.message));};actions.append(b);
  }
 });
}
const routeHost=$('routeLibrary');if(routeHost){
 window.addEventListener('vd-route-library-rendered',guardRouteList);guardRouteList();
}
// A remaining legacy call must never send a company journey into the global proposal inbox.
api.proposeRoute=async(route)=>{if(!canManage)throw Error('Vodič nemôže publikovať firemné trasy. Môže si vytvoriť osobnú kópiu.');return window.VD_COMPANY_CATALOG.publish('routes',route);};
if(!canManage){
 if(pageMode){const host=document.getElementById('vd-workspace-main'),panel=document.createElement('section');panel.className='card';panel.innerHTML='<div class="eyebrow">VIADECK · FIREMNÝ KATALÓG</div><h2>'+escapeHTML(ws.name)+'</h2><p class="muted">Zverejnené položky firmy sú dostupné na čítanie. Úpravy môže vykonávať vlastník alebo plánovač.</p><div class="actions" id="vdcatReadTabs"></div><div id="vdcatReadList" class="company-list"></div>';host.append(panel);let current='stops';const names={stops:'Zastávky',routes:'Trasy',services:'Služby'},data={stops:api.sharedStops||[],routes:api.sharedRoutes||[],services:api.sharedServices||[]};const tabs=panel.querySelector('#vdcatReadTabs'),list=panel.querySelector('#vdcatReadList');const draw=()=>{tabs.replaceChildren();for(const [kind,title] of Object.entries(names)){const b=document.createElement('button');b.type='button';b.textContent=title+' ('+data[kind].length+')';if(kind===current)b.className='primary';b.onclick=()=>{current=kind;draw();};tabs.append(b);}list.replaceChildren();const sorted=data[current].slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'sk'));for(const item of sorted){const row=document.createElement('article');row.className='company';const title=document.createElement('div');title.className='title';title.textContent=item.name||item.id;const detail=document.createElement('div');detail.className='detail';detail.textContent=current==='routes'?(item.steps?.length||0)+' zastávok':current==='services'?(item.items?.length||0)+' trás':'ID '+item.id;row.append(title,detail);list.append(row);}if(!sorted.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='V tejto časti zatiaľ nie sú zverejnené položky.';list.append(empty);}};draw();}
 return; // Drivers/dispatchers can read and copy, but never manage the company catalog.
}

const css=document.createElement('style');css.textContent=`
/* Catalog is a SIBLING of #vdco, not a descendant. This prevents inherited
   selectors from turning its interior into a second owner sidebar layout. */
#vdcat{position:fixed;top:0;right:0;bottom:0;left:0;z-index:3100;overflow:auto;background:radial-gradient(ellipse at 92% -12%,#11394b 0,transparent 58%),#081823;color:#f0fbff;font:14px/1.48 system-ui,sans-serif;overscroll-behavior:contain}
#vdcat.has-owner-sidebar{left:235px}
#vdcat:not([hidden]){display:block}
#vdcat[hidden]{display:none!important}
#vdcat *{box-sizing:border-box}#vdcat .shell{display:block!important;grid-template-columns:none!important;min-height:0!important;width:100%;max-width:1270px;margin:0 auto;padding:clamp(16px,2.4vw,36px)}
#vdcat .heading{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:19px;padding-bottom:14px;border-bottom:1px solid #294c5b}
#vdcat .eyebrow{font-size:11px;color:#8ce4f7;letter-spacing:.13em;font-weight:800}
#vdcat h1{font-size:clamp(20px,2vw,26px);margin:3px 0 5px}#vdcat h2{font-size:17px;margin:0 0 12px}
#vdcat button{cursor:pointer;background:#173f55;border:1px solid #47758b;color:#effaff;border-radius:9px;padding:9px 13px;font:650 13px system-ui;min-height:38px}
#vdcat button.primary{background:#087eab;border-color:#51c6e7}#vdcat button.danger{border-color:#b77382;background:#54242e;color:#ffe1e6}
#vdcat button:disabled{opacity:.5;cursor:default}#vdcat .tabs{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0 20px;position:static;top:auto;background:transparent;padding:0;z-index:auto}
#vdcat .tabs button.selected{border-color:#6fe0cc;background:#0b4d51;color:#b9ffed}
#vdcat .grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:start;gap:18px;min-width:0;width:100%;max-width:100%}
#vdcat .card{background:#102b3b;border:1px solid #386174;border-radius:15px;padding:clamp(14px,1.7vw,22px);min-width:0;width:100%;margin:0;box-shadow:0 10px 24px #0001}
#vdcat .muted{color:#a7c7d8;font-size:12px}#vdcat input{background:#071d2b;color:#f3fcff;border:1px solid #487e95;border-radius:10px;padding:11px;width:100%;margin:7px 0 13px}
#vdcat .item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #2b5062;flex-wrap:wrap;min-width:0}
#vdcat .item:last-child{border-bottom:0}#vdcat .item strong{display:block;overflow-wrap:anywhere}#vdcat .actions{display:flex;gap:7px;flex-wrap:wrap}
#vdcat .status{display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border:1px solid #386878;border-radius:999px;background:#0c2937;color:#9be2d6;white-space:normal;max-width:min(100%,360px);font-size:11px;line-height:1.35;overflow-wrap:anywhere}#vdcat .status::before{content:"";width:7px;height:7px;border-radius:50%;background:#76d9b8;flex:none}#vdcat .status.error{border-color:#9c5162;color:#ffc2cb;background:#39212b}#vdcat .status.error::before{background:#ff8190}#vdcat .heading-tools{display:flex;align-items:flex-end;flex-direction:column;gap:9px;min-width:0}#vdcat .heading-tools .actions{justify-content:flex-end}
#vdcat .empty{color:#9dbecd;padding:13px;border:1px dashed #42677b;border-radius:10px}
@media(max-width:1050px){#vdcat .grid{grid-template-columns:1fr!important}}@media(max-width:850px){#vdcat{left:0;top:0}#vdcat .shell{padding:14px}#vdcat .heading-tools{align-items:flex-start}#vdcat .heading-tools .actions{justify-content:flex-start}}
`;document.head.append(css);
const modal=document.createElement('section');modal.id='vdcat';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-label','Firemná knižnica');
modal.innerHTML=`<div class="shell"><div class="heading"><div><div class="eyebrow">VIADECK · FIREMNÝ KATALÓG</div><h1 id="vdcatHeading"></h1><p class="muted">Úpravy sa týkajú iba zvolenej spoločnosti. Vodiči vidia zverejnené položky, ale nesmú ich upravovať ani mazať.</p></div><div class="heading-tools"><div id="vdcatStatus" class="status" role="status" aria-live="polite">Načítavam…</div><div class="actions"><button id="vdcatRefresh">Obnoviť</button></div></div></div><div class="tabs" id="vdcatTabs"></div><div class="grid"><div class="card"><h2 id="vdcatPublishedTitle">Firemné položky</h2><input id="vdcatPublishedFilter" type="search" placeholder="Hľadať vo firme…"><div id="vdcatPublished"></div></div><div class="card"><h2 id="vdcatPersonalTitle">Publikovať moje položky</h2><p class="muted">Publikovaním vznikne nezávislá firemná kópia. Pri trasách a službách sa podľa potreby zverejnia aj chýbajúce zastávky a podkladové trasy.</p><input id="vdcatPersonalFilter" type="search" placeholder="Hľadať v mojich údajoch…"><div id="vdcatPersonal"></div></div></div></div>`;
const pageHost=pageMode?document.getElementById('vd-workspace-main'):null;(pageHost||document.body).append(modal);
const el=id=>modal.querySelector('#'+id);let kind='stops',records={stops:{},routes:{},services:{}},busy=false;
const status=(msg,err=false)=>{const x=el('vdcatStatus');x.textContent=msg;x.classList.toggle('error',!!err);x.title=msg;};
function entry(tag,text,className){const x=document.createElement(tag);x.textContent=text;if(className)x.className=className;return x;}
function button(text,callback,cls=''){const b=entry('button',text,cls);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await callback();}catch(e){status(String(e?.message||e),true);}finally{b.disabled=false;}};return b;}
function localItems(k){try{
 if(!pageMode){if(k==='stops')return (typeof customStops!=='undefined'&&Array.isArray(customStops)?customStops:[]).filter(s=>s?.id);if(k==='routes')return (typeof routes!=='undefined'&&Array.isArray(routes)?routes:[]).filter(r=>r?.id);const store=window.VD071?.exportStore?.();return Array.isArray(store?.items)?store.items.filter(s=>s?.id):[];}
 const localKey='vd081:'+api.uid+':company:'+ws.id+':'+({stops:'gps-info-v02-stops',routes:'gps-info-v05-routes',services:'gps-info-v071-services'}[k]);
 const saved=JSON.parse(localStorage.getItem(localKey)||(k==='services'?'{}':'[]'));
 if(k==='services')return Array.isArray(saved?.items)?saved.items.filter(x=>x?.id):[];
 return Array.isArray(saved)?saved.filter(x=>x?.id):[];
 }catch{return [];}}
function decoded(r){try{return JSON.parse(r.json);}catch{return null;}}
function editUrl(k,id){const u=new URL('./index.html',location.href);u.searchParams.set('workspace',ws.id);u.hash=k==='stops'?'vd-shared-edit='+encodeURIComponent(id):'vd-shared-'+(k==='services'?'service':'route')+'-edit='+encodeURIComponent(id);return u.href;}
async function reload(){if(busy)return;busy=true;try{
 const s=await db.ref(root).once('value');records=s.val()||{};for(const k of Object.keys(kinds))records[k]||={};render();status('Firemné údaje sú načítané.');
 }catch(e){status('Načítanie zlyhalo: '+e.message,true);}finally{busy=false;}}
function currentDependencies(k,id){const uses=[];
 for(const [routeId,rec] of Object.entries(records.routes||{})){
  const route=decoded(rec);if(!route)continue;
  if(k==='stops'&&route.steps?.some(e=>e.stopId===id))uses.push('trasa '+nameOf(route,routeId));
 }
 for(const [serviceId,rec] of Object.entries(records.services||{})){
  const service=decoded(rec);if(!service)continue;
  if(k==='routes'&&service.items?.some(e=>e.routeId===id||e.routeSnapshot?.id===id))uses.push('služba '+nameOf(service,serviceId));
  if(k==='stops'&&service.items?.some(e=>e.routeSnapshot?.steps?.some(s=>s.stopId===id)))uses.push('služba '+nameOf(service,serviceId));
 }return uses;
}
async function deleteItem(k,id,item){if(!api.canEditCatalog?.[k])throw Error('Nemáš právo mazať firemné údaje.');
 const dep=currentDependencies(k,id);if(dep.length)throw Error('Položku nemožno zmazať, používa ju: '+dep.slice(0,4).join(', ')+'. Najskôr uprav nadväzné firemné záznamy.');
 if(!confirm('Natrvalo zmazať FIREMNÚ '+kinds[k].toLowerCase().slice(0,-1)+' „'+nameOf(item,id)+'“ zo spoločnosti '+ws.name+'?\nSúkromné kópie zostanú nedotknuté.'))return;
 const path=root+'/'+k+'/'+id;await db.ref(path).remove();await reload();status('Firemná položka bola zmazaná. Ostatní uvidia zmenu po obnovení ViaDecku.');
}
async function ensureStop(id){if(records.stops?.[id])return;const stop=(typeof findStop==='function'?findStop(id):null)||localItems('stops').find(x=>x.id===id);if(!stop)throw Error('Chýba zastávka '+id+' potrebná pre publikovanie.');await api.publishCompany('stops',stop);records.stops[id]={json:JSON.stringify(stop),version:1};}
async function publish(k,value){if(!api.canEditCatalog?.[k])throw Error('Nemáš právo publikovať.');
 const item=JSON.parse(JSON.stringify(value));const label=nameOf(item,item.id);
 const depStops=new Set(),depRoutes=new Map();
 if(k==='routes'){for(const step of item.steps||[])depStops.add(step.stopId);item.announcements=[];}
 if(k==='services'){for(const entry of item.items||[]){const snap=entry.routeSnapshot;if(!snap?.id)continue;snap.announcements=[];depRoutes.set(snap.id,snap);for(const step of snap.steps||[])depStops.add(step.stopId);}}
 const newStops=[...depStops].filter(id=>!records.stops?.[id]);
 const newRoutes=[...depRoutes.values()].filter(r=>!records.routes?.[r.id]);
 const detail=(newStops.length?' + '+newStops.length+' zastávok':'')+(newRoutes.length?' + '+newRoutes.length+' trás':'');
 if(!confirm('Publikovať „'+label+'“ iba členom spoločnosti '+ws.name+'?'+detail+'\nVzniknú samostatné firemné kópie. Osobné hlasové hlásenia sa nezverejnia.'))return;
 status('Publikujem…');
 for(const stopId of newStops)await ensureStop(stopId);
 for(const route of newRoutes){await api.publishCompany('routes',route);records.routes[route.id]={json:JSON.stringify(route),version:1};}
 await api.publishCompany(k,item);await reload();status('Publikované vo firme '+ws.name+'. Zmeny sa načítajú po obnovení ViaDecku.');
}
function render(){el('vdcatHeading').textContent=ws.name+' · '+ws.id;
 el('vdcatTabs').replaceChildren();for(const [k,name] of Object.entries(kinds)){
 const b=button(name+' ('+Object.keys(records[k]||{}).length+')',()=>{kind=k;render();},k===kind?'selected':'');el('vdcatTabs').append(b);}
 el('vdcatPublishedTitle').textContent='Firemné '+kinds[kind].toLowerCase();el('vdcatPersonalTitle').textContent='Moje '+kinds[kind].toLowerCase()+' · publikovať firme';
 const pf=el('vdcatPublishedFilter').value.toLocaleLowerCase('sk').trim(),lf=el('vdcatPersonalFilter').value.toLocaleLowerCase('sk').trim();
 const published=el('vdcatPublished');published.replaceChildren();let visible=0;
 for(const [id,rec] of Object.entries(records[kind]||{})){
  const item=decoded(rec);if(!item)continue;const caption=nameOf(item,id);if(pf&&!caption.toLocaleLowerCase('sk').includes(pf)&&!id.toLocaleLowerCase('sk').includes(pf))continue;
  const row=entry('div','','item'),text=entry('div');text.append(entry('strong',caption),entry('small','ID '+id,'muted'));
  const actions=entry('div','','actions');actions.append(button('Upraviť',()=>{location.assign(editUrl(kind,id));}),button('Zmazať',()=>deleteItem(kind,id,item),'danger'));
  row.append(text,actions);published.append(row);visible++;
 }
 if(!visible)published.append(entry('div','Žiadne firemné záznamy.','empty'));
 const local=el('vdcatPersonal');local.replaceChildren();visible=0;
 for(const item of localItems(kind).slice().sort((a,b)=>nameOf(a,a.id).localeCompare(nameOf(b,b.id),'sk'))){
  if(lf&&!nameOf(item,item.id).toLocaleLowerCase('sk').includes(lf))continue;
  const row=entry('div','','item');row.append(entry('strong',nameOf(item,item.id)),button('Publikovať firme',()=>publish(kind,item),'primary'));local.append(row);visible++;
 }
 if(!visible)local.append(entry('div','Žiadne vlastné položky. Najprv ich vytvor vo ViaDecku.','empty'));
}
el('vdcatRefresh').onclick=reload;

el('vdcatPublishedFilter').oninput=render;el('vdcatPersonalFilter').oninput=render;
// IMPORTANT: Keep this component outside #vdco. It is an independent page surface
// covering only the content pane on desktop, so the existing owner sidebar stays visible.
// Never append or move #vdcat into the owner subtree after Firebase loads.
function attach(){return ws?.type==='company';}
function show(){if(!attach())return;modal.classList.toggle('page-mode',pageMode);modal.classList.toggle('has-owner-sidebar',!pageMode&&!!document.getElementById('vdco'));modal.hidden=false;void reload();}
function hide(){modal.hidden=true;}
window.VD_COMPANY_CATALOG={open:show,close:hide,reload,publish,attach};
window.dispatchEvent(new Event('vd-company-catalog-ready'));
if(pageMode||new URLSearchParams(location.search).get('catalog')==='1')setTimeout(show,200);
})();

