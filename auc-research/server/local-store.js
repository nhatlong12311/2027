import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { HttpError } from './api.js';

export class LocalStore {
  constructor(path) { this.path=path; this.queue=Promise.resolve(); }
  async read() { try {return JSON.parse(await readFile(this.path,'utf8'));} catch(e) {if(e.code==='ENOENT')return {records:[],settings:{},settingsRevision:0,audit:[]};throw e;} }
  async write(state) { await mkdir(dirname(this.path),{recursive:true});const temp=this.path+'.tmp';await writeFile(temp,JSON.stringify(state,null,2),{encoding:'utf8',mode:0o600});await rename(temp,this.path); }
  async transaction(fn) { const task=this.queue.then(async()=>{const state=await this.read();const value=await fn(state);await this.write(state);return value;});this.queue=task.catch(()=>{});return task; }
  async state() { await this.queue;return {...await this.read(),storage:'local'}; }
  async saveRecord(actor,record,expected) {
    return this.transaction(state=>{
      const index=state.records.findIndex(r=>r.id===record.id),prev=index<0?0:state.records[index].revision;
      if(prev!==expected)throw new HttpError(409,'Ca đã thay đổi ở phiên khác. Tải lại trước khi lưu.');
      const saved={...record,updatedAt:new Date().toISOString(),revision:expected+1};
      if(index<0)state.records.push(saved);else state.records[index]=saved;
      state.audit.unshift({action:'save',recordId:record.id,revision:saved.revision,at:saved.updatedAt});
      return {record:saved,revision:saved.revision};
    });
  }
  async saveSettings(actor,settings,expected) {
    return this.transaction(state=>{if(state.settingsRevision!==expected)throw new HttpError(409,'Cấu hình đã thay đổi. Tải lại trước khi lưu.');state.settings=settings;state.settingsRevision++;state.audit.unshift({action:'settings',revision:state.settingsRevision,at:new Date().toISOString()});return {settings,revision:state.settingsRevision};});
  }
  async importRecords(actor,records) {
    return this.transaction(state=>{const ids=new Set(state.records.map(r=>r.id)),now=new Date().toISOString();let imported=0;for(const r of records)if(!ids.has(r.id)){state.records.push({...r,revision:1,updatedAt:now});ids.add(r.id);imported++;}state.audit.unshift({action:'import',at:now,imported});return {imported,skipped:records.length-imported};});
  }
}
