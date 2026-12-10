import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmptyRecord,createDemoRecords,analyzeStudy} from '../public/engine.js';
import {aucScreeningRecords,duplicateAucPatients,collectSamples,sharedCaseStatus,buildBayesianDataset,datasetTableCsv} from '../public/shared-research.js';
import {validateRecord} from '../server/api.js';

function base(id='AUC-REAL-01'){
 const r=structuredClone(createDemoRecords()[0]);r.id=id;delete r.isDemo;
 r.sharedResearch={patientCode:'P-01',aucScope:'candidate',bayesianUse:'yes',rrtDuringEpisode:'no',ecmoDuringEpisode:'no',concentrations:[],rrtEvents:[],ecmoEvents:[],covariates:[]};
 return r;
}
test('legacy AUC records and Bayesian-only separation',()=>{
 const a=base(),b=base('AUC-REAL-02');b.sharedResearch.aucScope='bayesian_only';b.eligibility.adultIcu='no';
 const c=createEmptyRecord('AUC-LEGACY');
 assert.deepEqual(aucScreeningRecords([a,b,c]).map(x=>x.id),[a.id,c.id]);
 assert.equal(analyzeStudy([a,b],{}, {bootstrap:0}).counts.screened,1);
 assert.equal(buildBayesianDataset([a,b]).counts.selected,2);
});
test('same person with two first episodes blocks AUC analysis',()=>{
 const a=base(),b=base('AUC-REAL-02');
 assert.equal(duplicateAucPatients([a,b]).size,2);
 const analysis=analyzeStudy([a,b],{}, {bootstrap:0});
 assert.equal(analysis.counts.main,0);
 assert.equal(analysis.counts.sensitivity,0);
 b.eligibility.firstEpisode='no';
 assert.equal(duplicateAucPatients([a,b]).size,0);
});
test('trough-only outside ICU is not rejected for missing peak by shared readiness',()=>{
 const r=base();r.sharedResearch.aucScope='bayesian_only';r.eligibility.adultIcu='no';r.tdm.peakTime='';r.tdm.peakMgL='';
 const q=sharedCaseStatus(r);assert.equal(q.coreReady,true,JSON.stringify(q.reasons));assert.equal(q.sampleCount,1);
});
test('samples not duplicated; conflict and censoring flagged',()=>{
 const r=base();const time=r.tdm.troughTime,value=r.tdm.troughMgL;
 r.sharedResearch.concentrations=[{time,type:'trough',valueMgL:value,qualifier:'quantified'}];
 assert.equal(collectSamples(r).rows.length,2);
 r.sharedResearch.concentrations[0].valueMgL=value+1;
 assert.equal(collectSamples(r).rows.length,3);
 assert.equal(sharedCaseStatus(r).coreReady,false);
 r.sharedResearch.concentrations=[{time:'2026-03-03T08:00',type:'random',valueMgL:'',qualifier:'below_lloq'}];
 assert.equal(collectSamples(r).rows.at(-1).valueMgL,null);
});
test('missing data stays missing, explicit demo isolation and shared identifiers',()=>{
 const r=base();r.creatinines[0].value='';r.sharedResearch.concentrations.push({time:'2026-03-02T08:00',type:'random',qualifier:'below_lloq',valueMgL:''});
 const demo=createDemoRecords()[0];demo.sharedResearch={...r.sharedResearch};
 const data=buildBayesianDataset([r,demo]);
 assert.equal(data.counts.all,1);assert.equal(data.episodes[0].patientCode,'P-01');assert.equal(data.creatinines[0].value,null);
 assert.ok(data.samples.some(x=>x.valueMgL===null&&x.qualifier==='below_lloq'));
 assert.equal(buildBayesianDataset([r,demo],{includeDemo:true}).counts.all,1);
 assert.equal(buildBayesianDataset([r,demo],{includeDemo:true}).isDemo,true);
 assert.ok(datasetTableCsv([{x:'=SUM(1,2)'}]).includes("'=SUM"));
});
test('RRT/ECMO missing history is not declared ready',()=>{
 const r=base();r.sharedResearch.rrtDuringEpisode='yes';
 assert.equal(sharedCaseStatus(r).coreReady,false);
 r.sharedResearch.rrtEvents=[{modality:'CVVHD',start:'2026-03-01T08:00',end:'2026-03-02T08:00',effluentMlH:'2000'}];
 assert.equal(sharedCaseStatus(r).coreReady,true);
 assert.equal(buildBayesianDataset([r]).rrtEvents[0].effluentMlH,2000);
});
test('unselected cases not exported as Bayesian events',()=>{
 const r=base();r.sharedResearch.bayesianUse='unknown';
 const d=buildBayesianDataset([r]);assert.equal(d.counts.pending,1);assert.equal(d.episodes.length,0);assert.equal(d.infusions.length,0);
});
test('API accepts legacy and extended records; rejects malformed values',()=>{
 const r=base();assert.doesNotThrow(()=>validateRecord(r));
 const legacy=createEmptyRecord('AUC-LEGACY');assert.doesNotThrow(()=>validateRecord(legacy));
 r.sharedResearch.aucScope='bad';assert.throws(()=>validateRecord(r));
 r.sharedResearch.aucScope='candidate';r.sharedResearch.rrtEvents=[{effluentMlH:'not-number'}];assert.throws(()=>validateRecord(r));
});
