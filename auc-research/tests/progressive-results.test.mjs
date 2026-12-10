import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {fileURLToPath,pathToFileURL} from 'node:url';import {join} from 'node:path';
import {buildLive} from '../scripts/build-live.mjs';
import {handleApi} from '../server/api.js';import {SupabaseStore} from '../server/supabase-store.js';
import {createDemoRecords,derivePatient,DEFAULT_SETTINGS} from '../public/engine.js';
import {createBayesianDemoRecords,makeBayesianPlan,BAE_ID} from '../public/bayesian-validation.js';
test('built Pages: saved drafts, edits, both progressive analyses, manuscripts, holdout safeguards and account isolation',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),out=await mkdtemp(join(root,'.progress-test-')),rows=new Map();
 const transport={async read(a){return structuredClone(rows.get(a)||null);},async cas(a,rev,payload){if((rows.get(a)?.version||0)!==rev)return false;rows.set(a,{version:rev+1,payload:structuredClone(payload)});return true;}},store=new SupabaseStore(transport),actor='synthetic-ci-owner',origin='https://nhatlong12311.github.io';
 let writes=0,reads=0;
 try{
  await buildLive(out);
  const nodes=new Map(),handlers={};function node(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:'',textContent:'',classList:{remove(){}},scrollIntoView(){}});return nodes.get(sel);}
  globalThis.document={querySelector:node,querySelectorAll:()=>[],addEventListener:(t,cb)=>handlers[t]=cb};globalThis.window={addEventListener(){},scrollTo(){}};globalThis.location={hash:''};globalThis.history={replaceState(a,b,v){location.hash=v;}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('No persistent storage allowed');}});
  globalThis.fetch=async(url,opts={})=>{
   const u=new URL(url);if(u.pathname==='/auth/v1/token')return Response.json({access_token:'a.b.c',refresh_token:'r',expires_in:3600});
   const path=u.searchParams.get('path');assert.ok(path,'Unexpected external request');assert.equal(opts.headers.Authorization,'Bearer a.b.c');
   if(opts.method&&opts.method!=='GET')writes++;else reads++;
   return handleApi(new Request(origin+path,{...opts,headers:{...opts.headers,Origin:origin}}),store,actor);
  };
  const {initialization}=await import(pathToFileURL(join(out,'app.js')).href);await initialization;
  const html=()=>node('#app').innerHTML,click=async dataset=>handlers.click({target:{closest:()=>({dataset,disabled:false})},preventDefault(){}}),input=(path,value)=>handlers.input({target:{dataset:{path},value}});
  const pageOk=()=>assert.doesNotMatch(html(),/Chưa hiển thị được phần này|Chưa tính được:|NaN|undefined<\/strong>/);
  const mainCount=()=>Number(html().match(/data-progress-study="auc" data-main="(\d+)"/)?.[1]);
  const testOpen=()=>html().match(/data-progress-study="bayesian" data-test-open="([^"]+)"/)?.[1];
  const form={querySelector:()=>({disabled:false}),elements:{email:{value:'synthetic@example.test'},password:{value:'test-only'}}};
  assert.match(html(),/Đăng nhập nghiên cứu/);await node('#research-login').onsubmit({preventDefault(){},currentTarget:form});
  await click({nav:'progress'});pageOk();assert.equal(mainCount(),0);assert.equal(testOpen(),'false');assert.match(html(),/chưa có dự đoán giữ lại đủ điều kiện/i);
  // A real UI draft, not a saved record, must not enter either study until save succeeds.
  await click({action:'new'});input('patient.age','62');await click({nav:'progress'});assert.equal((await store.state(actor)).records.length,0);assert.equal(mainCount(),0);
  await click({action:'recover-draft'});await click({action:'save'});assert.equal((await store.state(actor)).records.length,1);assert.equal(writes,1);assert.match(html(),/Máy chủ xác nhận phiên bản 1/);
  await click({nav:'progress'});pageOk();assert.equal(mainCount(),0);
  // Import fully reviewed synthetic fixtures into the isolated in-memory server, as if from another device.
  const auc=createDemoRecords()[2];auc.id='AUC-FIX-A';auc.isDemo=false;auc.reviewedBy='SYNTH';auc.notes='Synthetic CI only';auc.sharedResearch={aucScope:'candidate',patientCode:'SYNTH-A',bayesianUse:'no',rrtDuringEpisode:'no',ecmoDuringEpisode:'no'};
  assert.equal(derivePatient(auc,DEFAULT_SETTINGS).eligibleMain,true);
  const bayes=createBayesianDemoRecords().slice(0,3).map((r,i)=>({...r,id:'AUC-FIX-B'+i,isDemo:false,reviewedBy:'SYNTH',notes:'Synthetic CI only',sharedResearch:{...r.sharedResearch,patientCode:'SYNTH-B'+i}}));
  await store.importRecords(actor,[auc,...bayes]);await click({action:'refresh-results'});pageOk();assert.equal(mainCount(),1);assert.equal(testOpen(),'false');assert.match(html(),/data-model-id="[^"]+" data-predictions="[1-9]/);
  const priorRow=html().match(/data-model-id="([^"]+)" data-predictions="(\d+)" data-ape="([^"]+)"/);assert.ok(priorRow);
  const originalApe=priorRow[3];
  await click({nav:'results'});pageOk();assert.match(html(),/AUC tại lần TDM đầu tiên/);
  await click({nav:'compare'});pageOk();assert.match(html(),/Độ chệch, độ chính xác/);
  await click({nav:'manuscript'});pageOk();assert.match(html(),/manuscript-document/);
  await click({nav:'bayesian'});pageOk();assert.match(html(),/Kiểm định Bayesian · Ba prior/);assert.match(html(),/tập kiểm định thời gian vẫn được che/i);
  await click({nav:'bayes-manuscript'});pageOk();assert.match(html(),/Kiểm định Bayesian vancomycin/);assert.match(html(),/Bản thảo tự điền/);
  await click({nav:'exports'});pageOk();assert.match(html(),/Bản thảo Bayesian/);assert.match(html(),/Bản thảo AUC/);
  // Edit a saved developmental holdout, save through the UI and verify Bayesian output changes automatically.
  await click({open:'AUC-FIX-B0'});input('sharedResearch.concentrations.0.valueMgL',String(bayes[0].sharedResearch.concentrations[0].valueMgL*1.8));await click({action:'save'});
  assert.equal((await store.state(actor)).records.find(r=>r.id==='AUC-FIX-B0').revision,2);
  await click({nav:'progress'});pageOk();assert.equal(mainCount(),1);assert.notEqual(html().match(/data-model-id="([^"]+)" data-predictions="(\d+)" data-ape="([^"]+)"/)?.[3],originalApe);
  // Remove a required AUC measurement via a saved edit; eligible denominator must fall again.
  await click({open:'AUC-FIX-A'});input('tdm.troughMgL','');await click({action:'save'});await click({nav:'progress'});pageOk();assert.equal(mainCount(),0);
  // A locked prior alone is not permission for automatic release during data collection.
  let old=await store.state(actor);const plan=makeBayesianPlan({modelId:BAE_ID,selectionRationale:'Synthetic predeclared model selection',investigator:'SYNTH',approvalRef:'TEST',auditRef:'CI audit',declaredBeforeTest:true});
  await store.saveSettings(actor,{...old.settings,bayesianPlan:plan},old.settingsRevision);
  await click({action:'refresh-results'});pageOk();assert.equal(testOpen(),'false');
  old=await store.state(actor);await store.saveSettings(actor,{...old.settings,dataLockedAt:'2026-12-11T00:00:00Z'},old.settingsRevision);
  await click({action:'refresh-results'});pageOk();assert.equal(testOpen(),'true');assert.match(html(),/Kiểm định thời gian · prior đã khóa/);
  const locked=await store.state(actor);assert.equal(locked.records.length,5);assert.equal((await store.state('different-account')).records.length,0);
  assert.ok(reads>=5);assert.ok(writes>=3);assert.ok(locked.audit.length>=5);
 }finally{await rm(out,{recursive:true,force:true});}
});
