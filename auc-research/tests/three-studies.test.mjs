import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDemoRecords,analyzeStudy,derivePatient} from '../public/engine.js';
import {schema,CRFCalc,BlindReview} from '../public/stop-crf.js';
import {stopDemo,stopErrors,unpack,pack,stopInventory,stopFiles,applyShared,sharedFill} from '../public/early-stop.js';
import {prospectiveAnalysis,combinedDemo} from '../public/prospective.js';
import {buildDatasetFiles,parseCsv} from '../public/reports.js';
import {analyzeBayesian,makeBayesianPlan,cohortPlan} from '../public/bayesian-validation.js';
import {buildBayesianDataset} from '../public/shared-research.js';
import {validateRecord} from '../server/api.js';
import {SupabaseStore} from '../server/supabase-store.js';
const fixture=()=>combinedDemo(stopDemo()).map((r,i)=>({...r,id:'AUC-SYNTH-'+i,isDemo:false}));
const locked={bayesianPlan:makeBayesianPlan({investigator:'TEST',approvalRef:'SYNTH',auditRef:'TEST-123',declaredBeforeTest:true,lockedAt:'2026-12-02T00:00:00Z'}),dataLockedAt:'2027-03-01T00:00:00Z'};
test('empty source CRF and offline widgets contain no old GitHub persistence',()=>{
 assert.equal(schema.sections.length,15);
 assert.deepEqual(schema,JSON.parse(readFileSync(new URL('../../dist/crf.json',import.meta.url))));
 assert.doesNotMatch(readFileSync(new URL('../public/stop-crf.js',import.meta.url),'utf8'),/localStorage|sessionStorage|fetch\(|\/api\/cases/);
 assert.equal(CRFCalc.instant('2027-02-29T12:15'),null);
});
test('screening, landmark and excluded episodes have different denominators; no automatic enrollment',()=>{
 const rs=fixture(),inv=stopInventory(rs);
 assert.deepEqual([inv.screened,inv.enrolled,inv.early,inv.continued],[4,3,1,1]);
 assert.equal(stopInventory(createDemoRecords(),{demo:true}).screened,0);
 assert.equal(stopInventory(stopDemo()).screened,0);
 rs[0].status='archived';rs[1].earlyStop.scope='no';
 assert.equal(stopInventory(rs).classified,0);
});
test('T0 uses the complete assessment, T24 is NOT 24 h from first dose; invalid decisions never counted',()=>{
 const [r]=fixture(),v=unpack(r);
 assert.equal(v.D07,'2027-01-03T14:00');assert.equal(v.D10,'2027-01-04T14:00');
 for(const modify of [s=>s.atT24='',s=>s.values.W02='1',s=>s.values.K06=v.D10,s=>s.values.K08=v.D10,
   s=>s.values.B06='2027-01-04T14:01',s=>s.values.D[0].D02d='0',s=>s.values.S10='0',
   s=>s.values.G06at='2027-01-04T15:00',s=>s.values.M04at=v.D10,s=>s.values.D[0].D01='2027-01-04T08:01']){
   const copy=structuredClone(r);modify(copy.earlyStop);
   assert.equal(stopInventory([copy]).classified,0,String(modify));
 }
});
test('duplicate screening numbers, patient codes and VAN codes block both episodes',()=>{
 for(const mutate of [r=>r.earlyStop.values.S01='01',r=>r.earlyStop.values.S14='VAN-001',r=>r.sharedResearch.patientCode='demo-pros-01']){
  const rs=fixture();mutate(rs[1]);const inv=stopInventory(rs);
  assert.equal(inv.classified,0);assert.throws(()=>stopFiles(inv),/trùng/);
 }
});
test('fill missing fields once, preserve conflicts, units, unknowns and independent review fields',()=>{
 const [r]=fixture(),v=unpack(r);
 v.A02='93';delete v.S02;delete v.B01;
 assert.ok(sharedFill(r,v).conflicts.includes('A02'));
 applyShared(r,v);applyShared(r,v);
 assert.equal(v.A02,'93');assert.equal(v.S02,'2027-01-01T08:00');
 assert.equal(v.B11.length,3);assert.equal(v.H08.length,2);assert.equal(v.H08[0].unit,'mgdl');
 v.B11.push({value:'UNK'});v.review1={J01:'R1'};v.reviewNote='SYNTH';
 v.blindCode='NC-123456789ABC';v.packet1='SYNTHETIC';v.packetEvidence=JSON.stringify(BlindReview.snapshot(v));
 r.earlyStop.values=pack(v);
 assert.equal(r.earlyStop.values.D10,undefined);assert.deepEqual(stopErrors(r),[]);
 const restored=unpack(validateRecord(r));assert.equal(restored.B11.at(-1).value,'UNK');assert.equal(restored.review1.J01,'R1');
 assert.equal(restored.D10,v.D10);assert.doesNotMatch(v.packetEvidence,/VAN-001|G07|G08|SYNTH-0/);
});
test('CSV dictionary, real vs demo, and landmark export preserve unknowns and do not copy private notes',()=>{
 const rs=fixture();rs[0].notes='UNRELATED';rs[0].earlyStop.values.Q07='=1+1';
 const files=stopFiles(stopInventory(rs));assert.equal(parseCsv(files['sangloc.csv']).length,4);
 assert.equal(parseCsv(files['chinh.csv']).length,3);
 assert.deepEqual(parseCsv(files['moc_t24.csv']).map(x=>x.nhom_t24),['1','0','']);
 assert.equal(parseCsv(files['lamsang.csv']).length,30);assert.equal(parseCsv(files['nhatky.csv']).length,42);
 assert.ok(files['hoantat.csv'].includes("'=1+1"));assert.ok(!JSON.stringify(files).includes('UNRELATED'));
 assert.throws(()=>stopFiles(stopInventory(stopDemo(),{demo:true})),/minh họa/);
});
test('one episode contributes to all three projects without changing retrospective counts',()=>{
 const rs=fixture();
 assert.equal(analyzeStudy(rs,{}, {bootstrap:0}).counts.screened,0);
 assert.equal(analyzeBayesian(rs,{lockedPlan:locked.bayesianPlan,bootstrap:0}).predictions.length,0);
 assert.equal(cohortPlan(rs).counts.temporal_test,0);
 const a=prospectiveAnalysis(rs,locked);assert.equal(a.auc.n,1);
 assert.equal(a.bayesian.groups[2].n,2);assert.equal(stopInventory(rs).early,1);
 assert.equal(a.bayesian.predictions.every(p=>p.modelId===locked.bayesianPlan.modelId&&!p.fitIds.includes(p.targetId)),true);
 assert.equal(buildBayesianDataset(rs).episodes.length,1);
 assert.equal(buildBayesianDataset(rs).episodes[0].collectionMode,'prospective');
 rs[0].earlyStop.values.G07='3';assert.equal(stopInventory(rs).early,0);
 assert.equal(prospectiveAnalysis(rs,locked).auc.target,a.auc.target);
});
test('prospective Bayesian needs both locks and prior before enrollment, no overlap with past or post-lock draws',()=>{
 const [r]=fixture();
 for(const s of [{},{dataLockedAt:locked.dataLockedAt},{bayesianPlan:locked.bayesianPlan},
   {...locked,bayesianPlan:{...locked.bayesianPlan,lockedAt:r.sharedResearch.prospectiveAt}},
   {...locked,dataLockedAt:'2027-01-01T03:00:00Z'}]){
    assert.equal(prospectiveAnalysis([r],s).bayesian.predictions.length,0);
 }
 const old=structuredClone(r);old.id='AUC-OLD';old.sharedResearch.collectionMode='';
 assert.equal(prospectiveAnalysis([old,r],locked).bayesian.predictions.length,0);
 assert.equal(prospectiveAnalysis([old,r],locked).auc.n,0);
 r.sharedResearch.prospectiveAt=r.tdm.peakTime;
 assert.equal(derivePatient(r).eligibleMain,false);
 assert.ok(prospectiveAnalysis([r],locked).bayesian.predictions.every(p=>Date.parse(p.targetTime)>Date.parse(r.tdm.peakTime)));
 r.sharedResearch.shiftedDates='yes';assert.equal(prospectiveAnalysis([r],locked).bayesian.predictions.length,0);
});
test('legacy AUC results and exports exclude archived cases, use duplicate flags and keep early stop fields out',async()=>{
 const rs=createDemoRecords().slice(0,3);
 for(const r of rs){r.sharedResearch={patientCode:'DUP'};r.earlyStop=stopDemo()[0].earlyStop;}
 rs[2].status='archived';const all=[...rs,...combinedDemo(stopDemo())];
 const files=await buildDatasetFiles(all,{isDemo:true,bootstrapReplicates:200});
 const a=JSON.parse(files['analysis.json']);assert.equal(a.counts.screened,2);assert.equal(a.counts.main,0);
 assert.ok(parseCsv(files['derived-results.csv']).every(r=>r.eligibleMain==='false'));
 assert.doesNotMatch(files['backup.json'],/earlyStop|VAN-001|AUC-DEMO-STOP/);
});
test('same API round trip and revision, isolation and whole-store lock for the third study',async()=>{
 let row;const store=new SupabaseStore({read:async actor=>actor==='a'?row:null,cas:async(actor,n,payload)=>{row={version:n+1,payload};return true;}});
 const [r]=fixture();const saved=await store.saveRecord('a',r,0);
 assert.equal(saved.revision,1);assert.equal(stopInventory((await store.state('a')).records).classified,1);
 assert.deepEqual((await store.state('b')).records,[]);
 await assert.rejects(store.saveRecord('a',r,0),e=>e.status===409);
 await store.saveSettings('a',locked,0);await assert.rejects(store.saveRecord('a',r,1),e=>e.status===409);
 await assert.rejects(store.saveRecord('b',stopDemo()[0],0),e=>e.status===400);
});
