import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {carkeetFactors,carkeetLimits} from '../public/statistics-exact.js';
import {modelMetrics,analyzeStudy,createDemoRecords,derivePatient,parseTime,statUtils,earlyExposure} from '../public/engine.js';
const reference=JSON.parse(fs.readFileSync(new URL('./fixtures/carkeet-scipy.json',import.meta.url),'utf8'));
const close=(a,b,tol=2e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} vs ${b}`);
for(const r of reference.rows)test(`Carkeet factors match independent SciPy adaptive quadrature and noncentral-t, n=${r.n}`,()=>{
  const f=carkeetFactors(r.n);
  close(f.pair.inner,r.pair[0]);close(f.pair.outer,r.pair[1]);
  close(f.individual.inner,r.individual[0]);close(f.individual.outer,r.individual[1]);
  assert.equal(f.coverageP,.95);assert.equal(f.confidence,.95);
});
test('Carkeet published PEFR example reproduces Table 1 and Table 2 without conflating their scope',()=>{
  const ci=carkeetLimits(-2.1,38.8,17),f=ci.factors;
  assert.equal(f.pair.inner.toFixed(4),'1.4900');assert.equal(f.pair.outer.toFixed(4),'3.0824');
  assert.equal(f.individual.inner.toFixed(4),'1.3150');assert.equal(f.individual.outer.toFixed(4),'3.1483');
  close(ci.ciHigh[0],55.71167425166);close(ci.ciHigh[1],117.497504803892);
  close(ci.ciLow[0],-121.697504803892);close(ci.ciLow[1],-59.91167425166);
  assert.notDeepEqual(ci.ciHigh,ci.individual.ciHigh);
});
test('Carkeet ratio intervals transform the exact log-scale endpoints once',()=>{
  const plain=carkeetLimits(.12,.3,97),ratio=carkeetLimits(.12,.3,97,{logScale:true});
  for(const key of ['ciLow','ciHigh'])for(let i=0;i<2;i++)close(ratio[key][i],Math.exp(plain[key][i]));
});
test('sample-size limits and observed zero variance are explicit',()=>{
  assert.equal(carkeetFactors(1),null);assert.deepEqual(carkeetLimits(1,null,1).ciLow,[null,null]);
  const zero=carkeetLimits(.2,0,12,{logScale:true});assert.equal(zero.status,'zero_variance');assert.ok(zero.note);
  close(zero.ciHigh[0],Math.exp(.2));close(zero.ciLow[1],Math.exp(.2));
});
test('cached confidence factors cannot be mutated by consumers',()=>{
  const f=carkeetFactors(17);f.pair.inner=0;assert.equal(carkeetFactors(17).pair.inner.toFixed(4),'1.4900');
});
function points(){return [.55,.72,.9,1,1.04,1.11,1.22,1.49].map((ratio,i)=>({id:'AUC-'+i,pk:{aucSs:500,aucTdm:450},renal:{crcl:70+i},predictions:{goti:{auc:500*ratio,cl:2000/(500*ratio)}},alternatePredictions:{}}));}
test('Carkeet uncertainty is present even with bootstrap disabled and independent of bootstrap seed',()=>{
  const a=modelMetrics(points(),'goti',{bootstrap:0}),b=modelMetrics(points(),'goti',{bootstrap:73,seed:999});
  assert.deepEqual(a.blandAltman.ciLow,b.blandAltman.ciLow);assert.deepEqual(a.blandAltman.ciHigh,b.blandAltman.ciHigh);
  assert.equal(a.blandAltman.carkeet.scope,'pair');assert.ok(a.blandAltman.carkeet.calculation.includes('Carkeet'));
  assert.ok(a.blandAltman.ciLow.every(Number.isFinite));assert.deepEqual(a.ci.mdpe,[null,null]);
  assert.ok(b.ci.mpe.every(Number.isFinite));assert.ok(b.ci.mape.every(Number.isFinite));
  assert.equal(a.predictedCl.n,8);assert.equal(a.predictedAuc.n,8);
});
test('every predefined subgroup and sensitivity analysis returns complete confidence methods',()=>{
  const a=analyzeStudy(createDemoRecords(),{},{includeDemo:true,bootstrap:30});
  for(const set of [...a.subgroups,...a.sensitivity])for(const m of set.models){
    assert.equal(m.bootstrapReplicates,30);assert.equal(m.blandAltman.ciScope,'pair');
    if(m.n>=2){assert.ok(m.ci.mdpe.every(Number.isFinite));assert.ok(m.blandAltman.ciLow.every(Number.isFinite));}
  }
  const ss=a.sensitivity.find(s=>s.key==='ss_outcome');assert.equal(ss.regression.outcome,'aucSs');assert.equal(ss.groupComparisons.length,8);
  assert.ok(a.sourceRuleSensitivity.every(s=>s.status==='not_estimable'));
});
const fixture=()=>{const r=createDemoRecords()[1];r.id='AUC-FOLLOWUP';delete r.isDemo;return r;};
const local=t=>new Date(t+7*3600000).toISOString().slice(0,16);
test('AKI remains unassessable without known treatment/follow-up coverage',()=>{
  const r=fixture(),a=derivePatient(r);assert.equal(a.renal.aki.observed,null);assert.equal(a.renal.aki.status,'not_assessable');
  assert.equal(a.eligibleMain,true);
});
test('documented creatinine rise during treatment remains detected with incomplete follow-up',()=>{
  const r=fixture(),start=parseTime(r.doses[0].start),base=r.creatinines[0].value;
  r.renalFollowup={treatmentEnd:local(start+7*24*3600000),observedThrough:local(start+60*3600000),complete:'no'};
  r.creatinines.push({time:local(start+50*3600000),value:base+.32,unit:'mg/dL'});
  const a=derivePatient(r);assert.equal(a.renal.aki.observed,true);assert.equal(a.renal.aki.assessmentComplete,false);
  assert.equal(a.eligibleMain,true,'Later AKI does not retroactively change pre-TDM stability');
});
test('a creatinine rise after treatment end is not counted as on-treatment AKI',()=>{
  const r=fixture(),start=parseTime(r.doses[0].start),end=start+48*3600000;
  r.renalFollowup={treatmentEnd:local(end),observedThrough:local(end+24*3600000),complete:'yes'};
  r.creatinines.push({time:local(end+20*3600000),value:3,unit:'mg/dL'});
  const a=derivePatient(r);assert.equal(a.renal.aki.observed,false);assert.equal(a.renal.aki.assessmentComplete,true);
});
test('complete stored follow-up supports no observed AKI without claiming etiologic safety',()=>{
  const r=fixture(),start=parseTime(r.doses[0].start);
  r.renalFollowup={treatmentEnd:local(start+48*3600000),observedThrough:local(start+48*3600000),complete:'yes'};
  const a=analyzeStudy([r],{}, {bootstrap:0}),k=a.akiSummary.byCohort.find(c=>c.key==='main');
  assert.equal(k.notObserved,1);assert.equal(k.observed,0);assert.equal(k.assessed,1);assert.equal(k.percent,0);assert.equal(a.akiSummary.descriptiveOnly,true);
});
test('early-exposure analysis uses only actual complete 24-hour histories and reports missing denominators',()=>{
  const r=fixture();r.regimen.historyCompleteThrough=r.tdm.troughTime;
  const a=analyzeStudy([r],{}, {bootstrap:0});assert.equal(a.earlyExposure.n,1);
  r.regimen.historyCompleteThrough=r.doses[0].start;
  const b=analyzeStudy([r],{}, {bootstrap:0});assert.equal(b.counts.main,0);assert.equal(b.earlyExposure.n,0);
});
test('small early-exposure samples use exact permutation p-values matching independent SciPy, including ties',()=>{
  const cases=[
    {x:[1,2,3],y:[10,20,30],rho:1,p:1/3,permutations:6},
    {x:[1.76405235,.40015721,.97873798,2.2408932,1.86755799,-.97727788],y:[2.71414076,.2488,.87551913,2.6514917,2.01160156,.47699563],rho:.7714285714285715,p:.10277777777777777,permutations:720},
    {x:[1,1,2,3,4],y:[4,2,2,1,3],rho:-.23684210526315794,p:.7333333333333333,permutations:120},
  ];
  for(const c of cases){const a=earlyExposure(c.x.map((v,i)=>({id:'X'+i,dosing:{firstDoseMgKg:v},pk:{auc024:c.y[i]}})));close(a.rho,c.rho);close(a.p,c.p);assert.equal(a.pMethod,'exact_permutation');assert.equal(a.permutations,c.permutations);}
});
test('screening totals are not manufactured from the entered patients',()=>{
  const r=fixture(),a=analyzeStudy([r],{}, {bootstrap:0});assert.equal(a.screening.totalIcuVancomycin,null);
  const s={screeningTotalIcuVancomycin:150,screeningWithTdmPair:110,screeningSource:'Sổ',screeningVerifiedBy:'Reviewer',screeningDate:'2027-01-03'};
  const b=analyzeStudy([r],s,{bootstrap:0});assert.equal(b.screening.totalIcuVancomycin,150);assert.equal(b.screening.entered,1);
});
