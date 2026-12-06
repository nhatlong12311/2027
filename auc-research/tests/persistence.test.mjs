import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { CloudStore } from '../server/cloud-store.js';
import { handleApi } from '../server/api.js';
import { createEmptyRecord, DEFAULT_SETTINGS } from '../public/engine.js';

function adapter(db){return {prepare(sql){let values=[];return {bind(...args){values=args;return this;},async all(){return {results:db.prepare(sql).all(...values)};},async first(){return db.prepare(sql).get(...values)||null;},run(){const r=db.prepare(sql).run(...values);return {success:true,meta:{changes:Number(r.changes)}};}};},async batch(stmts){db.exec('BEGIN');try{const result=stmts.map(s=>s.run());db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}};}
async function store(){const db=new DatabaseSync(':memory:');db.exec(await readFile(new URL('../drizzle/0000_auc.sql',import.meta.url),'utf8'));return new CloudStore(adapter(db));}
function req(path,method='GET',data,origin='https://research.test'){return new Request('https://research.test'+path,{method,headers:{Origin:origin,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});}
test('owner data isolation and optimistic revision prevent lost updates',async()=>{
  const s=await store(),record=createEmptyRecord('AUC-001');
  const first=await s.saveRecord('a',record,0);assert.equal(first.revision,1);
  assert.equal((await s.state('b')).records.length,0);
  await assert.rejects(s.saveRecord('a',{...record,notes:'stale'},0),e=>e.status===409);
  await s.saveRecord('a',{...record,notes:'new'},1);
  const state=await s.state('a');assert.equal(state.records[0].notes,'new');assert.equal(state.records[0].revision,2);assert.equal(state.audit.length,2);
});
test('bulk import is non-destructive and appends only unseen identifiers',async()=>{
  const s=await store(),r=createEmptyRecord('AUC-001');await s.saveRecord('a',{...r,notes:'original'},0);
  assert.deepEqual(await s.importRecords('a',[{...r,notes:'overwrite'},createEmptyRecord('AUC-002')]),{imported:1,skipped:1});
  const st=await s.state('a');assert.equal(st.records.length,2);assert.equal(st.records.find(x=>x.id==='AUC-001').notes,'original');
});
test('API refuses anonymous reads, cross-origin writes and real-study demo import',async()=>{
  const s=await store();assert.equal((await handleApi(req('/api/state'),s,null)).status,401);
  assert.equal((await handleApi(req('/api/records/AUC-001','PUT',{record:createEmptyRecord('AUC-001'),expectedRevision:0},'https://other.test'),s,'a')).status,403);
  assert.equal((await handleApi(req('/api/import','POST',{mode:'merge',records:[createEmptyRecord('AUC-DEMO-01')]}),s,'a')).status,400);
  assert.equal((await s.state('a')).records.length,0);
});
test('invalid batch is validated in full before any mutation',async()=>{
  const s=await store(),bad=createEmptyRecord('AUC-002');bad.patient.age='not a number';
  const response=await handleApi(req('/api/import','POST',{mode:'merge',records:[createEmptyRecord('AUC-001'),bad]}),s,'a');assert.equal(response.status,400);assert.equal((await s.state('a')).records.length,0);
});
test('locked analysis cannot silently change and locked data blocks edits',async()=>{
  const s=await store(),settings={...DEFAULT_SETTINGS,lockedAt:'2026-12-07T10:00:00+07:00',dataLockedAt:'2026-12-07T10:00:00+07:00'};
  await s.saveSettings('a',settings,0);
  assert.equal((await handleApi(req('/api/settings','PUT',{settings:{...settings,models:['goti']},expectedRevision:1}),s,'a')).status,409);
  assert.equal((await handleApi(req('/api/records/AUC-001','PUT',{record:createEmptyRecord('AUC-001'),expectedRevision:0}),s,'a')).status,409);
  const changed={...settings,models:['goti'],protocolVersion:'1.1',amendmentReason:'Bổ sung sửa đổi đã duyệt',dataLockedAt:''};
  assert.equal((await handleApi(req('/api/settings','PUT',{settings:changed,expectedRevision:1}),s,'a')).status,200);
  assert.equal((await handleApi(req('/api/records/AUC-001','PUT',{record:createEmptyRecord('AUC-001'),expectedRevision:0}),s,'a')).status,200);
});
test('save response and re-read agree and backup has full source records',async()=>{
  const s=await store(),r=createEmptyRecord('AUC-999');r.notes='Văn bản tiếng Việt';
  const response=await handleApi(req('/api/records/AUC-999','PUT',{record:r,expectedRevision:0}),s,'a');assert.equal(response.status,200);const saved=await response.json();
  const backup=await(await handleApi(req('/api/backup'),s,'a')).json();assert.equal(backup.schemaVersion,1);assert.deepEqual(backup.records[0],saved.record);assert.equal(backup.audit.length,1);
});
