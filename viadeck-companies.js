/* ViaDeck 0.8.5 – one Companies directory, Superadmin member tools and limits. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const ROLE=window.VD_MEMBER_TOOLS.roles;
const KINDS=['stops','routes','services'];
const SEVEN=7*24*60*60*1000;
const S={db:null,auth:null,user:null,superadmin:false,all:{},memberships:[],managed:null,manageMode:'',invitation:null,ownerCid:'',busy:false};
const ref=p=>S.db.ref(p);
const div=(tag,txt='',cls='')=>{let e=document.createElement(tag);if(cls)e.className=cls;e.textContent=txt;return e;};
const validEmail=x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)&&x.length<=180;
const validId=x=>/^[0-9]{6}$/.test(x);
const firebaseTime=()=>firebase.database.ServerValue.TIMESTAMP;
const uidRole=m=>manageTools().memberRoleLabel(m);
const memberIsOwner=m=>m?.status==='active'&&manageTools().isOwner(m);
const memberHasRole=(m,r)=>manageTools().hasRole(m,r);
const normalEmail=e=>String(e||'').trim().toLowerCase();
function status(t,type=''){const e=$('status');e.textContent=t;e.className='notice'+(type?' '+type:'');}
function indicator(state,msg){$('authDot').className='online-dot '+state;$('signedUser').title=msg;$('signedUser').setAttribute('aria-label',msg);}
function error(e){let s=String(e?.message||e);status('Chyba: '+s,'error');indicator('error','Chyba: '+s);}
function action(label,fn,cls='secondary'){const b=div('button',label,cls);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){error(e);}finally{b.disabled=false;}};return b;}
function openDialog(id){const e=$(id);if(!e.open)e.showModal();}
function closeDialog(id){const e=$(id);if(e.open)e.close();}
function runForm(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const btn=e.submitter;if(btn)btn.disabled=true;try{await fn();}catch(err){error(err);}finally{if(btn)btn.disabled=false;}});}
function token(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');}
function six(){const b=new Uint32Array(1);crypto.getRandomValues(b);return String(100000+b[0]%900000);}
function dayStamp(ms){return Number.isFinite(ms)?new Date(ms).toLocaleString('sk-SK',{dateStyle:'short',timeStyle:'short'}):'—';}
function pill(t,cls=''){return div('span',t,'pill'+(cls?' '+cls:''));}
function safeData(v,max=9000000){const s=JSON.stringify(v);if(s.length>max)throw Error('Záznam je príliš veľký.');return s;}
function download(name,obj){const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=div('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
async function load(url){await new Promise((ok,no)=>{const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>no(Error('Nenačítal sa '+url));document.head.append(s);});}
async function setup(){await load('./viadeck-live-config.js');for(const file of ['firebase-app-compat.js','firebase-auth-compat.js','firebase-database-compat.js'])await load('https://www.gstatic.com/firebasejs/10.14.1/'+file);const cfg=window.VIADECK_LIVE_CONFIG;if(!cfg?.databaseURL)throw Error('Chýba konfigurácia Firebase.');const app=firebase.apps.find(x=>x.name==='ViaDeckDriver')||firebase.initializeApp(cfg,'ViaDeckDriver');S.db=firebase.database(app);S.auth=firebase.auth(app);S.auth.onAuthStateChanged(u=>{void onUser(u).catch(error);});}
async function onUser(u){S.user=u;S.superadmin=false;S.managed=null;$('hub').hidden=true;$('authbox').hidden=!!u;$('joinbox').hidden=true;$('signedEmail').textContent=u?.email||'Neprihlásený';$('openCreate').hidden=true;$('importOpen').hidden=true;if(!u){indicator('error','Účet nie je prihlásený');status('Prihlás sa overeným Google účtom.');return;}
 if(!u.emailVerified||!u.providerData?.some(p=>p.providerId==='google.com')){indicator('error','Vyžaduje sa overený Google účet');status('Účet nie je overený cez Google.','error');return;}
 indicator('checking','Kontrola oprávnení prebieha');const v=await ref('owners/'+u.uid).once('value');S.superadmin=v.val()===true;
 $('openCreate').hidden=!S.superadmin;$('importOpen').hidden=!S.superadmin;$('allSection').hidden=!S.superadmin;
 await refresh();$('hub').hidden=false;indicator('ok','Google účet overený. '+(S.superadmin?'Oprávnenie Superadmin je aktívne.':'Firemné členstvá sa kontrolujú samostatne.'));
 const join=location.hash.match(/^#join=([0-9]{6})\.([0-9a-f]{32})$/);if(join)await displayInvitation(join[1],join[2]);
 const superadminCid=new URLSearchParams(location.search).get('superadmin');if(superadminCid&&!join){if(!validId(superadminCid))throw Error('Neplatné ID spoločnosti.');if(!S.superadmin)throw Error('Nad-správa je dostupná iba Superadminovi.');await showManage(superadminCid,'superadmin');}
}
async function refresh(){if(!S.user||S.busy)return;S.busy=true;try{
 const indexes=(await ref('userCompanies/'+S.user.uid).once('value')).val()||{};
 let all={};if(S.superadmin){all=(await ref('companies').once('value')).val()||{};}
 S.all=all;
 const ids=new Set(Object.keys(indexes).filter(validId));
 // The membership is the source of truth; an orphaned index alone cannot grant access.
 if(S.superadmin){for(const [id,c] of Object.entries(all))if(c.members?.[S.user.uid])ids.add(id);}
 const results=await Promise.all([...ids].slice(0,120).map(async id=>{try{
   const fromAll=all[id];const [ms,meta]=fromAll?[{val:()=>fromAll.members?.[S.user.uid]},{val:()=>fromAll.meta}]:await Promise.all([ref('companies/'+id+'/members/'+S.user.uid).once('value'),ref('companies/'+id+'/meta').once('value')]);
   const member=ms.val(),m=meta.val();return member?.status==='active'&&m?.name&&m.status==='active'?{id,member,meta:m}:null;
 }catch{return null;}}));S.memberships=results.filter(Boolean);
 render();status('Účet overený. Zobrazené sú aktuálne firemné členstvá a spoločnosti.', 'ok');indicator('ok','Overený Google účet'+(S.superadmin?' · Superadmin':''));
 }finally{S.busy=false;}}
function companyOwnerInfo(rec){const accepted=[],invited=[];for(const [id,m] of Object.entries(rec?.members||{}))if(memberIsOwner(m))accepted.push({uid:id,email:m.email||'',name:m.displayName||m.email||id});
 for(const [id,v] of Object.entries(rec?.invites||{}))if(memberHasRole(v,'owner')&&v.status==='pending'&&!Object.values(rec?.members||{}).some(m=>m.inviteId===id))invited.push({id,email:v.email||'',expiresAt:Number(v.expiresAt)||0});
 invited.sort((a,b)=>b.expiresAt-a.expiresAt);return {accepted,invited};}
function companyStatus(rec){if(rec.meta?.status==='suspended')return {title:'Archivovaná',kind:'archived'};const owners=companyOwnerInfo(rec);if(owners.accepted.length)return {title:'Registrovaná',kind:'active'};const pending=owners.invited.find(x=>x.expiresAt>Date.now());if(pending)return {title:'Čaká na vlastníka',kind:'pending',pending};if(owners.invited.length)return {title:'Pozvánka vypršala',kind:'pending'};return {title:'Bez vlastníka',kind:'pending'};}
function describeOwners(rec){const x=companyOwnerInfo(rec);const a=x.accepted.map(o=>o.name||o.email);const p=x.invited.filter(o=>o.expiresAt>Date.now()).map(o=>o.email+' (pozvaný)');return [...new Set([...a,...p])].join(', ')||'nezadaný';}
function matches(cid,rec){const q=$('companySearch').value.toLocaleLowerCase('sk').trim(),filter=$('statusFilter').value;const archived=rec.meta?.status==='suspended';if(filter==='active'&&archived||filter==='suspended'&&!archived)return false;if(!q)return true;const o=companyOwnerInfo(rec);const names=[cid,rec.meta?.name||'',...o.accepted.flatMap(v=>[v.name,v.email]),...o.invited.map(v=>v.email)].join(' ');return names.toLocaleLowerCase('sk').includes(q);}
function row(cid,rec,mode,member){const c=div('article','','company');const left=div('div');const title=div('div',rec.meta?.name||'Spoločnosť '+cid,'title');left.append(title);
 const s=companyStatus(rec);const info=div('div','ID '+cid+' · Vlastník: '+describeOwners(rec),'detail');left.append(info);const tags=div('div','','pills');tags.append(pill(s.title,s.kind));if(member)tags.append(pill('Moja rola: '+uidRole(member)));if(s.pending)tags.append(pill('Platí do '+dayStamp(s.pending.expiresAt)));left.append(tags);c.append(left);
 const acts=div('div','','actions');if(mode==='mine'){
 acts.append(action('Vstúpiť · '+uidRole(member),()=>enterCompany(cid)));
 if(memberIsOwner(member))acts.append(action('⚙ Správa',()=>{location.assign('./viadeck-company-admin.html?company='+encodeURIComponent(cid));}));
 }else{
 acts.append(action('SuperAdmin',()=>{location.assign('./viadeck-companies.html?superadmin='+encodeURIComponent(cid));},'primary'));
 acts.append(action('Vlastník',()=>openOwnerDialog(cid)));
 acts.append(action(rec.meta?.status==='suspended'?'Obnoviť':'Archivovať',()=>toggleArchive(cid)));
 acts.append(action('Zmazať',()=>deleteCompany(cid),'danger'));
 }c.append(acts);return c;}
function render(){const mine=$('myCompanies'),all=$('allCompanies');mine.replaceChildren();all.replaceChildren();let m=0,n=0;
 for(const entry of S.memberships.sort((a,b)=>a.meta.name.localeCompare(b.meta.name,'sk'))){const rec=S.all[entry.id]||{meta:entry.meta,members:{[S.user.uid]:entry.member}};if(!matches(entry.id,rec))continue;mine.append(row(entry.id,rec,'mine',entry.member));m++;}
 if(!m)mine.append(div('div','Zatiaľ nemáš spoločnosť zodpovedajúcu filtru. Ak si prijal pozvánku, obnov údaje.','empty'));
 if(S.superadmin){for(const [cid,rec] of Object.entries(S.all).sort((a,b)=>(a[1].meta?.name||'').localeCompare(b[1].meta?.name||'','sk'))){if(!matches(cid,rec))continue;all.append(row(cid,rec,'superadmin',null));n++;}if(!n)all.append(div('div','Nenašli sa žiadne spoločnosti. Novú vytvoríš tlačidlom v hlavičke.','empty'));}
 $('myCount').textContent=m;$('allCount').textContent=n;}
function enterCompany(cid){const m=S.memberships.find(x=>x.id===cid);if(!m||m.member.status!=='active'||m.meta.status!=='active')throw Error('Na vstup musíš byť aktívnym členom tejto spoločnosti.');sessionStorage.setItem('vd081-selected-'+S.user.uid,cid);location.assign('./index.html?workspace='+encodeURIComponent(cid));}
async function reserveCompany(name){if(!S.superadmin)throw Error('Spoločnosti môže vytvárať iba Superadmin.');if(name.length<2||name.length>90)throw Error('Názov musí mať 2–90 znakov.');for(let i=0;i<20;i++){const cid=six();try{await ref('companies/'+cid).set({meta:{id:cid,name,status:'active',memberLimit:5,createdBy:S.user.uid,createdAt:firebaseTime(),updatedAt:firebaseTime()}});return cid;}catch(e){const probe=await ref('companies/'+cid+'/meta').once('value').catch(()=>null);if(!probe?.exists())throw e;}}throw Error('Nepodarilo sa rezervovať unikátne ID firmy.');}
async function writeInvite(cid,email,role){if(!manageTools())throw Error('Modul členstiev sa nenačítal.');return manageTools().invite(S.db,cid,S.user.uid,email,role);}
function inviteLink(cid,id){return manageTools().inviteUrl(cid,id);}
function invitationOutput(host,cid,id,email){const u=inviteLink(cid,id);host.replaceChildren(div('p','Pozvánka pre '+email+'. Platí 7 dní. ViaDeck e-mail automaticky neposiela. Odkaz pošli vlastníkovi.','muted small'));
 const field=div('input');field.value=u;field.readOnly=true;field.className='link-input';field.setAttribute('aria-label','Odkaz na pozvánku');host.append(field);
 host.append(action('Kopírovať odkaz',async()=>{try{await navigator.clipboard.writeText(u);}catch{field.select();document.execCommand('copy');}status('Odkaz na pozvánku bol skopírovaný.','ok');}));
 if(S.user?.email?.toLowerCase()===email.toLowerCase())host.append(action('Prijať pozvánku týmto účtom',()=>{closeDialog('createDialog');closeDialog('ownerDialog');closeDialog('memberDialog');location.hash='join='+cid+'.'+id;return displayInvitation(cid,id);},'primary'));
}
async function createCompany(){if(!S.superadmin)throw Error('Iba Superadmin môže vytvárať spoločnosti.');const name=$('newCompanyName').value.trim(),email=normalEmail($('newCompanyOwner').value);if(!validEmail(email))throw Error('Zadaj platný e-mail vlastníka.');if(name.length<2)throw Error('Doplň názov firmy.');const cid=await reserveCompany(name);let inviteId;try{inviteId=await writeInvite(cid,email,'owner');}catch(e){await refresh();throw Error('Firma '+cid+' vznikla, ale pozvánka zlyhala: '+e.message+'; vo všetkých firmách môžeš znovu pozvať vlastníka.');}
 invitationOutput($('createResult'),cid,inviteId,email);$('createForm').reset();await refresh();status('Spoločnosť '+name+' (#'+cid+') čaká na prijatie vlastníkom '+email+'.','ok');}
function openOwnerDialog(cid){if(!S.superadmin)throw Error('Priradenie vlastníka cez tento zoznam je iba pre Superadmina.');S.ownerCid=cid;const c=S.all[cid];if(!c)throw Error('Firma neexistuje.');$('ownerTarget').textContent=(c.meta?.name||'Spoločnosť')+' · '+cid;$('ownerResult').replaceChildren();$('ownerEmail').value='';openDialog('ownerDialog');}
async function inviteOwner(){if(!S.superadmin)throw Error('Len Superadmin.');const cid=S.ownerCid,email=normalEmail($('ownerEmail').value);const id=await writeInvite(cid,email,'owner');invitationOutput($('ownerResult'),cid,id,email);await refresh();status('Pozvánka vlastníka bola vytvorená.','ok');}
async function displayInvitation(cid,id){if(!S.user)throw Error('Najprv sa prihlás.');const rec=(await ref('companies/'+cid+'/invites/'+id).once('value')).val();if(!rec||rec.status!=='pending'||rec.expiresAt<=Date.now()||normalEmail(rec.email)!==normalEmail(S.user.email))throw Error('Pozvánka neexistuje, vypršala alebo patrí inému účtu.');
 const existing=(await ref('companies/'+cid+'/members/'+S.user.uid).once('value')).val();if(existing?.status==='active')throw Error('Už si aktívnym členom tejto spoločnosti. Nová pozvánka nie je potrebná.');
 S.invitation={cid,id,data:rec};$('joinbox').hidden=false;$('joinInfo').replaceChildren(div('p','Firma '+cid+' · právomoci: '+manageTools().memberRoleLabel({role:rec.role,roles:rec.roles})),div('p','Pozvaný účet: '+rec.email+' · platí do '+dayStamp(rec.expiresAt),'muted small'));$('joinbox').scrollIntoView({block:'nearest'});
}
async function acceptInvitation(){const inv=S.invitation;if(!inv||!S.user)throw Error('Chýba pozvánka.');const {cid,id,data}=inv;if(data.expiresAt<=Date.now())throw Error('Pozvánka vypršala.');
 const selected=manageTools().memberRoles({role:data.role,roles:data.roles}),member={email:S.user.email,displayName:(S.user.displayName||S.user.email).slice(0,150),role:selected[0]||data.role,roles:manageTools().roleMap(selected),status:'active',inviteId:id,permissions:{stops:false,routes:false,services:false},createdAt:firebaseTime()};
 await ref('companies/'+cid+'/members/'+S.user.uid).set(member);try{await ref('userCompanies/'+S.user.uid+'/'+cid).set(true);}catch(e){throw Error('Členstvo sa vytvorilo, ale index spoločnosti sa neuložil: '+e.message);}
 location.hash='';S.invitation=null;$('joinbox').hidden=true;
 try{await ref('companies/'+cid+'/invites/'+id).update({status:'accepted',acceptedBy:S.user.uid,acceptedAt:firebaseTime()});}catch(e){console.warn('[ViaDeck] Členstvo je aktívne, stav pozvánky sa nepodarilo aktualizovať:',e?.message||e);}
 await refresh();status('Pozvánka bola prevzatá. Teraz môžeš vstúpiť do spoločnosti podľa svojej roly.','ok');}
async function showManage(cid,mode){const mem=S.memberships.find(x=>x.id===cid)?.member;
 if(mode==='owner'&&!memberIsOwner(mem))throw Error('Správu spoločnosti môže otvoriť iba jej vlastník.');if(mode==='superadmin'&&!S.superadmin)throw Error('Nemáš oprávnenie Superadmin.');
 const meta=mode==='superadmin'?S.all[cid]?.meta:(S.memberships.find(x=>x.id===cid)?.meta);
 if(!meta)throw Error('Spoločnosť neexistuje.');S.managed=cid;S.manageMode=mode;
 $('manageSection').hidden=false;for(const id of ['searchSection','mySection','allSection'])$(id).hidden=true;$('openCreate').hidden=true;$('importOpen').hidden=true;document.querySelector('.app-header h1').textContent='Nad-správa spoločnosti';$('manageMode').textContent=mode==='superadmin'?'SUPERADMIN · NÁDSPRÁVA':'VLASTNÍK · SPRÁVA FIRMY';$('manageTitle').textContent=meta.name;$('manageInfo').textContent='ID '+cid+' · '+(mode==='superadmin'?'Globálne administrátorské oprávnenia':'Práva prideleného vlastníka');
 $('manageViaDeck').href='./index.html?workspace='+encodeURIComponent(cid);
 await Promise.all([renderMembers(),renderCatalogCount()]);window.scrollTo(0,0);
}
function manageAllowed(){return !!S.managed&&(S.manageMode==='superadmin'&&S.superadmin||S.manageMode==='owner'&&memberIsOwner(S.memberships.find(x=>x.id===S.managed)?.member));}
function manageTools(){return window.VD_MEMBER_TOOLS;}
let memberListCache={}, archivedListCache={};
async function renderMembers(){const cid=S.managed;if(!cid)return;
 const [members,archived,meta]=await Promise.all([ref('companies/'+cid+'/members').once('value'),ref('companies/'+cid+'/archivedMembers').once('value'),ref('companies/'+cid+'/meta').once('value')]);
 const data=members.val()||{};memberListCache=data;archivedListCache=archived.val()||{};const lim=Number(meta.val()?.memberLimit)||5;
 const host=$('members');host.replaceChildren();const q=$('memberSearch').value.toLocaleLowerCase('sk').trim(),rf=$('memberRoleFilter').value;let n=0;
 $('memberQuota').textContent='Členovia '+Object.keys(data).length+' / '+lim+' · Prijaté členstvá zaberajú miesta, archivované nie.';
 $('memberLimitPanel').hidden=!(S.manageMode==='superadmin'&&S.superadmin);$('memberLimit').value=String(lim);
 for(const [memberUid,m] of Object.entries(data)){
  if(rf&&!memberHasRole(m,rf))continue;if(q&&![m.displayName||'',m.email||'',m.driverNumber||'',memberUid].join(' ').toLocaleLowerCase('sk').includes(q))continue;
  const el=div('div','','member'),base=div('div');base.append(div('strong',m.displayName||m.email||memberUid),div('div',(m.email||'')+' · '+memberUid.slice(0,12)+'… · ID vodiča '+(m.driverNumber||'nepridelené'),'detail'),div('div','Rola: '+uidRole(m)+' · '+(m.status==='active'?'Aktívny':'Pozastavený'),'detail'));el.append(base);
  const controls=div('div','','actions'),role=div('fieldset');role.style.cssText='display:flex;gap:7px;flex-wrap:wrap;border:1px solid #33586d;border-radius:8px;padding:7px';role.setAttribute('aria-label','Právomoci '+(m.displayName||memberUid));const assigned=manageTools().memberRoles(m),canChange=manageTools().canChangeMember(data,memberUid,S.user.uid);
  for(const [value,title] of Object.entries(ROLE)){const label=div('label',''),check=document.createElement('input');check.type='checkbox';check.value=value;check.checked=assigned.includes(value);check.disabled=!canChange;label.style.cssText='display:flex;align-items:center;gap:3px;margin:0;font-size:11px';label.append(check,document.createTextNode(title));role.append(label);check.onchange=async()=>{if(value==='owner'&&check.checked)for(const other of role.querySelectorAll('input'))if(other!==check)other.checked=false;if(value!=='owner'&&check.checked&&assigned.includes('owner'))role.querySelector('input[value="owner"]').checked=false;let selected=[...role.querySelectorAll('input:checked')].map(x=>x.value);if(!selected.length){await renderMembers();return;}if(selected.includes('owner'))selected=['owner'];if(!confirm('Zmeniť právomoci?')){await renderMembers();return;}try{await ref('companies/'+cid+'/members/'+memberUid).update({role:selected[0],roles:manageTools().roleMap(selected)});await renderMembers();}catch(e){error(e);await renderMembers();}};}
  const state=div('select');for(const [v,t] of [['active','Aktívny'],['suspended','Pozastavený']])state.add(new Option(t,v));state.value=m.status;state.disabled=!manageTools().canChangeMember(data,memberUid,S.user.uid);
  state.onchange=async()=>{state.disabled=true;try{if(!confirm('Zmeniť stav člena?'))return;await ref('companies/'+cid+'/members/'+memberUid+'/status').set(state.value);await renderMembers();}catch(e){error(e);}finally{state.disabled=false;}};
  controls.append(role,state);
  if(!m.driverNumber&&m.status==='active')controls.append(action('GenID',async()=>{const code=await manageTools().genId(S.db,cid,memberUid,S.user.uid);await renderMembers();status('Pridelené číslo vodiča '+code,'ok');}));
  controls.append(action('Export JSON',()=>manageTools().exportMember(memberUid,m)));
  if(manageTools().canRemoveMember(data,memberUid)){
   controls.append(action('Archivovať',async()=>{if(!confirm('Archivovať člena '+(m.email||memberUid)+'? Členstvo a ID sa uvoľnia.'))return;await manageTools().archive(S.db,cid,memberUid,S.user.uid);await renderMembers();}));
   controls.append(action('Zmazať',async()=>{if(!confirm('NATRVALO odstrániť člena '+(m.email||memberUid)+'?'))return;await manageTools().remove(S.db,cid,memberUid);await renderMembers();},'danger'));
  }
  el.append(controls);host.append(el);n++;
 }
 $('memberCount').textContent=Object.keys(data).length;if(!n)host.append(div('div','Žiadni členovia nevyhovujú filtru.','empty'));
 const archivedHost=$('archivedMembers');archivedHost.replaceChildren();$('archivedCount').textContent=Object.keys(archivedListCache).length;
 for(const [memberUid,entry] of Object.entries(archivedListCache)){const mem=entry?.member||{};const row=div('div','','member');row.append(div('span',(mem.displayName||mem.email||memberUid)+' · '+uidRole(mem),'detail'));
 const tools=div('div','','actions');tools.append(action('Export',()=>manageTools().exportMember(memberUid,mem)),action('Zmazať archív',async()=>{if(!confirm('Natrvalo vymazať tento archív osoby?'))return;await manageTools().remove(S.db,cid,memberUid);await renderMembers();},'danger'));row.append(tools);archivedHost.append(row);}
 if(!Object.keys(archivedListCache).length)archivedHost.append(div('div','Žiadne archivované osoby.','empty'));
}
async function renderCatalogCount(){if(!S.managed)return;const x=(await ref('companies/'+S.managed+'/catalog').once('value')).val()||{};$('catalogCount').textContent='Zastávky: '+Object.keys(x.stops||{}).length+' · Trasy: '+Object.keys(x.routes||{}).length+' · Služby: '+Object.keys(x.services||{}).length;}
async function inviteMember(){if(!manageAllowed())throw Error('Nemáš oprávnenie pozývať členov.');const email=normalEmail($('memberEmail').value),roles=[...$('inviteRoles').querySelectorAll('input:checked')].map(x=>x.value),id=await writeInvite(S.managed,email,roles);invitationOutput($('memberResult'),S.managed,id,email);await refresh();}
async function exportCompany(cid){const [m,catalog]=await Promise.all([ref('companies/'+cid+'/meta').once('value'),ref('companies/'+cid+'/catalog').once('value')]);const c={meta:m.val()||{},catalog:catalog.val()||{}};const data={schema:'viadeck-company-archive-v1',companyId:cid,companyName:c.meta?.name||cid,exportedAt:new Date().toISOString(),data:{}};
 for(const k of KINDS){data.data[k]={};for(const [id,rec] of Object.entries(c.catalog?.[k]||{}))if(typeof rec.json==='string')data.data[k][id]=JSON.parse(rec.json);}
 download('ViaDeck-firma-'+cid+'-'+new Date().toISOString().slice(0,10)+'.json',data);status('Export spoločnosti '+cid+' pripravený. Členstvá sa neexportujú.','ok');}
async function importCatalog(){if(!manageAllowed())throw Error('Nemáš oprávnenie importovať do firemnej knižnice.');const file=$('importCatalog').files?.[0];if(!file)return;
 try{const data=await parseArchive(file);if(!Object.values(data.data).some(x=>Object.keys(x||{}).length))throw Error('Archív neobsahuje dáta.');if(!confirm('Importovať dáta do firmy '+S.managed+'? Existujúce položky s rovnakým ID budú prepísané.'))return;
 const updates=archiveUpdates('companies/'+S.managed+'/catalog',data.data);await ref().update(updates);await renderCatalogCount();status('Firemná knižnica bola importovaná.','ok');}finally{$('importCatalog').value='';}}
async function parseArchive(file){if(!file||file.size>10000000)throw Error('Archív presahuje 10 MB.');const content=JSON.parse(await file.text());if(content.schema!=='viadeck-company-archive-v1'||!content.data||typeof content.data!=='object')throw Error('Neplatný formát archívu.');const [a,b,c]=KINDS.map(k=>Object.keys(content.data[k]||{}).length);if(a>3000||b>300||c>150)throw Error('Archív je príliš veľký.');return content;}
function archiveUpdates(prefix,data){const updates={};for(const kind of KINDS){const items=data[kind]||{};if(!items||typeof items!=='object'||Array.isArray(items))throw Error('Neplatný zoznam '+kind);for(const [id,val] of Object.entries(items)){
 if(!id||id.length>130||/[.#$\[\]\/\x00-\x1f\x7f]/.test(id))throw Error('Neplatné ID '+id);if(!val||typeof val!=='object'||Array.isArray(val))throw Error('Neplatná položka '+id);const json=safeData(val,kind==='stops'?20000:190000);
 updates[prefix+'/'+kind+'/'+id]={json,version:1,updatedAt:firebaseTime()};}}
 return updates;}
async function importNew(){if(!S.superadmin)throw Error('Import je iba pre Superadmina.');const src=await parseArchive($('importFile').files?.[0]);const owner=normalEmail($('importOwner').value);if(!validEmail(owner))throw Error('Zadaj e-mail vlastníka.');const name=String(src.companyName||'Importovaná spoločnosť').slice(0,90);if(!confirm('Vytvoriť novú spoločnosť '+name+' a importovať jej knižnicu?'))return;
 const cid=await reserveCompany(name);const inviteId=await writeInvite(cid,owner,'owner');const updates=archiveUpdates('companies/'+cid+'/catalog',src.data);if(Object.keys(updates).length)await ref().update(updates);invitationOutput($('importResult'),cid,inviteId,owner);await refresh();status('Nová spoločnosť '+cid+' bola importovaná; čaká na vlastníka.','ok');}
async function toggleArchive(cid){if(!S.superadmin)throw Error('Archív spravuje iba Superadmin.');const c=S.all[cid];if(!c)throw Error('Firma sa nenašla.');const newStatus=c.meta?.status==='suspended'?'active':'suspended';if(!confirm((newStatus==='suspended'?'Archivovať':'Obnoviť')+' spoločnosť '+(c.meta?.name||cid)+'?'))return;
 await ref('companies/'+cid+'/meta').update({status:newStatus,updatedAt:firebaseTime()});await refresh();}
async function deleteCompany(cid){if(!S.superadmin)throw Error('Firma môže zmazať iba Superadmin.');const c=S.all[cid];if(!c)throw Error('Spoločnosť sa nenašla.');if(!confirm('NATRVALO zmazať spoločnosť „'+(c.meta?.name||cid)+'“ vrátane všetkých jej dát a členstiev? Najprv odporúčame export.'))return;
 if(prompt('Pre potvrdenie napíš presne 6-miestne ID spoločnosti:')!==cid)throw Error('Potvrdenie nesúhlasí, nič sa nemenilo.');
 const updates={['companies/'+cid]:null};for(const [uid,m] of Object.entries(c.members||{})){
 updates['userCompanies/'+uid+'/'+cid]=null;if(m.driverNumber)updates['driverCodes/'+m.driverNumber]=null;
 const active=(await ref('activeWorkspace/'+uid).once('value')).val();if(active===cid)updates['activeWorkspace/'+uid]=null;
 }
 const codes=(await ref('driverCodes').once('value')).val()||{};for(const [code,x] of Object.entries(codes))if(x.companyId===cid)updates['driverCodes/'+code]=null;
 await ref().update(updates);if(S.managed===cid){location.assign('./viadeck-companies.html');return;}await refresh();status('Spoločnosť '+cid+' bola zmazaná.','ok');}
// Wire event handlers once; dialogs have no duplicate administration routes.
$('login').onclick=()=>S.auth?.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(error);
$('refresh').onclick=()=>refresh().catch(error);
$('companySearch').oninput=render;$('statusFilter').onchange=render;
$('memberSearch').oninput=()=>renderMembers().catch(error);$('memberRoleFilter').onchange=()=>renderMembers().catch(error);
$('saveMemberLimit').onclick=async()=>{try{if(!S.superadmin||S.manageMode!=='superadmin')throw Error('Limit môže meniť iba Superadmin.');const v=Number($('memberLimit').value);if(!Number.isInteger(v)||v<1||v>200)throw Error('Limit musí byť 1 až 200.');if(v<Object.keys(memberListCache).length)throw Error('Limit nemôže byť nižší než aktuálny počet členov.');await ref('companies/'+S.managed+'/meta/memberLimit').set(v);await renderMembers();status('Limit členov aktualizovaný na '+v,'ok');}catch(e){error(e);}};
$('importPersonOpen').onclick=()=>{$('personImportResult').replaceChildren();openDialog('personImportDialog');};
$('openCreate').onclick=()=>{$('createResult').replaceChildren();openDialog('createDialog');};
$('importOpen').onclick=()=>{$('importResult').replaceChildren();openDialog('importDialog');};
$('manageClose').onclick=()=>location.assign('./viadeck-companies.html');
$('inviteMemberOpen').onclick=()=>{if(!manageAllowed())return error(Error('Nemáš oprávnenie.'));$('memberResult').replaceChildren();openDialog('memberDialog');};
for(const box of $('inviteRoles').querySelectorAll('input'))box.onchange=()=>{const owner=$('inviteRoles').querySelector('input[value="owner"]');if(box.value==='owner'&&box.checked){for(const other of $('inviteRoles').querySelectorAll('input'))if(other!==box)other.checked=false;}else if(box.value!=='owner'&&box.checked&&owner.checked)owner.checked=false;};
$('exportCompany').onclick=()=>{if(S.managed)exportCompany(S.managed).catch(error);};
$('importCatalog').onchange=()=>importCatalog().catch(error);
$('acceptInvite').onclick=()=>acceptInvitation().catch(error);
$('cancelInvite').onclick=()=>{S.invitation=null;location.hash='';$('joinbox').hidden=true;};
for(const el of document.querySelectorAll('[data-close]'))el.onclick=()=>closeDialog(el.dataset.close);
runForm('createForm',createCompany);runForm('ownerForm',inviteOwner);runForm('memberForm',inviteMember);runForm('importForm',importNew);
runForm('personImportForm',async()=>{if(!manageAllowed())throw Error('Nemáš oprávnenie importovať osobu.');const a=await manageTools().readArchive($('personImportFile').files?.[0]);const id=await writeInvite(S.managed,a.email,a.roles||a.role);invitationOutput($('personImportResult'),S.managed,id,a.email);status('Nová pozvánka z importu pripravená.','ok');});
void setup().catch(error);
})();

