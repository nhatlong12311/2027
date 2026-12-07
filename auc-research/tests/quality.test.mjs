import test from 'node:test';
import assert from 'node:assert/strict';
import {selectAuditSample,summarizeQuality} from '../public/study-quality.js';
import {createEmptyRecord} from '../public/engine.js';
import {validateRecord,validateSettings} from '../server/api.js';

test('10% audit selection is reproducible, input-order invariant, and without replacement',()=>{
 const r=Array.from({length:97},(_,i)=>createEmptyRecord(`AUC-${i+1}`));
 const a=selectAuditSample(r,2027,'2026-12-07');
 const b=selectAuditSample([...r].reverse(),2027,'2026-12-07');
 assert.equal(a.ids.length,10);assert.equal(new Set(a.ids).size,10);assert.deepEqual(a,b);
 assert.notDeepEqual(a.ids,selectAuditSample(r,2028).ids);
});
test('audit cannot be complete merely because cases were marked reviewed',()=>{
 const r=[createEmptyRecord('AUC-001')];r[0].status='reviewed';r[0].reviewedBy='collector';
 const settings={auditSelection:selectAuditSample(r)};
 assert.equal(summarizeQuality(r,settings).complete,false);
 r[0].quality={collector:'A',independentReviewer:'A',independentReviewedAt:'2026-12-07',discrepancyDetected:'no'};
 assert.equal(summarizeQuality(r,settings).complete,false);
 r[0].quality.independentReviewer='B';assert.equal(summarizeQuality(r,settings).complete,true);
 r[0].quality.discrepancyDetected='yes';assert.equal(summarizeQuality(r,settings).complete,false);
 r[0].quality.resolutionCompleted='yes';r[0].quality.discrepancyResolution='Đối chiếu giờ truyền và sửa theo phiếu gốc.';
 assert.equal(summarizeQuality(r,settings).complete,true);
 r.push(createEmptyRecord('AUC-002'));assert.equal(summarizeQuality(r,settings).selectionCurrent,false);
});
test('extended laboratory and independent-review fields survive validation',()=>{
 const r=createEmptyRecord('AUC-001');r.renalFollowup={creatinineAssay:'Enzym',complete:'unknown',treatmentEnd:'',observedThrough:''};
 r.patient.microbiology='S. aureus';r.patient.micMethod='BMD';r.creatinines=[{time:'2026-01-01T08:00',value:1,unit:'mg/dL',assay:'Enzym'}];
 assert.deepEqual(validateRecord(r),r);
});
test('screening denominators and independent audit cannot change behind data lock',()=>{
 assert.throws(()=>validateSettings({screeningTotalIcuVancomycin:30,screeningWithTdmPair:31},{}),/không thể/);
 assert.throws(()=>validateSettings({dataLockedAt:'2026-12-07',screeningTotalIcuVancomycin:31},{dataLockedAt:'2026-12-07',screeningTotalIcuVancomycin:30}),/đã khóa/);
 assert.equal(validateSettings({screeningTotalIcuVancomycin:'',screeningWithTdmPair:''},{}).screeningTotalIcuVancomycin,'');
});
