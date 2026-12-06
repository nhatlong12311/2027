import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// The repository also retains its older CommonJS study; isolate the ESM engine.
const code=fs.readFileSync(new URL('../public/engine.js',import.meta.url),'utf8');
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {number,parseTime,category,createEmptyRecord,createDemoRecords,derivePatient,analyzeStudy,modelMetrics,statUtils}=m;
const approx=(actual,expected,tol=1e-9)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} vs ${expected}`);
const realFixture=()=>{const r=createDemoRecords()[1];r.id='AUC-REAL-001';delete r.isDemo;return r;};

test('empty numeric fields stay missing, while numeric zero remains a real number',()=>{
 for(const v of ['',null,undefined,'  ',false,true,'NA','bad'])assert.equal(number(v),null);
 assert.equal(number('0'),0);assert.equal(number('0.75'),.75);
});
test('datetimes reject invalid calendar values and use UTC+07 regardless of device',()=>{
 assert.equal(parseTime('2026-02-30T12:00'),null);assert.equal(parseTime('2026-01-01T24:00'),null);
 assert.equal(parseTime('2026-01-01T12:00+15:00'),null);
 assert.equal(parseTime('2026-01-01T12:00'),Date.parse('2026-01-01T05:00:00Z'));
 assert.equal(parseTime('2026-01-01'),null);
});
test('AUC category boundaries preserve 400 and 600 inside target',()=>{
 assert.equal(category(399.999),'under');assert.equal(category(400),'target');assert.equal(category(600),'target');assert.equal(category(600.001),'over');
 assert.equal(category(null),null);assert.equal(category(0),null);assert.equal(category(Infinity),null);
});
test('an empty record has no scientific estimate and cannot enter either cohort',()=>{
 const d=derivePatient(createEmptyRecord('AUC-001'));assert.equal(d.eligibleMain,false);assert.equal(d.eligibleSensitivity,false);
 for(const k of ['ke','vd','cl','aucTdm','aucSs'])assert.equal(d.pk[k],null);
 assert.equal(d.renal.stable,null);assert.ok(d.missingFields.length>0);
});
test('demo dataset is reproducible and cannot enter real analysis by default',()=>{
 assert.deepEqual(createDemoRecords(),createDemoRecords());
 const a=analyzeStudy(createDemoRecords(),{}, {bootstrap:0});assert.equal(a.counts.screened,0);assert.equal(a.counts.demoExcluded,24);assert.equal(a.models[0].mdpe,null);
 const stripped=createDemoRecords().map(r=>({...r,isDemo:false}));assert.equal(analyzeStudy(stripped,{}, {bootstrap:0}).counts.main,0);
 const demo=analyzeStudy(createDemoRecords(),{}, {includeDemo:true,bootstrap:0});assert.equal(demo.counts.main,21);assert.equal(demo.counts.sensitivityOnly,2);assert.equal(demo.isDemo,true);
});
test('duplicate IDs are excluded rather than counted twice',()=>{
 const r=realFixture(),a=analyzeStudy([r,structuredClone(r)],{}, {bootstrap:0});assert.equal(a.counts.main,0);assert.ok(a.records.every(d=>d.hardExclusionReasons.some(x=>x.includes('Trùng mã'))));
});
test('out-of-assay concentrations and invalid trough order block the cohort',()=>{
 const r=realFixture();r.tdm.lloq=100;assert.equal(derivePatient(r).eligibleMain,false);
 const q=realFixture();q.tdm.troughTime=q.tdm.nextDoseStart;assert.equal(derivePatient(q).eligibleSensitivity,false);
});
test('renal comparison uses baseline only for the a-priori equation',()=>{
 const r=realFixture(),a=derivePatient(r);r.creatinines[1].value=4;const b=derivePatient(r);
 assert.equal(a.renal.crcl,b.renal.crcl);assert.equal(a.predictions.goti.auc,b.predictions.goti.auc);
 assert.equal(b.renal.stable,false);assert.equal(b.eligibleMain,false);assert.equal(b.eligibleSensitivity,true);
});
test('unknown loading-documentation remains missing when inference does not establish a load',()=>{
 const r=realFixture();r.regimen.loadingDocumented='';r.doses[0].amountMg=r.regimen.maintenanceDoseMg;const d=derivePatient(r);
 assert.equal(d.dosing.loading,null);assert.equal(d.dosing.loadingCategory,null);
 const a=analyzeStudy([r],{}, {bootstrap:0});assert.equal(a.categorical.find(c=>c.key==='loading').denominator,0);
 r.regimen.loadingDocumented='no';assert.equal(derivePatient(r).dosing.loading,false);
});
test('reviewed status needs an actual reviewer and valid confirmation time',()=>{
 const r=realFixture();r.reviewedBy='';assert.equal(derivePatient(r).reviewed,false);r.reviewedBy='LS1';r.reviewedAt='bad';assert.equal(derivePatient(r).reviewed,false);
});
test('Wilson intervals match known exact numerical values and missing denominator is null',()=>{
 approx(statUtils.wilson(50,100)[0],40.38315303659956,1e-9);approx(statUtils.wilson(50,100)[1],59.61684696340044,1e-9);
 assert.deepEqual(statUtils.wilson(0,0),[null,null]);approx(statUtils.wilson(0,10)[1],27.75327998628892,1e-8);
});
test('prediction metrics use reference denominator and inclusive F20/F30 boundaries',()=>{
 const rows=[400,500,650,1000].map((pred,i)=>({id:String(i),pk:{aucSs:500},predictions:{rodvold:{auc:pred}},renal:{crcl:100}}));
 const x=modelMetrics(rows,'rodvold');assert.equal(x.mdpe,15);assert.equal(x.mdape,25);assert.equal(x.f20,50);assert.equal(x.f30,75);assert.equal(x.accuracy,50);
 approx(x.rmse,Math.sqrt(70625));assert.deepEqual(x.confusion,[[0,0,0],[0,2,2],[0,0,0]]);assert.equal(x.kappa,0);
});
test('Bland–Altman uses geometric bias and log-scale limits, not arithmetic ratios',()=>{
 const ratios=[.5,1,2],rows=ratios.map((v,i)=>({id:String(i),pk:{aucSs:500},predictions:{goti:{auc:500*v}},renal:{crcl:100}}));
 const x=modelMetrics(rows,'goti');approx(x.blandAltman.biasRatio,1);approx(x.blandAltman.loaLow,Math.exp(-1.96*Math.LN2));approx(x.blandAltman.loaHigh,Math.exp(1.96*Math.LN2));
});
test('bootstrap confidence intervals are deterministic for the same patient data and seed',()=>{
 const a=analyzeStudy([realFixture(),{...realFixture(),id:'AUC-REAL-002'}],{seed:42},{bootstrap:100});
 const b=analyzeStudy([realFixture(),{...realFixture(),id:'AUC-REAL-002'}],{seed:42},{bootstrap:100});assert.deepEqual(a.models.map(x=>x.ci),b.models.map(x=>x.ci));
 assert.equal(a.models[0].bootstrapReplicates,100);
});
test('nonfinite predictions are omitted rather than crashing confusion tables',()=>{
 const rows=[{id:'bad',pk:{aucSs:500},predictions:{goti:{auc:Infinity}},renal:{crcl:100}}];assert.equal(modelMetrics(rows,'goti').n,0);
});
test('linear weighted kappa returns one for diagonal classifications and null for one invariant category',()=>{
 assert.equal(statUtils.weightedKappa([[2,0,0],[0,3,0],[0,0,4]]),1);assert.equal(statUtils.weightedKappa([[0,0,0],[0,3,0],[0,0,0]]),null);
});
test('Wilcoxon conditional sign distribution handles ties and excludes zero differences',()=>{
 approx(statUtils.wilcoxonSignedRank([1,2,3,4,5]).p,.0625);approx(statUtils.wilcoxonSignedRank([1,1,1]).p,.25);
 const x=statUtils.wilcoxonSignedRank([0,0,1,1,1]);assert.equal(x.n,3);assert.equal(x.p,.25);
 assert.equal(statUtils.wilcoxonSignedRank([0,0]).p,1);
});
test('McNemar two-sided mid-p is distinct from conditional exact p',()=>{
 assert.equal(statUtils.mcnemarMidP(0,0).p,1);approx(statUtils.mcnemarMidP(8,0).p,1/256);approx(statUtils.mcnemarMidP(3,1).p,.375);
});
test('Holm correction is monotonic in sorted p values and leaves nulls missing',()=>{
 assert.deepEqual(statUtils.holm([.04,.01,.03,null]),[.06,.03,.06,null]);
});
test('multivariable analysis is not generated for small or singular datasets',()=>{
 const one=derivePatient(realFixture());assert.equal(statUtils.regression([one]).status,'not_estimable');
 const copies=Array.from({length:100},()=>structuredClone(one));assert.equal(statUtils.regression(copies).status,'not_estimable');
 assert.match(statUtils.regression(copies).reason,/không biến thiên/);
 assert.equal(statUtils.multinomial(copies).status,'not_estimable');
});
test('nephrotoxin empty checkbox set is missing, not documented absence',()=>{
 const r=realFixture();r.patient.nephrotoxins=[];let a=analyzeStudy([r],{}, {bootstrap:0});assert.equal(a.categoricalBreakdowns.find(x=>x.key==='nephrotoxins').missing,1);
 r.patient.nephrotoxins=['none'];a=analyzeStudy([r],{}, {bootstrap:0});assert.equal(a.categoricalBreakdowns.find(x=>x.key==='nephrotoxins').missing,0);
});
test('subgroup and exposure tables have explicit denominators and do not invent missing values',()=>{
 const a=analyzeStudy([],{}, {bootstrap:0});assert.ok(a.categories.every(x=>x.percent===null&&x.ci.every(v=>v===null)));
 assert.ok(a.firstDoseGroups.every(x=>x.n===0));assert.ok(a.comparisons.every(c=>c.wilcoxon.p===null&&c.f20.p===null));assert.equal(a.troughAucCrossTab.targetBandConcordance.percent,null);
});
