/* ViaDeck 0.8.5 – company membership lifecycle. The Firebase rules are authoritative. */
(()=>{'use strict';
const schema='viadeck-person-archive-v1';
const roles=Object.freeze({owner:'Vlastník',driver:'Vodič',planner:'Plánovač',dispatcher:'Dispečer'});
const dbTime=()=>window.firebase.database.ServerValue.TIMESTAMP;
const validEmail=x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x||''))&&x.length<=180;
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const six=()=>{const x=new Uint32Array(1);crypto.getRandomValues(x);return String(100000+x[0]%900000);};
const memberRoles=m=>{const values=Array.isArray(m?.roles)?m.roles:Object.keys(m?.roles||{}).filter(k=>m.roles[k]===true);const list=values.length?values:(m?.role?[m.role]:[]);return list.includes('owner')?['owner']:[...new Set(list.filter(r=>Object.hasOwn(roles,r)))];};
const isOwner=m=>memberRoles(m).includes('owner');
const hasRole=(m,role)=>memberRoles(m).includes(role);
const roleLabel=role=>roles[role]||role||'—';
const memberRoleLabel=m=>memberRoles(m).map(roleLabel).join(' + ')||'—';
const activeOwnerCount=members=>Object.values(members||{}).filter(m=>m?.status==='active'&&isOwner(m)).length;
const canChangeMember=(members,uid,actorUid)=>{const m=members?.[uid];return !!m&&!(isOwner(m)&&(activeOwnerCount(members)<=1||uid===actorUid));};
const canRemoveMember=(members,uid)=>{const m=members?.[uid];return !!m&&!(isOwner(m)&&activeOwnerCount(members)<=1);};
function download(name,obj){const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
async function snapshot(db,cid){
 // The company owner can read these branches, but NOT companies/<cid> as a whole.
 const base='companies/'+cid+'/';const paths=['meta','members','invites','archivedMembers'];
 const data=await Promise.all(paths.map(k=>db.ref(base+k).once('value')));
 return Object.fromEntries(paths.map((k,i)=>[k,data[i].val()||{}]));
}
function limit(rec){const n=Number(rec?.meta?.memberLimit);return Number.isSafeInteger(n)&&n>=1&&n<=200?n:5;}
function memberCount(rec){return Object.keys(rec?.members||{}).length;}
function available(rec){return limit(rec)-memberCount(rec);}
function assertKeepOwner(rec,uid){const m=rec.members?.[uid];if(isOwner(m)&&m.status==='active'){
 const owners=Object.entries(rec.members||{}).filter(([,v])=>v?.status==='active'&&isOwner(v));
 if(owners.length<=1)throw Error('Posledného aktívneho vlastníka nie je možné archivovať ani odstrániť. Najprv priraď ďalšieho.');
 }}
async function genId(db,cid,uid,actor){const path='companies/'+cid+'/members/'+uid;let mem=(await db.ref(path).once('value')).val();if(!mem||mem.status!=='active')throw Error('Číslo je možné prideliť iba aktívnemu členovi.');if(mem.driverNumber)return mem.driverNumber;
 for(let attempt=0;attempt<24;attempt++){
  const code=six(),codeRef=db.ref('driverCodes/'+code);
  try{await codeRef.set({companyId:cid,uid,createdBy:actor,createdAt:dbTime()});}
  catch(e){const taken=(await codeRef.once('value').catch(()=>null))?.exists();if(taken)continue;throw Error('Rezervácia ID zlyhala: '+(e?.message||e));}
  try{mem=(await db.ref(path).once('value')).val();if(!mem||mem.status!=='active'||mem.driverNumber)throw Error('Člen sa medzitým zmenil.');await db.ref(path+'/driverNumber').set(code);return code;}
  catch(e){await codeRef.remove().catch(()=>{});throw e;}
 }
 throw Error('Nepodarilo sa nájsť voľné unikátne šesťmiestne číslo.');
}
async function archive(db,cid,uid,actor){const rec=await snapshot(db,cid);const m=rec.members?.[uid];if(!m)throw Error('Člen nie je aktívne evidovaný.');assertKeepOwner(rec,uid);
 const changes={};changes['companies/'+cid+'/archivedMembers/'+uid]={member:m,archivedBy:actor,archivedAt:dbTime()};changes['companies/'+cid+'/members/'+uid]=null;changes['userCompanies/'+uid+'/'+cid]=null;if(m.driverNumber)changes['driverCodes/'+m.driverNumber]=null;
 await db.ref().update(changes);return true;
}
async function remove(db,cid,uid){const rec=await snapshot(db,cid),m=rec.members?.[uid];if(m)assertKeepOwner(rec,uid);
 if(!m&&!rec.archivedMembers?.[uid])throw Error('Člen alebo archív už neexistuje.');const changes={};if(m){changes['companies/'+cid+'/members/'+uid]=null;changes['userCompanies/'+uid+'/'+cid]=null;if(m.driverNumber)changes['driverCodes/'+m.driverNumber]=null;}changes['companies/'+cid+'/archivedMembers/'+uid]=null;
 await db.ref().update(changes);return true;
}
function exportMember(uid,m){const selected=memberRoles(m);const obj={schema,exportedAt:new Date().toISOString(),person:{email:String(m.email||'').trim().toLowerCase(),displayName:String(m.displayName||'').slice(0,150),role:selected[0]||'driver',roles:selected}};
 if(!validEmail(obj.person.email))throw Error('Osoba nemá platný Google e-mail.');download('ViaDeck-osoba-'+uid.slice(0,8)+'.json',obj);
}
function normalizeRoles(input){let selected=Array.isArray(input)?input:[input];selected=[...new Set(selected.filter(r=>Object.hasOwn(roles,r)))];if(selected.includes('owner'))selected=['owner'];if(!selected.length)throw Error('Vyber aspoň jednu právomoc.');return selected;}
const roleMap=selected=>Object.fromEntries(selected.map(r=>[r,true]));
async function readArchive(file){if(!file||file.size>30000)throw Error('Archív osoby má priveľkú veľkosť (maximum 30 KB).');let o;try{o=JSON.parse(await file.text());}catch{throw Error('Súbor nie je platný JSON.');}
 if(o?.schema!==schema||!o.person||!validEmail(o.person.email)||!['owner','driver','planner','dispatcher'].includes(o.person.role))throw Error('Neplatný archív osoby. Podporovaný je viadeck-person-archive-v1.');const selected=normalizeRoles(o.person.roles||o.person.role);return {email:o.person.email.trim().toLowerCase(),displayName:String(o.person.displayName||'').slice(0,150),role:selected[0],roles:selected};}
async function invite(db,cid,actor,email,roleInput){email=String(email||'').trim().toLowerCase();if(!validEmail(email))throw Error('Zadaj platný Google e-mail.');const selected=normalizeRoles(roleInput),role=selected[0];const rec=await snapshot(db,cid);
 if(available(rec)<=0)throw Error('Firma už má '+memberCount(rec)+' členov. Obráť sa na ViaDeck SuperAdmina alebo niekoho archivuj.');
 if(Object.values(rec.members||{}).some(m=>m.email?.toLowerCase()===email))throw Error('Tento účet už je členom spoločnosti.');
 const activePending=Object.entries(rec.invites||{}).filter(([id,i])=>i.status==='pending'&&i.expiresAt>Date.now()&&!Object.values(rec.members||{}).some(m=>m.inviteId===id)).map(([,i])=>i);
 const already=activePending.some(i=>i.email?.toLowerCase()===email);if(already)throw Error('Pozvánka pre tento e-mail už existuje.');
 // Pending invitations reserve room in the UI; the RTDB member write rule enforces the final member count.
 if(activePending.length>=available(rec))throw Error('Všetky voľné miesta už sú rezervované aktívnymi pozvánkami.');
 const id=token();await db.ref('companies/'+cid+'/invites/'+id).set({email,role,roles:roleMap(selected),status:'pending',createdBy:actor,createdAt:dbTime(),expiresAt:Date.now()+7*86400000});return id;
}
function inviteUrl(cid,id){const u=new URL('./viadeck-companies.html',location.href);u.search='';u.hash='join='+cid+'.'+id;return u.href;}
window.VD_MEMBER_TOOLS={roles,memberRoles,normalizeRoles,roleMap,isOwner,hasRole,roleLabel,memberRoleLabel,activeOwnerCount,canChangeMember,canRemoveMember,limit,memberCount,available,genId,archive,remove,exportMember,readArchive,invite,inviteUrl};
})();

