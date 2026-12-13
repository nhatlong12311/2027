import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyData,validateData,day} from '../public/schema.mjs';
import {demoData,alternativeCohorts,baselineScreen,buildRiskSets,outcome,prepareAnalysis} from '../public/engine.mjs';
import {studyReport,reportHtml,wordReport,csvReport} from '../public/report.mjs';
import {freshBook,revised,seal,unseal} from '../local/vault.mjs';
import {FRAME,OUTPUTS} from '../public/output-catalog.mjs';
import {verifyRelease} from '../analysis/run.mjs';
import {agreement} from '../validation.mjs';

function data(){
 const d=demoData();
 d.tables.covariates=d.tables.reviews.map((x,j)=>({id:'QA'+j,patient_id:x.patient_id,index_date:x.index_date,reviewer:'QA',verified:'yes'}));
 return validateData(d,{demo:true});
}
test('framework 1.0 order, columns, masked cells and labels in every format',()=>{
 const m=studyReport(emptyData());
 assert.deepEqual(m.tables.map(t=>t.id),OUTPUTS.map(x=>x[0]));
 const blank=m.tables.find(z=>z.id==='Bảng 3');
 assert.equal(blank.rows.length,11);assert.ok(blank.rows.every(row=>row.slice(1).every(x=>x==='—')));
 assert.equal(FRAME[39].names.length,11);assert.equal(FRAME[55].names.length,27);
 const d=data();
 Object.assign(d.settings,{locked:true,diagnostic_ref:'QA',sap_ref:'QA',registration_ref:'QA'});
 const main={rr:{estimate:1.4,lower:.8,upper:2},rd:{estimate:.01,lower:-.01,upper:.03},n1:200,n0:200,events1:9,events0:5,risk1:.035,risk0:.025};
 const r={schema:'TW-analysis-1',stage:'final',release_stage:5,source_version:1,source_hash:'test',config_hash:'test',implementation_hash:'test',registration_ref:'QA',sap_ref:'QA',diagnostic_grade:'moderate',
 primary:{main,sensitivity:{episodes:main},secondary:{hospital_aki:main}},s8:[{population:'ace_only',fit:main}],
 qba:{predictive_values:{interval:[.6,1.2,1.9],tipping_kappa:[.7,1.3,2]},otc:{main:{interval:[.65,1.1,1.9]}}}};
 const z=studyReport(d,{result:r,version:1});
 const t=id=>z.tables.find(x=>x.id===id);
 for(const [id,k] of [['Bảng 3',39],['Bảng 4',55],['Bảng S3',82],['Bảng S8',98]]){
  assert.deepEqual(t(id).cols,FRAME[k].cols);
  assert.equal(t(id).rows.length,FRAME[k].names.length);
 }
 assert.equal(t('Bảng 4').rows.find(x=>x[0]==='B4')[2],'400');
 assert.equal(t('Bảng 3').rows[0][7],'Thăm dò');
 for(const x of [reportHtml(z),wordReport(z)['word/document.xml'],JSON.stringify(csvReport(z))]){
  assert.match(x,/C7/);assert.match(x,/Q9/);assert.doesNotMatch(x,/SIM-001|NaN|Infinity|undefined/);
 }
 assert.throws(()=>verifyRelease({stage:'diagnostics',release_stage:3,s8:[]},'diagnostics',{}),/4/);
});
test('S15 append-only history survives encryption, export and reload, legacy serialization unchanged',async()=>{
 const pw='synthetic test passphrase',s=await freshBook(pw,'TEST','TEST');
 assert.equal(JSON.stringify(validateData(s.book.data)),JSON.stringify(s.book.data));
 const decision={date:'2026-12-14',section:'SAP 3.2',reason:'Nguồn tổng hợp',decider:'Q01',change:'Kiểm thử S15',phase:'before'};
 const v=revised(s,{...s.book.data,deviations:[decision]},'TEST','S15');
 const restored=await unseal(await seal(v),pw);
 assert.match(reportHtml(studyReport(restored.book.data)),/Kiểm thử S15/);
 assert.throws(()=>revised(v,s.book.data,'TEST','x'),/đính chính/);
 assert.throws(()=>validateData({...s.book.data,deviations:[{...decision,change:'=X'}]}),/S15/);
});
test('alternate cohorts reapply criteria and do not mutate the principal population',()=>{
 const d=data(); Object.assign(d.tables.prescriptions.find(x=>x.patient_id==='SIM-010'&&x.group==='NSAID_TOPICAL'),{group:'PARACETAMOL',route:'oral'});
 const n=prepareAnalysis(d,{demo:true}).rows.length;
 const alt=alternativeCohorts(d,{},{late:true,demo:true}).alternatives;
 assert.equal(alt.include_acute.rows.length,alt.wash180.rows.length+1);
 assert.equal(prepareAnalysis(d,{demo:true}).rows.length,n);
 const screen=baselineScreen(d);
 assert.equal(screen.excluded.length,1);
 assert.doesNotMatch(JSON.stringify(screen),/SIM-0/);
 const adm={id:'A',admit_time:'2026-06-02T08:00',primary_icd:'N19'};
 const b={procedures:[],admissions:[adm],labs:[{id:'L',admission_id:'A',setting:'inpatient',sample_time:'2026-06-03T10:00',kind:'creatinine',unit:'umol/L',value:'160'}]};
 const run=variant=>outcome(b,day('2026-06-01'),90,true,30,variant);
 assert.equal(run('').aki,false);assert.equal(run('add_n19').eventDay,1);assert.equal(run('inpatient_all').eventDay,2);
});
test('B1–B3 reconstruct separate clocks, allow future cases as controls, refuse unknown reviews',()=>{
 const d=data(),t=d.tables;
 for(const k in t)t[k]=t[k].filter(v=>['SIM-001','SIM-005','SIM-006'].includes(v.patient_id||v.id));
 for(const p of t.patients){p.last_enc_date='2026-06-01';p.sex='female';}
 for(const r of t.prescriptions)if(['ACEI','DIURETIC'].includes(r.group))r.days='85';
 const icd=Object.fromEntries(['diabetes','heart_failure','coronary','cerebrovascular','liver','copd'].map(k=>[k,['X00']]));
 const cfg={b_followup_tolerance_days:0,b_source:{approval_ref:'TEST',baseline:'entry',start:'day_after_entry',end:'definition_specific',drug_rule:'covered_at_index',tie_rule:'include_event_on_end',creat_window:'plus_minus_30',icd}};
 assert.equal(buildRiskSets(d,cfg).status,'review_required');
 for(const v of [...t.reviews])t.reviews.push({...v,id:v.id+'B',part:'B',index_date:'2026-05-12'});
 const result=buildRiskSets(validateData(d,{demo:true}),cfg);
 assert.equal(result.status,'ready');
 assert.deepEqual(result.rows.filter(v=>v.case).map(v=>v.definition),['B1','B1','B2','B3']);
 const future=result.rows.find(v=>v.definition==='B1'&&!v.case&&v.patient_id==='SIM-006');
 assert.equal(future.first_event,'2026-06-16');
 assert.ok(future.first_event>future.index_date);
 assert.equal(result.rows.find(v=>v.case&&v.definition==='B3').exposure,'current');
});
test('S12 agreement respects uninformative margins',()=>{
 const a=agreement([[true,true],[true,true],[false,false],[false,false]]);
 assert.equal(a.estimate,1);assert.equal(a.positive,1);assert.equal(a.negative,1);
 assert.equal(agreement([[true,true]]).estimate,undefined);
});
