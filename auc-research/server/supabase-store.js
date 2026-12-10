import {HttpError,validateSettings,validateRecord} from './api.js';
const blank=()=>({records:[],settings:{},settingsRevision:0,storage:'cloud',audit:[]});
const conflict=()=>new HttpError(409,'Dữ liệu đã thay đổi trên thiết bị khác. Tải lại, kiểm tra và lưu lại; bản nháp trong phiên vẫn còn.');
export class SupabaseStore {
 constructor(transport){this.transport=transport;}
 async state(actor){const row=await this.transport.read(actor);return structuredClone(row?.payload||blank());}
 async change(actor,update){
  const old=await this.transport.read(actor),data=structuredClone(old?.payload||blank()),result=update(data);
  if(new TextEncoder().encode(JSON.stringify(data)).length>20*1024*1024)throw new HttpError(413,'Kho vượt giới hạn 20 MB của phiên bản hiện tại.');
  if(!await this.transport.cas(actor,old?.version||0,data))throw conflict();return result;
 }
 audit(data,action,id,revision,at){data.audit.unshift({action,recordId:id,revision,at});data.audit=data.audit.slice(0,200);}
 async saveRecord(actor,record,expected){return this.change(actor,data=>{
  if(data.settings?.dataLockedAt)throw new HttpError(409,'Bộ dữ liệu đã khóa.');
  const r=validateRecord(record),i=data.records.findIndex(x=>x.id===r.id),old=i<0?null:data.records[i];
  if((old?.revision||0)!==expected)throw conflict();
  const now=new Date().toISOString(),saved={...r,revision:expected+1,updatedAt:now};
  if(i<0)data.records.push(saved);else data.records[i]=saved;
  this.audit(data,'save',r.id,saved.revision,now);return {record:saved,revision:saved.revision};
 });}
 async saveSettings(actor,settings,expected){return this.change(actor,data=>{
  if(data.settingsRevision!==expected)throw conflict();
  const next=validateSettings(settings,data.settings);data.settings=next;data.settingsRevision++;
  this.audit(data,'settings',null,data.settingsRevision,new Date().toISOString());return {settings:next,revision:data.settingsRevision};
 });}
 async importRecords(actor,records){return this.change(actor,data=>{
  if(data.settings?.dataLockedAt)throw new HttpError(409,'Bộ dữ liệu đã khóa.');
  const ids=new Set(data.records.map(r=>r.id)),now=new Date().toISOString();let imported=0;
  for(const row of records){const r=validateRecord(row);if(ids.has(r.id))continue;ids.add(r.id);data.records.push({...r,revision:1,updatedAt:now});imported++;}
  if(imported)this.audit(data,'import',null,null,now);return {imported,skipped:records.length-imported};
 });}
}
export function createRestTransport(url,key,fetcher=fetch){
 const base=url.replace(/\/$/,'')+'/rest/v1/';
 async function call(table,query,options={}){
  const r=await fetcher(base+table+'?'+new URLSearchParams(query),{...options,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json',...(options.headers||{})}});
  if(!r.ok){if(r.status===409&&options.method==='POST')return [];throw new HttpError(503,'Không truy cập được kho nghiên cứu.');}
  return await r.json();
 }
 return {
  async approved(actor){const a=await call('pharmadesk_access',{select:'user_id',user_id:'eq.'+actor,active:'eq.true',limit:'1'});return a.length===1;},
  async read(actor){const rows=await call('pharmadesk_workspace',{select:'version,payload',user_id:'eq.'+actor,limit:'1'});return rows[0]||null;},
  async cas(actor,expected,payload){
   const body={version:expected+1,payload,updated_at:new Date().toISOString()};
   const a=expected===0?await call('pharmadesk_workspace',{select:'version',on_conflict:'user_id'},{method:'POST',body:JSON.stringify({...body,user_id:actor}),headers:{Prefer:'resolution=ignore-duplicates,return=representation'}}):await call('pharmadesk_workspace',{select:'version',user_id:'eq.'+actor,version:'eq.'+expected},{method:'PATCH',body:JSON.stringify(body),headers:{Prefer:'return=representation'}});
   return a.length===1&&Number(a[0].version)===expected+1;
  }
 };
}
