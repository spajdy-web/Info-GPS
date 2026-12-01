/* ViaDeck 0.8.4 – workspace selector only. Platform Companies link lives in existing Admin header. */
(()=>{'use strict';
const api=window.VD_ACCESS;if(!api?.uid||!api?.database)return;
const root=document.getElementById('vd-account-toolbar');if(!root)return;
const ws=api.workspace||{type:'personal',name:'Moje súkromné'};
const style=document.createElement('style');style.textContent=`
#vdWorkspaceDialog{background:#0b2232;border:1px solid #4f899d;color:#eefaff;border-radius:18px;padding:20px;max-width:min(94vw,480px);width:100%;max-height:88dvh;overflow:auto;box-shadow:0 22px 65px #000b;font:14px/1.5 system-ui}
#vdWorkspaceDialog::backdrop{background:#000c}
#vdWorkspaceDialog h2{margin:0 0 11px;font-size:21px}
#vdWorkspaceDialog p{color:#aac9d9;font-size:12px;line-height:1.5}
#vdWorkspaceDialog .vd-ws-row{display:flex;align-items:stretch;gap:6px;margin:6px 0}
#vdWorkspaceDialog .vd-ws-row>button{flex:1;min-width:0;margin:0;text-align:left;overflow-wrap:anywhere}
#vdWorkspaceDialog button,#vdWorkspaceDialog .vd-ws-gear{padding:12px;border:1px solid #486f87;border-radius:10px;background:#163747;color:#e9faff;text-decoration:none;font:650 13px system-ui;cursor:pointer}
#vdWorkspaceDialog button.selected{border-color:#61cfc6;color:#8ff6df}
#vdWorkspaceDialog .vd-ws-gear{width:48px;display:grid;place-items:center;flex:none;padding:6px;color:#93e5f4}
#vdWorkspaceDialog .vd-ws-gear svg{height:22px;width:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#vdWorkspaceDialog .vd-ws-close{width:100%;margin-top:13px;text-align:center}
.vd-workspace-company-label{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;color:#8ce4e4;font:700 12px system-ui;text-align:center;padding:0 6px}
@media(max-width:390px){.vd-workspace-company-label{font-size:clamp(9px,3vw,12px);padding:0 2px}}
`;document.head.append(style);
// The account icon already opens the workspace selector. No duplicate button in the header.
if(ws.type==='company'){
 const header=document.querySelector('.wrap > header');if(header){
 const brand=header.querySelector('.brand'),actions=header.querySelector('.head-actions');
 const label=document.createElement('span');label.id='vdWorkspaceCompanyLabel';label.className='vd-workspace-company-label';label.textContent=ws.name;label.title='Aktuálna spoločnosť · '+ws.id;
 if(brand&&actions){header.insertBefore(label,actions);}else{header.append(label);}
 }}
// Superadmin: Správa spoločností je v hlavičke pôvodného Admina.
// Vlastník firmy: správa len cez ikonku pri firme vo výbere pracovného priestoru.

const dialog=document.createElement('dialog');dialog.id='vdWorkspaceDialog';dialog.setAttribute('aria-labelledby','vdWorkspaceHeading');
const title=document.createElement('h2');title.id='vdWorkspaceHeading';title.textContent='Pracovný priestor';const hint=document.createElement('p');hint.textContent='Vyber osobné alebo firemné dáta. Ak si vlastníkom spoločnosti, jej správu otvoríš ikonkou vpravo.';
const choices=document.createElement('div'),close=document.createElement('button');close.type='button';close.className='vd-ws-close';close.textContent='Zavrieť';close.onclick=()=>dialog.close();dialog.append(title,hint,choices,close);document.body.append(dialog);
function key(x){return x.type==='personal'?'personal':x.id;}
function changeWorkspace(to){const next=key(to);if(key(ws)===next){dialog.close();return;}
 if(window.VD_PANEL_CHANNEL?.enabled){alert('Pred prepnutím vypni vysielanie infopanela.');return;}
 if(typeof vdLive!=='undefined'&&vdLive?.session){alert('Najskôr ukonči zdieľanie ViaDeck Live.');return;}
 if(typeof currentActiveRoute==='function'&&currentActiveRoute()&&!confirm('Máš aktívnu trasu alebo službu. Prepnutie načíta inú knižnicu a ukončí aktuálne zobrazenie. Naozaj prepnúť?'))return;
 sessionStorage.setItem('vd081-selected-'+api.uid,next);const url=new URL('./index.html',location.href);url.searchParams.set('workspace',next);location.assign(url.href);
}
const gearSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 19v-2a6 6 0 0 1 9.5-4.9"/><circle cx="18" cy="17" r="2.5"/><path d="M18 11.5v2m0 7v2m-5.5-5.5h2m7 0h2m-9.4-3.9 1.5 1.5m4.9 4.9 1.5 1.5m0-7.9-1.5 1.5m-4.9 4.9-1.5 1.5"/></svg>';
for(const entry of [{type:'personal',name:'Moje súkromné'},...(api.companyMemberships||[])]){
 const row=document.createElement('div');row.className='vd-ws-row';const b=document.createElement('button');b.type='button';b.className=key(entry)===key(ws)?'selected':'';
 const role=entry.role?({owner:'Vlastník',planner:'Plánovač',dispatcher:'Dispečer',driver:'Vodič'}[entry.role]||entry.role):'';
 b.textContent=(entry.type==='personal'?'👤 ':'🏢 ')+entry.name+(entry.id?' · '+entry.id:'')+(role?' · '+role:'');b.onclick=()=>changeWorkspace(entry);row.append(b);
 if(entry.type==='company'&&(entry.role==='owner'||entry.roles?.includes('owner')||entry.role==='planner'||entry.roles?.includes('planner'))){const a=document.createElement('a');a.className='vd-ws-gear';a.href='./index.html?workspace='+encodeURIComponent(entry.id)+(entry.role==='owner'||entry.roles?.includes('owner')?'&manageCompany=1':'&catalog=1');a.title=(entry.role==='owner'||entry.roles?.includes('owner')?'Spravovať spoločnosť ':'Firemná knižnica ')+entry.name;a.setAttribute('aria-label','Spravovať spoločnosť '+entry.name);a.innerHTML=gearSvg;a.onclick=event=>{if(window.VD_PANEL_CHANNEL?.enabled||(typeof vdLive!=='undefined'&&vdLive?.session)){event.preventDefault();alert('Pred otvorením firemnej správy ukonči vysielanie infopanela a zdieľanie Live.');return;}if(typeof currentActiveRoute==='function'&&currentActiveRoute()&&!confirm('Máš aktívnu trasu alebo službu. Otvorenie firemnej správy načíta pracovný priestor odznova. Pokračovať?'))event.preventDefault();};row.append(a);}
 choices.append(row);
}
// Prepínanie pracovného priestoru je dostupné cez ikonu Účet → Zmeniť pracovný priestor.
function renderProfile(panel){if(!panel||panel.querySelector('#vdCompanyInProfile'))return;const block=document.createElement('div');block.id='vdCompanyInProfile';block.className='vd-msg';block.style.cssText='font-size:13px;margin:12px 0';
 const label=document.createElement('strong');label.textContent='Pracovný priestor: '+ws.name;block.append(label);
 if(ws.type==='company'){const p=document.createElement('p');p.textContent='ID spoločnosti: '+ws.id+' · číslo vodiča: '+(ws.driverNumber||'nepridelené');block.append(p);}
 const b=document.createElement('button');b.className='vd-btn alt';b.type='button';b.textContent='Zmeniť pracovný priestor';b.onclick=()=>{panel.parentNode.hidden=true;dialog.showModal();};block.append(b);const form=panel.querySelector('form');if(form)form.before(block);else panel.append(block);
}
window.VD_COMPANY_NAV={renderProfile,showSelector:()=>dialog.showModal()};
if(ws.type==='company'){
 const script=document.createElement('script');script.src='./viadeck-company-catalog.js?v=0.8.5.6';script.onerror=()=>console.error('[ViaDeck] Firemná knižnica sa nenačítala.');document.body.append(script);
}

if(ws.type==='company'&&new URLSearchParams(location.search).get('manageCompany')==='1'){const adminScript=document.createElement('script');adminScript.src='./viadeck-company-owner-admin.js?v=0.8.5.6';adminScript.onerror=()=>console.error('[ViaDeck] Firemná administrácia sa nenačítala.');document.body.append(adminScript);}
})();

