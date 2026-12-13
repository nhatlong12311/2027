// Optional end-to-end test with a real Rscript and synthetic encrypted files.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {demoData} from '../public/engine.mjs';
import {TABLES,emptyData} from '../public/schema.mjs';
import {freshBook,revised,seal,unseal} from '../local/vault.mjs';
import {offlineRun} from '../local/analyze.mjs';
import {studyReport,reportHtml,wordReport} from '../public/report.mjs';

function fixture(){
 const single=demoData(),d=emptyData();
 Object.assign(d.settings,single.settings,{ethics_ref:'TEST'});
 let seed=31415;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let j=0;j<400;j++){
  const id='TEST-'+j,group=j%2?'NSAID_SYSTEMIC':'PARACETAMOL',hasTest=rand()<.65;
  for(const [k,rows] of Object.entries(single.tables)){
   for(const row of rows.filter(z=>(z.patient_id||z.id)==='SIM-001')){
    const r=JSON.parse(JSON.stringify(row).replaceAll('SIM-001',id));
    if(k==='reviews')Object.assign(r,{age:String(40+Math.floor(23*rand())),egfr:String(65+40*rand())});
    if(k==='prescriptions'&&r.group==='NSAID_SYSTEMIC')Object.assign(r,{group,ingredient:j%2?'ibuprofen':'paracetamol'});
    if(k==='visits')r.sbp='120';
    if(k==='labs'&&r.value==='145'){
     if(!hasTest)continue;
     r.value=rand()<.42?'145':'95';
    }
    d.tables[k].push(r);
   }
  }
  const c={id:'C'+j,patient_id:id,index_date:'2026-06-01',verified:'yes',reviewer:'TEST',potassium:'4',proteinuria:'negative',ace_arb:'ACEI',diuretic_class:'thiazide'};
  for(const f of TABLES.covariates.fields)if(f.options.includes('no')&&!c[f.key])c[f.key]='no';
  d.tables.covariates.push(c);
 }
 return d;
}
const dir=await mkdtemp(join(tmpdir(),'tw-synthetic-'));
try{
 const password=randomBytes(16).toString('hex'),source=join(dir,'input.twdb'),config=join(dir,'test.json');
 const session=revised(await freshBook(password,'TEST','TEST'),fixture(),'TEST','Synthetic test');
 const cfg=JSON.parse(await readFile(new URL('../analysis/sap-config.example.json',import.meta.url)));
 Object.assign(cfg,{seed:211,maxit:2,bootstrap_min_success:.95,stage5_ref:'TEST',diagnostic_ref:'TEST',diagnostic_grade:'moderate',registration_ref:'TEST',sap_ref:'TEST',local:{independent_check_ref:'TEST',dictionary_ref:'TEST',lock_ref:'TEST'}});
 const v={N:200,a:50,n2:60,tp:30,fp:5,fn2:[1,2,1],tn2:[9,8,9],w2:[.2,.2,.6]};
 cfg.qba_input_json=join(dir,'test-qba.json');
 await writeFile(cfg.qba_input_json,JSON.stringify({approval_ref:'TEST',v1:{systemic:v,control:v,kappa_ratio_par:[.8,.9,1.1,1.2]},v2:{confirmed:5,possible:3,n:100},record_level:true,sensitivity:{control_beta:[30,20],ratio_trap:[.8,.9,1.1,1.2]}}));
 await writeFile(config,JSON.stringify(cfg));const original=await seal(session);await writeFile(source,original);
 const diagnosis=await offlineRun({source,password,config,stage:'diagnostics'});
 const a=(await unseal(await readFile(diagnosis),password)).book.analysis;
 assert.equal(a.release_stage,3);assert.equal(a.primary.main,undefined);assert.equal(a.primary.diagnostics.test_curve.length,31);
 console.log('PASS native encrypted diagnostic stage');
 const file=await offlineRun({source,password,config,stage:'final',diagnosis});
 const book=(await unseal(await readFile(file),password)).book;
 const {analysis:r,data,version}=book;
 assert.equal(r.release_stage,5);
 assert.equal(r.primary.bootstrap.status,'available');
 assert.equal(r.primary.main.n1+r.primary.main.n0,400);
 for(const k of ['baseline90','inpatient_all','add_n19','wash180','include_acute','para_opioid','episodes','days14','no_clinic','missing_flags','iptw']){
  const v=r.primary.sensitivity[k];assert.ok(v.rr?.estimate>0,k+' '+v.status);
 }
 const m=studyReport(data,{result:r,version});
 assert.equal(m.stage,5);
 assert.equal(r.qba.records.iterations,100000);
 assert.ok(r.qba.records.valid>0);
 assert.equal(r.qba.sensitivity.iterations,100000);
 assert.equal(r.primary.followup.curve.length,31);
 assert.ok(r.primary.followup.curve[30].systemic_high>0);
 for(const out of [reportHtml(m),wordReport(m)['word/document.xml']])assert.doesNotMatch(out,/NaN|Infinity|undefined|TEST-232/);
 assert.deepEqual(await readFile(source),Buffer.from(original));
 assert.equal((await readdir(dir)).length,5);
 console.log('PASS native encrypted stage 5, 400 synthetic people, '+r.primary.bootstrap.successful+' bootstrap successes, '+m.tables.length+' report sections');
}finally{await rm(dir,{recursive:true,force:true});}
