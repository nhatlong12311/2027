import {sampleFormFiles} from '../public/form-a.mjs';
import {writeFile} from 'node:fs/promises';
import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {createServer} from 'node:net';
import {emptyData,validateData} from '../public/schema.mjs';import {demoData,analyze,outcome} from '../public/engine.mjs';import {day} from '../public/schema.mjs';
test('uncertain inpatient time remains unresolved, not an invented negative AKI',()=>{const idx=day('2026-06-01'),b={admissions:[{id:'H',admit_time:'2026-06-02',primary_icd:'I10'}],labs:[{id:'L',kind:'creatinine',sample_time:'2026-06-02',value:'160',unit:'umol/L',setting:'inpatient',admission_id:'H'}],procedures:[]};const r=outcome(b,idx,100,true);assert.equal(r.aki,null);assert.equal(r.unclearMeasurement,true);b.admissions[0].primary_icd='N17.9';assert.equal(outcome(b,idx,100,true).aki,true);assert.throws(()=>validateData(demoData()),/minh họa/);});
test('Pages demo renders independent protocol routes without persistent storage or network',async()=>{
 const originalFetch=globalThis.fetch,storageDescriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 try{
 const nodes=new Map(),navs=[],actions=[];const node=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',content:'demo'});return nodes.get(s);};
 globalThis.document={querySelector:node,querySelectorAll:s=>s==='[data-view]'?navs:s==='[data-action]'?actions:[]};globalThis.fetch=async()=>{throw Error('Demo cannot fetch data')};Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('Demo cannot store data')}});
 for(const k of ['overview','data','progress','validation','report','settings'])navs.push({dataset:{view:k}});
 const {initialization}=await import('../public/app.mjs');await initialization;assert.match(node('#app').innerHTML,/Triple Whammy/);assert.match(node('#app').innerHTML,/2 \/ 215/);
 for(const n of navs){n.onclick();assert.match(node('#app').innerHTML,/DỮ LIỆU GIẢ LẬP/);assert.doesNotMatch(node('#app').innerHTML,/undefined<\/|NaN/);}
 navs.find(n=>n.dataset.view==='progress').onclick();assert.match(node('#app').innerHTML,/che kết cục theo nhánh/);assert.doesNotMatch(node('#app').innerHTML,/Đối chiếu thô · CHỈ GIẢ LẬP/);
 }finally{globalThis.fetch=originalFetch;delete globalThis.document;if(storageDescriptor)Object.defineProperty(globalThis,'localStorage',storageDescriptor);else delete globalThis.localStorage;}
});
test('institution-only server: authorization, schema isolation, persist, CAS, lock and restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'tw-ci-')),listener=createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const path=fileURLToPath(new URL('../server.mjs',import.meta.url)),origin='https://tw-institution.example',secret='synthetic-ci-only-proxy-secret-not-production',env={...process.env,TW_DATA_DIR:dir,TW_PROXY_SECRET:secret,TW_APPROVED_ACTORS:'test-actor',TW_FORM_ROLES:JSON.stringify({mgr:'manager',abs:'abstractor',doctor:'reviewer'}),TW_ETHICS_REF:'SYNTHETIC-CI-ONLY',TW_PUBLIC_ORIGIN:origin,TW_PORT:String(port),TW_HIS_INBOX:dir,TW_HIS_APPROVAL_REF:'TW-CI-DICT',TW_HIS_QUERY_SHA256:'0'.repeat(64)},base='http://127.0.0.1:'+port,headers={'x-tw-actor':'test-actor','x-tw-proxy-secret':secret,Origin:origin,'Content-Type':'application/json'};
 let child;const start=async()=>{let stderr='';child=spawn(process.execPath,[path],{env,stdio:['ignore','ignore','pipe']});child.stderr.on('data',x=>stderr+=x.toString());for(let i=0;i<80;i++){try{const r=await fetch(base+'/api/state',{headers});if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,40));}throw Error('Pilot server did not start: '+stderr.slice(-1200));},stop=async()=>{if(child&&child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}child=null;};
 try{await start();assert.equal((await fetch(base+'/api/state')).status,403);assert.equal((await fetch(base+'/api/state',{headers:{...headers,'x-tw-actor':'other'}})).status,403);
  const h=await fetch(base+'/',{headers});assert.match(await h.text(),/name="tw-mode" content="institution"/);
  const by=id=>({...headers,'x-tw-actor':id});
  const forms=(id,url='/api/forms')=>fetch(base+url,{headers:by(id)});
  assert.equal((await forms('test-actor')).status,403);
  for(const path of ['/api/validation','/api/index','/api/state','/api/analysis','/index.html'])assert.equal((await forms('doctor',path)).status,403);
  assert.match(await (await forms('doctor','/forms.html')).text(),/name="tw-mode" content="institution"/);
  const cmd={key:'V1-TEST',type:'B',values:{index_date:'2026-01-01',batch:'1',order:'1',double_abstract:'0',scr_base:'80'}};
  const submit=(id,c=cmd,o=origin)=>fetch(base+'/api/forms',{method:'POST',headers:{...by(id),Origin:o},body:JSON.stringify(c)});
  assert.equal((await submit('doctor')).status,400);assert.equal((await submit('mgr',cmd,'https://bad.example')).status,403);
  assert.equal((await submit('mgr',{...cmd,actor:'test-actor'})).status,400);
  assert.equal((await submit('mgr')).status,201);assert.equal((await submit('mgr')).status,400);
  assert.deepEqual((await (await forms('doctor')).json()).tasks,[]);
  const indexReq=(method='GET',o=origin)=>fetch(base+'/api/index',{method,headers:{...headers,Origin:o}});
  for(const [name,content] of Object.entries(sampleFormFiles()))await writeFile(join(dir,name),content.replaceAll('SIM-','TW-CI-'));
  assert.equal((await indexReq('POST','https://bad.example')).status,403);
  assert.equal((await indexReq('POST')).status,202);
  let ix;
  for(let i=0;i<150;i++){
   ix=await (await indexReq()).json();
   if(!ix.running)break;
   await new Promise(r=>setTimeout(r,40));
  }
  assert.equal(ix.status,'complete');assert.equal(ix.summary.pooled.patients,3);
  assert.equal(ix.summary.pooled.events,1);assert.doesNotMatch(JSON.stringify(ix),/TW-CI-HIS-|study_id|event_day/);
  const initial=await (await fetch(base+'/api/state',{headers})).json(),put=(v,d,originValue=origin)=>fetch(base+'/api/state',{method:'PUT',headers:{...headers,Origin:originValue},body:JSON.stringify({expectedVersion:v,data:d})});
  assert.equal(initial.version,0);assert.equal(initial.data.settings.ethics_ref,'SYNTHETIC-CI-ONLY');
  const fixture=structuredClone(initial.data);fixture.tables.patients.push({id:'TW-CI-ONLY',sex:'male',data_from:'2025-01-01',data_through:'2026-12-01'});
  assert.equal((await put(0,fixture,'https://bad.example')).status,403);assert.equal((await put(0,{records:[]})).status,400);
  assert.equal((await put(0,demoData())).status,400);const r=await put(0,fixture);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).version,1);assert.equal((await put(0,fixture)).status,409);
  await stop();await start();const saved=await (await fetch(base+'/api/state',{headers})).json();assert.equal(saved.data.tables.patients[0].id,'TW-CI-ONLY');assert.equal(saved.version,1);
  assert.equal((await (await forms('abs')).json()).tasks[0].key,'V1-TEST');
  saved.data.settings.locked=true;assert.equal((await put(1,saved.data)).status,400);for(const k of ['dictionary_ref','registration_ref','sap_ref','independent_check_ref','diagnostic_ref'])saved.data.settings[k]='SYNTHETIC-CI';
  assert.equal((await put(1,saved.data)).status,200);assert.equal((await put(2,saved.data)).status,400);
  assert.equal((await submit('mgr',{...cmd,key:'V1-TEST2'})).status,400);
  assert.equal((await indexReq('POST')).status,409);
  assert.equal((await (await indexReq()).json()).summary.version,ix.summary.version);
 }finally{await stop();await rm(dir,{recursive:true,force:true});}
});
