/* ViaDeck Workspace navigation 0.8.1. No direct mutation of permissions. */
(()=>{'use strict';
const api=window.VD_ACCESS;if(!api?.uid||!api?.database)return;
const root=document.getElementById('vd-account-toolbar');if(!root)return;
const ws=api.workspace||{type:'personal',name:'Moje súkromné'};
const css=document.createElement('style');css.textContent=`
#vdWorkspaceBtn{font:650 12px/1.2 Inter,system-ui,sans-serif;max-width:min(28vw,210px);display:flex;align-items:center;gap:6px;padding:8px 10px;min-height:34px;background:#102e3e;border:1px solid #3e6e81;color:#e3f7ff;border-radius:10px;cursor:pointer}
#vdWorkspaceBtn.company{border-color:#3babb5;color:#8ef5e5}
#vdWorkspaceName{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vdWorkspaceBtn svg{width:15px;height:15px;flex-shrink:0;stroke:currentColor;fill:none;stroke-width:1.9}
#vdWorkspaceDialog{background:#0b2232;border:1px solid #4f899d;color:#eefaff;border-radius:18px;padding:20px;max-width:min(94vw,480px);width:100%;max-height:88dvh;overflow:auto;box-shadow:0 22px 65px #000b;font:14px/1.5 system-ui}
#vdWorkspaceDialog::backdrop{background:#000c}
#vdWorkspaceDialog h2{margin:0 0 11px;font-size:21px}
#vdWorkspaceDialog p{color:#aac9d9;font-size:12px;line-height:1.5}
#vdWorkspaceDialog button,#vdWorkspaceDialog a{display:block;width:100%;padding:12px;margin:6px 0;border:1px solid #486f87;border-radius:10px;background:#163747;color:#e9faff;text-align:left;text-decoration:none;font:650 13px system-ui;cursor:pointer}
#vdWorkspaceDialog button.selected{border-color:#61cfc6;color:#8ff6df}
#vdWorkspaceDialog .vd-workspace-danger{border-color:#975964;background:#43232c}
#vdWorkspaceDialog .vd-ws-tools{border-top:1px solid #355668;margin-top:15px;padding-top:12px;display:grid;gap:9px}
#vdWorkspaceDialog select{width:100%;background:#102e41;border:1px solid #4a8194;color:#fff;border-radius:9px;padding:11px}
#vdWorkspaceDialog label{display:block;color:#a8cadd;font-size:12px}
@media(max-width:440px){#vdWorkspaceBtn{max-width:100px;padding:6px;min-height:31px;font-size:10px}.brandname{display:none}}
`;document.head.append(css);
const navBtn=document.createElement('button');navBtn.type='button';navBtn.id='vdWorkspaceBtn';navBtn.className=ws.type==='company'?'company':'';
navBtn.title='Pracovný priestor · '+ws.name;navBtn.setAttribute('aria-label','Zmeniť pracovný priestor: '+ws.name);
navBtn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V7h16v13M8 7V4h8v3M4 20h16M8 12h8M8 16h8"/></svg><span id="vdWorkspaceName"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
navBtn.querySelector('#vdWorkspaceName').textContent=ws.type==='company'?ws.name:'Moje súkromné';
// Display the selected company directly in the header, not just in a settings dialog.
root.parentNode?.insertBefore(navBtn,root);
const dialog=document.createElement('dialog');dialog.id='vdWorkspaceDialog';dialog.setAttribute('aria-labelledby','vdWorkspaceHeading');dialog.innerHTML='<h2 id="vdWorkspaceHeading">Pracovný priestor</h2><p>Prepnutie načíta oddelené knižnice. Súkromné dáta sa nepremiestňujú do firiem.</p><div id="vdWorkspaceChoices"></div><div id="vdWorkspaceTools" class="vd-ws-tools"></div><button id="vdWorkspaceClose" type="button">Zavrieť</button>';
document.body.append(dialog);
function optionKey(x){return x.type==='personal'?'personal':x.id;}
function changeWorkspace(to){
 const current=optionKey(ws),next=optionKey(to);if(current===next){dialog.close();return;}
 if(window.VD_PANEL_CHANNEL?.enabled){alert('Pred prepnutím priestoru vypni vysielanie infopanela. Aktívny odkaz nesmie zostať pripojený k starej firme.');return;}
 if(typeof vdLive!=='undefined'&&vdLive?.session){alert('Najskôr ukonči zdieľanie ViaDeck Live.');return;}
 if(typeof currentActiveRoute==='function'&&currentActiveRoute()&&!confirm('Máš aktívnu trasu alebo službu. Prepnutie načíta inú knižnicu a ukončí aktuálne zobrazenie. Naozaj prepnúť?'))return;
 sessionStorage.setItem('vd081-selected-'+api.uid,next);
 const url=new URL('./index.html',location.href);url.searchParams.set('workspace',next);location.assign(url.href);
}
const choices=dialog.querySelector('#vdWorkspaceChoices');
for(const entry of [{type:'personal',name:'Moje súkromné'},...(api.companyMemberships||[])]){
 const btn=document.createElement('button');btn.type='button';btn.className=optionKey(entry)===optionKey(ws)?'selected':'';
 btn.textContent=(entry.type==='personal'?'👤 ':'🏢 ')+entry.name+(entry.id?' · '+entry.id:'')+(entry.role?' · '+({owner:'Vlastník',planner:'Plánovač',dispatcher:'Dispečer',driver:'Vodič'}[entry.role]||entry.role):'');
 btn.onclick=()=>changeWorkspace(entry);choices.append(btn);
}
const tools=dialog.querySelector('#vdWorkspaceTools');
if(api.platformOwner){const platform=document.createElement('a');platform.href='./viadeck-platform.html';platform.textContent='🛡 Správa platformy ViaDeck';tools.append(platform);}
const manage=document.createElement('a');manage.href='./viadeck-companies.html'+(ws.type==='company'?'?company='+encodeURIComponent(ws.id):'');manage.textContent='⚙ Správa spoločností a členov';tools.append(manage);
if(ws.type==='company'&&Object.values(api.canEditCatalog||{}).some(Boolean)){
 const text=document.createElement('p');text.textContent='Zverejnené položky budú dostupné členom firmy. Osobné položky sa inak nikomu nezdieľajú.';tools.append(text);
 const typeSelect=document.createElement('select');for(const [v,label] of [['stops','Zastávka'],['routes','Trasa'],['services','Služba']])if(api.canEditCatalog?.[v])typeSelect.add(new Option(label,v));
 const list=document.createElement('select');list.setAttribute('aria-label','Vyber položku');
 const msg=document.createElement('p');msg.setAttribute('role','status');
 const local=()=>window.VD_COMPANY_LOCAL?.[typeSelect.value]||[];
 function refreshList(){list.replaceChildren();for(const obj of local()){if(!obj?.id)continue;const label=obj.name||obj.id;list.add(new Option(label,obj.id));}if(!list.options.length)list.add(new Option('Žiadna položka',''));}
 typeSelect.onchange=refreshList;refreshList();
 const publish=document.createElement('button');publish.type='button';publish.textContent='Zverejniť vybranú položku firme';publish.onclick=async()=>{
  const item=local().find(x=>x.id===list.value);if(!item){msg.textContent='Najskôr vyber položku.';return;}
  if(!confirm('Zverejniť „'+(item.name||item.id)+'“ členom spoločnosti '+ws.name+'?'))return;
  publish.disabled=true;try{await api.publishCompany(typeSelect.value,item);msg.textContent='Publikované. Zmeny sa načítajú po obnovení ViaDecku.';}catch(e){msg.textContent='Nepodarilo sa publikovať: '+(e.message||e);}finally{publish.disabled=false;}
 };
 tools.append(typeSelect,list,publish,msg);
}
navBtn.onclick=()=>dialog.showModal();dialog.querySelector('#vdWorkspaceClose').onclick=()=>dialog.close();
function renderProfile(panel){if(!panel||panel.querySelector('#vdCompanyInProfile'))return;
 const div=document.createElement('div');div.id='vdCompanyInProfile';div.className='vd-msg';div.style.cssText='font-size:13px;margin:12px 0';
 const strong=document.createElement('strong');strong.textContent='Pracovný priestor: '+ws.name;div.append(strong);
 if(ws.type==='company'){
  const p=document.createElement('p');p.textContent='ID spoločnosti: '+ws.id+' · číslo vodiča: '+(ws.driverNumber||'nepridelené');div.append(p);
 }
 const btn=document.createElement('button');btn.type='button';btn.className='vd-btn alt';btn.textContent='Zmeniť pracovný priestor';btn.onclick=()=>{panel.parentNode.hidden=true;dialog.showModal();};div.append(btn);
 const form=panel.querySelector('form');if(form)form.before(div);else panel.append(div);
}
window.VD_COMPANY_NAV={renderProfile,showSelector:()=>dialog.showModal()};
})();
