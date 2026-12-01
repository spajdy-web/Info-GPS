/* ViaDeck 0.8.5 – Owner workspace management, components, member lifecycle. */
(()=>{'use strict';
const api=window.VD_ACCESS,ws=api?.workspace;
if(ws?.type!=='company'||!(ws.role==='owner'||ws.roles?.includes('owner'))||!api?.database)return;
if(new URLSearchParams(location.search).get('manageCompany')!=='1')return;
const db=api.database,uid=api.uid,cid=ws.id;
const css=document.createElement('style');css.textContent=`
#vdco{position:fixed;inset:0;z-index:2900;background:#071722;color:#edfbff;overflow:auto;font:14px/1.5 system-ui,sans-serif}
#vdco *{box-sizing:border-box}#vdco > .shell{min-height:100dvh;display:grid;grid-template-columns:235px minmax(0,1fr)}
#vdco aside{background:#0b2838;border-right:1px solid #33586d;padding:22px 14px;display:flex;flex-direction:column;gap:12px}
#vdco h1{font-size:20px;margin:6px 0 1px;overflow-wrap:anywhere}#vdco h2{font-size:19px;margin:0 0 9px}#vdco h3{font-size:16px;margin:8px 0}
#vdco .eyebrow{font-size:10px;letter-spacing:.13em;font-weight:800;color:#82ddeb}
#vdco .nav{display:grid;gap:7px;margin-top:12px}#vdco button,#vdco a.button{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;border:1px solid #4f859a;background:#184059;color:#f0fbff;padding:10px 12px;border-radius:9px;min-height:39px;font:650 13px system-ui;cursor:pointer}
#vdco .nav button,#vdco .nav a{width:100%;justify-content:flex-start;background:#112f40}
#vdco button.primary{background:#117ba5;border-color:#4bc4e3}#vdco button:disabled{opacity:.55}
#vdco .content{padding:25px;max-width:1220px;width:100%;margin:auto}#vdco [hidden]{display:none!important}#vdco .toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}
#vdco .card{border:1px solid #335b6d;background:#112c3b;border-radius:15px;padding:17px;margin:12px 0}#vdco .muted{color:#a7c7d6;font-size:12px}
#vdco .topline{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}#vdco .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}#vdco .stat{background:#0a2331;border:1px solid #335b6b;padding:15px;border-radius:11px}
#vdco .stat strong{display:block;font-size:21px;color:#8bebf9}#vdco .search{display:flex;gap:9px;margin:12px 0}#vdco input,#vdco select{background:#071d2b;color:#effaff;border:1px solid #4b7e91;border-radius:9px;min-height:41px;padding:10px;font:inherit;width:100%;min-width:0}
#vdco .member{padding:12px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#092332;border:1px solid #315267;border-radius:10px;margin:8px 0}#vdco .member .small{font-size:11px;color:#acd0df}
#vdco .member select{min-width:133px;width:auto}#vdco details>summary{cursor:pointer;font-weight:760}#vdco .actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#vdco .error{color:#ffbdc3}#vdco .good{color:#a3f5cb}
#vdco dialog{color:#effaff;border:1px solid #5b93a5;background:#0d2939;border-radius:14px;padding:22px;width:min(94vw,480px)}#vdco dialog::backdrop{background:#000c}#vdco dialog label{display:block;margin:10px 0;font-weight:650;font-size:12px}#vdco .link{font-size:12px;overflow-wrap:anywhere}
@media(max-width:850px){#vdco > .shell{display:block}#vdco aside{border-right:0;border-bottom:1px solid #3c6175;padding:13px}#vdco aside .nav{display:flex;flex-wrap:wrap;margin-top:3px}#vdco aside .nav>*{width:auto;flex:1 1 125px}#vdco .content{padding:13px}#vdco .stats{grid-template-columns:repeat(3,1fr)}}
@media(max-width:500px){#vdco .stats{grid-template-columns:1fr}#vdco .search{flex-direction:column}#vdco .member{align-items:flex-start}#vdco .member select{width:100%}}
`;document.head.append(css);
const root=document.createElement('section');root.id='vdco';root.setAttribute('aria-label','Správa spoločnosti');
root.innerHTML=`<div class="shell"><aside><div><div class="eyebrow">VIADECK · COMPANY OWNER</div><h1 id="vdcoName"></h1><div class="muted" id="vdcoId"></div></div><div class="nav"><button type="button" id="vdcoBack">← ViaDeck</button><button type="button" id="vdcoCatalogNav">Firemná knižnica</button><button type="button" id="vdcoTopMembers">Členovia</button><a class="button" id="vdcoPlanner">Plánovač</a><a class="button" id="vdcoDispatch">Dispečing</a></div><div class="muted">Práva vlastníka platia iba v tejto spoločnosti. Vodič nemôže upravovať firemné zastávky, trasy ani služby.</div></aside><div class="content"><section id="vdcoMain"><div class="toolbar"><div><div class="eyebrow">SPRÁVA SPOLOČNOSTI</div><h2 id="vdcoHeading"></h2></div><div class="actions"><button class="primary" id="vdcoInviteOpen">＋ Pridať osobu</button><button id="vdcoImportOpen">Importovať osobu</button><button id="vdcoRefresh">Obnoviť</button></div></div><div class="card muted" id="vdcoLimitInfo">Načítavam limit členov…</div><details class="card" id="vdcoMembersPanel" open><summary>Členovia spoločnosti <span id="vdcoMemberCount"></span></summary><div class="search"><input id="vdcoMemberSearch" type="search" placeholder="Meno / e-mail / číslo vodiča / UID…"><select id="vdcoRole"><option value="">Všetky roly</option><option value="owner">Vlastníci</option><option value="driver">Vodiči</option><option value="planner">Plánovači</option><option value="dispatcher">Dispečeri</option></select></div><div id="vdcoMembers"></div></details><details class="card" id="vdcoArchivedPanel"><summary>Archív osôb <span id="vdcoArchivedCount">0</span></summary><div id="vdcoArchivedMembers"></div></details><div id="vdcoStatus" class="muted" role="status">Načítavam…</div></section></div></div>
<dialog id="vdcoInviteDialog"><form id="vdcoInviteForm"><h2>Pridať osobu</h2><label>Google e-mail<input id="vdcoInviteEmail" type="email" maxlength="180" required placeholder="vodic@gmail.com"></label><label>Rola<select id="vdcoInviteRole"><option value="driver">Vodič</option><option value="planner">Plánovač</option><option value="dispatcher">Dispečer</option><option value="owner">Vlastník</option></select></label><p class="muted">Pozvánka platí 7 dní. ViaDeck e-mail automaticky neposiela.</p><div class="actions"><button type="submit" class="primary">Vytvoriť pozvánku</button><button type="button" id="vdcoCancel">Zrušiť</button></div><div id="vdcoInviteResult" class="link"></div></form></dialog>
<dialog id="vdcoImportDialog"><form id="vdcoImportForm"><h2>Importovať osobu</h2><p class="muted">Import vytvorí novú sedemdňovú pozvánku, nie ďalší účet bez Google prihlásenia.</p><label>Archív osoby (.json)<input id="vdcoImportFile" type="file" accept=".json,application/json" required></label><div class="actions"><button class="primary" type="submit">Načítať a pozvať</button><button id="vdcoImportCancel" type="button">Zrušiť</button></div><div id="vdcoImportResult" class="link"></div></form></dialog>`;
const $=id=>root.querySelector('#'+id);document.body.append(root);
$('vdcoName').textContent=ws.name;$('vdcoId').textContent='ID '+cid;$('vdcoHeading').textContent=ws.name;
$('vdcoPlanner').href='./viadeck-planner.html?company='+encodeURIComponent(cid);
$('vdcoDispatch').href='./viadeck-dispatch.html?company='+encodeURIComponent(cid);
function report(s,bad=false){$('vdcoStatus').textContent=s;$('vdcoStatus').className=bad?'error':'good';}
function label(r){return {owner:'Vlastník',driver:'Vodič',planner:'Plánovač',dispatcher:'Dispečer'}[r]||r;}
let memberCache={};
function tools(){if(!window.VD_MEMBER_TOOLS)throw Error('Modul správy členov sa nenačítal. Obnov stránku.');return window.VD_MEMBER_TOOLS;}
let memberLimit=5;
function drawMembers(){const host=$('vdcoMembers');host.replaceChildren();let visible=0;const f=$('vdcoMemberSearch').value.toLocaleLowerCase('sk').trim(),role=$('vdcoRole').value;
 const activeOwners=Object.values(memberCache).filter(m=>m.status==='active'&&(m.role==='owner'||m.roles?.includes('owner'))).length;
 for(const [memberUid,m] of Object.entries(memberCache)){
  if(role&&m.role!==role&&!m.roles?.includes(role))continue;if(f&&![(m.displayName||''),(m.email||''),(m.driverNumber||''),memberUid].join(' ').toLocaleLowerCase('sk').includes(f))continue;
  const item=document.createElement('div');item.className='member';const side=document.createElement('div'),strong=document.createElement('strong');strong.textContent=m.displayName||m.email||memberUid;
  const sm=document.createElement('div');sm.className='small';sm.textContent=(m.email||'')+' · '+label(m.role)+' · '+(m.status==='active'?'Aktívny':'Pozastavený')+' · ID vodiča '+(m.driverNumber||'nepridelené');side.append(strong,sm);item.append(side);
  const controls=document.createElement('div');controls.className='actions';const sel=document.createElement('select');sel.setAttribute('aria-label','Rola '+(m.email||memberUid));for(const [v,t] of Object.entries({owner:'Vlastník',driver:'Vodič',planner:'Plánovač',dispatcher:'Dispečer'}))sel.add(new Option(t,v));sel.value=m.role||'driver';sel.disabled=(m.role==='owner'&&activeOwners<=1)||(memberUid===uid&&m.role==='owner');
  sel.onchange=async()=>{if(!confirm('Zmeniť rolu?')){sel.value=m.role;return;}try{await db.ref('companies/'+cid+'/members/'+memberUid+'/role').set(sel.value);await refresh();}catch(e){report('Zmena roly zlyhala: '+e.message,true);sel.value=m.role;}};
  const state=document.createElement('select');state.setAttribute('aria-label','Stav '+(m.email||memberUid));for(const [v,t] of [['active','Aktívny'],['suspended','Pozastavený']])state.add(new Option(t,v));state.value=m.status;state.disabled=(m.role==='owner'&&activeOwners<=1)||(memberUid===uid&&m.role==='owner');state.onchange=async()=>{if(!confirm('Zmeniť stav člena?')){state.value=m.status;return;}try{await db.ref('companies/'+cid+'/members/'+memberUid+'/status').set(state.value);await refresh();}catch(e){report('Zmena stavu zlyhala: '+e.message,true);state.value=m.status;}};
  controls.append(sel,state);
  const act=(name,cb)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=async()=>{b.disabled=true;try{await cb();}catch(e){report('Člen: '+e.message,true);}finally{b.disabled=false;}};controls.append(b);};
  if(!m.driverNumber&&m.status==='active')act('GenID',async()=>{const code=await tools().genId(db,cid,memberUid,uid);report('Pridelené ID vodiča '+code);await refresh();});
  act('Export JSON',()=>tools().exportMember(memberUid,m));
  if(!(m.role==='owner'&&activeOwners<=1)){
   act('Archivovať',async()=>{if(!confirm('Archivovať '+(m.displayName||m.email)+'? Odoberie sa firemný prístup, ID sa uvoľní.'))return;await tools().archive(db,cid,memberUid,uid);await refresh();});
   act('Zmazať',async()=>{if(!confirm('NATRVALO zmazať člena '+(m.displayName||m.email)+' z firmy?'))return;await tools().remove(db,cid,memberUid);await refresh();});
  }
  item.append(controls);host.append(item);visible++;
 }
 $('vdcoMemberCount').textContent='('+Object.keys(memberCache).length+' / '+memberLimit+')';if(!visible){const p=document.createElement('p');p.className='muted';p.textContent='Žiadni členovia nevyhovujú filtru.';host.append(p);}
}
async function refresh(){try{const [member,meta,auth,archived]=await Promise.all([db.ref('companies/'+cid+'/members').once('value'),db.ref('companies/'+cid+'/meta').once('value'),db.ref('companies/'+cid+'/members/'+uid).once('value'),db.ref('companies/'+cid+'/archivedMembers').once('value')]);
 if(auth.val()?.role!=='owner'||auth.val()?.status!=='active')throw Error('Už nemáš oprávnenie vlastníka.');memberCache=member.val()||{};const lim=Number(meta.val()?.memberLimit);memberLimit=Number.isInteger(lim)&&lim>=1?lim:5;
 $('vdcoLimitInfo').textContent='Počet členov: '+Object.keys(memberCache).length+' / '+memberLimit+' · Limit nastavuje Superadmin. Archivovaní členovia nezaberajú miesto.';
 drawMembers();const archivedData=archived.val()||{};$('vdcoArchivedCount').textContent='('+Object.keys(archivedData).length+')';const host=$('vdcoArchivedMembers');host.replaceChildren();
 for(const [oldUid,record] of Object.entries(archivedData)){const m=record.member||{};const row=document.createElement('div');row.className='member';const text=document.createElement('div');text.textContent=(m.displayName||m.email||oldUid)+' · '+label(m.role);const actions=document.createElement('div');actions.className='actions';
 const exp=document.createElement('button');exp.textContent='Exportovať';exp.onclick=()=>tools().exportMember(oldUid,m);const del=document.createElement('button');del.textContent='Zmazať archív';del.onclick=async()=>{if(!confirm('Natrvalo vymazať archivovanú osobu?'))return;try{await tools().remove(db,cid,oldUid);await refresh();}catch(e){report(e.message,true);}};actions.append(exp,del);row.append(text,actions);host.append(row);}
 if(!Object.keys(archivedData).length){const p=document.createElement('p');p.className='muted';p.textContent='Zatiaľ bez archivovaných osôb.';host.append(p);}report('Údaje spoločnosti boli načítané.');}catch(e){report(e.message||String(e),true);}}
$('vdcoMemberSearch').oninput=drawMembers;$('vdcoRole').onchange=drawMembers;$('vdcoRefresh').onclick=refresh;
$('vdcoCatalogNav').onclick=()=>{if(window.VD_COMPANY_CATALOG?.open)window.VD_COMPANY_CATALOG.open();else report('Knižnica sa ešte nenačítala.',true);};
$('vdcoTopMembers').onclick=()=>{window.VD_COMPANY_CATALOG?.close?.();$('vdcoMain').hidden=false;$('vdcoMembersPanel').open=true;};
$('vdcoBack').onclick=()=>{const u=new URL(location.href);u.searchParams.delete('manageCompany');history.replaceState(null,'',u.href);root.remove();};
$('vdcoInviteOpen').onclick=()=>{$('vdcoInviteResult').replaceChildren();$('vdcoInviteDialog').showModal();};
$('vdcoImportOpen').onclick=()=>{$('vdcoImportResult').replaceChildren();$('vdcoImportDialog').showModal();};
$('vdcoImportCancel').onclick=()=>$('vdcoImportDialog').close();
function showInvitation(host,id){const u=tools().inviteUrl(cid,id);host.replaceChildren();const input=document.createElement('input');input.value=u;input.readOnly=true;host.append(input);const copy=document.createElement('button');copy.type='button';copy.textContent='Kopírovať pozvánku';copy.onclick=()=>navigator.clipboard.writeText(u);host.append(copy);}
$('vdcoImportForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const a=await tools().readArchive($('vdcoImportFile').files?.[0]);const id=await tools().invite(db,cid,uid,a.email,a.role);showInvitation($('vdcoImportResult'),id);report('Pozvánka osoby '+a.email+' bola vytvorená.');}catch(err){report('Import osoby: '+err.message,true);}finally{b.disabled=false;}};
$('vdcoCancel').onclick=()=>$('vdcoInviteDialog').close();
function token(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');}
$('vdcoInviteForm').onsubmit=async e=>{e.preventDefault();const submit=e.submitter;submit.disabled=true;try{
 const email=$('vdcoInviteEmail').value.trim().toLowerCase(),role=$('vdcoInviteRole').value;
 const id=await tools().invite(db,cid,uid,email,role);showInvitation($('vdcoInviteResult'),id);report('Pozvánka pre '+email+' vytvorená. Platí 7 dní.');
 }catch(err){report('Pozvánka zlyhala. '+err.message,true);}finally{submit.disabled=false;}};
// Load shared member lifecycle actions; no extra header controls.
const helper=document.createElement('script');helper.src='./viadeck-members.js?v=0.8.5.3';helper.onerror=()=>report('Nepodarilo sa načítať modul správy členov.',true);document.body.append(helper);
function openDefaultCatalog(){if(window.VD_COMPANY_CATALOG?.open)window.VD_COMPANY_CATALOG.open();}
window.addEventListener('vd-company-catalog-ready',openDefaultCatalog,{once:true});
void refresh();setTimeout(openDefaultCatalog,200);
})();
