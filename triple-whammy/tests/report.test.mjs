import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {demoData,analyze} from '../public/engine.mjs';
import {validateData,emptyData} from '../public/schema.mjs';
import {studyReport,reportHtml,wordReport,csvReport} from '../public/report.mjs';
import {zipTextFiles} from '../local/archive.mjs';
import {freshBook,revised,seal,unseal} from '../local/vault.mjs';
import {offlineRun,prepared} from '../local/analyze.mjs';
import {verifyRelease,cohortHash,modelConfigHash,implementationHash,inputHash} from '../analysis/run.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const make=()=>{
 const d=JSON.parse(JSON.stringify(demoData()).replaceAll('SIM-','QA-'));
 d.settings.ethics_ref='QA';
 d.tables.covariates=d.tables.reviews.map((r,i)=>({id:'C'+i,patient_id:r.patient_id,index_date:r.index_date,reviewer:'QA',verified:'yes'}));
 return validateData(d);
};
const model={local:{ethics_ref:'QA',independent_check_ref:'QA',dictionary_ref:'QA',lock_ref:'QA'},seed:1,maxit:2,bootstrap:1000,bootstrap_min_success:.95,registration_ref:'QA',sap_ref:'QA',diagnostic_grade:'pass',diagnostic_ref:'QA'};
const e=(x,l,u)=>({estimate:x,lower:l,upper:u});
const main={risk1:.03,risk0:.02,rr:e(1.5,1.1,2),rd:e(.01,.002,.019),n1:1000,n0:1000,events1:30,events0:20};
const fake=async({data,version,stage,configPath})=>{
 const m=JSON.parse(await readFile(configPath,'utf8'));
 const neg={rr:e(1,.9,1.1)},pos={rr:e(1.2,.8,1.6)};
 const diagnostics={controls:{nc_lab:neg,nc_prior:neg,nc_care:neg,pc_gi:pos,hyperkalemia:pos},testing:{weighted:{risk1:.7,risk0:.4,rd:e(.3,.2,.4),rr:e(1.75,1.2,2.1)}}};
 return {schema:'TW-analysis-1',stage,release_stage:stage==='diagnostics'?3:m.stage5_ref?5:4,
  source_version:version,source_hash:hash(data),implementation_hash:implementationHash,cohort_hash:cohortHash(data),model_config_hash:modelConfigHash(m),additional_inputs_hash:inputHash(stage,m),config_hash:hash(m),
  sap_ref:'QA',registration_ref:'QA',diagnostic_grade:'pass',
  primary:stage==='diagnostics'?{status:'diagnostics_only',diagnostics}:{status:'computed_review_required',confirmatory:true,diagnostics,main:structuredClone(main),bootstrap:{status:'available',successful:1000,requested:1000,rr_ci:[.8,2.3],rd_ci:[-.01,.03]}}};
};
test('empty and unconfigured books never invent zero risk. Saved changes update the discussion and no identifiers leak to exported formats',async()=>{
 const empty=studyReport(emptyData());assert.equal(empty.catalogue.length,32);
 assert.doesNotMatch(empty.notes.join(' '),/AKI|%/);
 const d=make();d.tables.patients[0].insurance='PRIVATE-FREE-TEXT';
 const m=studyReport(d,{version:7}),html=reportHtml(m);
 assert.match(html,/2 trường hợp AKI/);assert.match(html,/213 biến cố/);
 for(const value of [html,JSON.stringify(csvReport(m)),wordReport(m)['word/document.xml']])assert.doesNotMatch(value,/QA-001|PRIVATE-FREE-TEXT|NaN|undefined|Infinity/);
 const b=zipTextFiles(wordReport(m));assert.equal((new Uint8Array(await b.arrayBuffer()))[0],80);
 d.tables.labs.find(x=>x.value==='145').value='95';
 assert.match(reportHtml(studyReport(d)),/1 trường hợp AKI/);
 d.settings.study_start='';assert.doesNotMatch(studyReport(d).notes.join(' '),/trường hợp AKI/);
 const v=make();v.tables.patients.forEach(p=>p.data_through='2026-06-15');assert.equal(analyze(v).complete,0);
 assert.match(studyReport(v).notes.join(' '),/chưa tính được/);
});
test('stage, imprecision, bootstrap width and non-estimability control all report formats',()=>{
 const d=make();Object.assign(d.settings,{sap_ref:'QA',registration_ref:'QA',diagnostic_ref:'QA',locked:true});
 const r={schema:'TW-analysis-1',stage:'final',release_stage:4,source_version:4,source_hash:hash(d),config_hash:'unit',implementation_hash:'test',diagnostic_grade:'pass',sap_ref:'QA',registration_ref:'QA',
 primary:{main:structuredClone(main),bootstrap:{status:'available',rr_ci:[.8,2.3],rd_ci:[-.01,.03]},sensitivity:{tested_only:main}},validation:{arms:[{arm:'hiddenReview',interviews:1}]}};
 const run=()=>studyReport(d,{version:4,result:r});
 assert.match(run().discussion.join(' '),/chưa cùng xác định/);
 assert.match(run().discussion.join(' '),/10%/);
 assert.doesNotMatch(reportHtml(run()),/hiddenReview|Nghịch đảo/);
 r.release_stage=5;assert.match(reportHtml(run()),/hiddenReview/);
 r.primary.main.rr.lower=null;assert.match(run().discussion.join(' '),/Chưa ước lượng/);
 r.release_stage=3;r.stage='diagnostics';assert.doesNotMatch(reportHtml(run()),/hiddenReview|3,00%|1,50 \(/);
 assert.throws(()=>verifyRelease({...r,validation:null,primary:{groups:[{}]}},'diagnostics',{}),/giai đoạn 4/);
 r.release_stage=4;r.stage='final';r.source_version=2;assert.equal(run().stage,0);
 r.source_version=4;d.settings.locked=false;assert.equal(run().stage,0);
});
test('encrypted local analysis copies require same source, same implementation, independent checks and a prior diagnostic run',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'research-report-')),source=join(dir,'source.twdb'),config=join(dir,'cfg.json');
 try{
  const password=randomBytes(24).toString('hex');
  let session=await freshBook(password,'QA','QA');session=revised(session,make(),'QA','test');
  const initial=await seal(session);await writeFile(source,initial);await writeFile(config,JSON.stringify(model));
  assert.throws(()=>prepared(session.book,{...model,local:{}},'diagnostics'),/tham chiếu/);
  assert.throws(()=>prepared(session.book,model,'final'),/chẩn đoán/);
  const args={source,config,password,stage:'diagnostics'};
  const diagnosis=await offlineRun(args,fake);
  const dd=await unseal(await readFile(diagnosis),password);
  const m=studyReport(dd.book.data,{version:1,result:dd.book.analysis});
  assert.equal(m.stage,3);assert.match(m.discussion.join(' '),/vượt ngưỡng/);
  assert.throws(()=>revised(dd,dd.book.data,'QA','test'),/khóa/);
  assert.throws(()=>prepared(session.book,{...model,seed:3},'final',dd.book),/chẩn đoán/);
  const result=await offlineRun({...args,diagnosis,stage:'final'},fake);
  const rr=await unseal(await readFile(result),password);
  assert.equal(studyReport(rr.book.data,{result:rr.book.analysis,version:1}).stage,4);
  assert.deepEqual(await readFile(source),Buffer.from(initial));
  rr.book.data.tables.patients[0].insurance='X';
  await assert.rejects(unseal(await seal(rr),password),/khớp/);
  const changed=revised(session,session.book.data,'QA','test');
  await writeFile(source,await seal(changed));
  await assert.rejects(offlineRun({...args,stage:'final',diagnosis},fake),/chẩn đoán/);
  assert.ok(!(await readdir(dir)).some(p=>p.startsWith('.tw-run')));
 }finally{await rm(dir,{recursive:true,force:true});}
});
