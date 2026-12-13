import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newRegistry,appendReview,worklist,defs,validateReview,needsArb} from '../public/review.mjs';
const index_date='2026-06-01',date='2026-07-01';
const B={index_date,scr_base:'80',batch:'1',order:'1',double_abstract:'1'};
const F={index_date,f_eligible:'1',attempts:[],f_consent:'2',f_consent_date:date,f_mode:'1',f_respondent:'1',f_status:'1'};
const input=fields=>Object.fromEntries(fields.map(f=>[f.key,f.type==='repeat'?[]:!f.required?'':f.type.includes('|')?f.type.split(' ')[0]:f.type==='date'?date:'1']));
const form=t=>input(defs[t][2]);
const row=(t,k)=>input(defs[t][2].find(f=>f.key===k).fields);
const C={...form('C'),scr:[{...row('C','scr'),scr_unit:'2',scr_note:'MASKED TEXT'}],c4_any:'0'};
const D={...form('D'),d4_onset_date:date,d4_stage:'1',d2_peak:'160',d2_peak_date:date};
const G={...form('G'),meds:[row('G','meds')]};
function trial(key='V1-A1B2',demo=false){
 let r=newRegistry();
 return {submit:(type,id,values,role=defs[type][0],ack=false)=>r=appendReview(r,role,id,{type,key,values,ack},demo),
 tasks:(type,id)=>worklist(r,defs[type][0],id).tasks};
}
test('B–D5: double extraction, protected fields, blind dual review and arbitration',()=>{
 const {tasks,submit}=trial();
 assert.throws(()=>submit('B','M',B,'reviewer'));assert.throws(()=>submit('B','M',{...B,arm:'a'}));
 submit('B','M',B);submit('C','A1',C);assert.throws(()=>submit('C','A1',C));
 assert.deepEqual(tasks('D','DOC1'),[]);submit('C','A2',C);
 const view=tasks('D','DOC1');assert.equal(view[0].context.abstracts[0].scr[0].umol,88.4);
 assert.doesNotMatch(JSON.stringify(view),/MASKED|A1"|study_id|arm|actor|ratings|algorithm/);
 const x=submit('D','DOC1',D);assert.equal(x.entries.at(-1).v.d2_ratio,2);
 assert.deepEqual(tasks('D','DOC2'),view);assert.throws(()=>submit('D','DOC1',D));
 assert.deepEqual(tasks('D5','ARB'),[]);
 submit('D','DOC2',{...D,d4_class:'3',d4_not_reason:'1',d4_stage:'',d4_onset_date:''});
 assert.deepEqual(tasks('D5','ARB')[0].context.ratings,['1','3']);assert.deepEqual(tasks('D5','DOC1'),[]);
 submit('D5','ARB',form('D5'));assert.deepEqual(tasks('D5','OTHER'),[]);
 assert.equal(needsArb(['1','2']),false);assert.equal(needsArb(['4','4']),true);
});
test('C/D: window, outlier confirmation, masking and unavailable record',()=>{
 const {submit}=trial();submit('B','M',B);
 const edit=x=>({...C,scr:[{...C.scr[0],...x}]});
 assert.throws(()=>submit('C','A1',edit({scr_note:'NSAID'})));
 assert.throws(()=>submit('C','A1',edit({scr_date:'2026-08-01'})));
 assert.throws(()=>submit('C','A1',edit({scr_unit:'1'})),/Đánh dấu/);
 submit('C','A1',edit({scr_unit:'1'}),'abstractor',true);
 const x=submit('C','A2',{...C,chart_found:'3'});
 assert.deepEqual(x.entries.at(-1).v,{chart_found:'3',abs_date:date});
 assert.throws(()=>submit('D','R',{...D,d4_onset_date:index_date}));
});
test('F/G: refusal, witness, eligibility, attempts and closed interview window',()=>{
 const {submit,tasks}=trial('V2-XYZ1');
 assert.throws(()=>submit('G','PV',G));
 assert.throws(()=>submit('F','DP',{...F,f_consent:'1'}));assert.throws(()=>submit('F','DP',{...F,f_eligible:'0'}));
 assert.throws(()=>submit('F','DP',{...F,attempts:[{f_try_result:'5',f_try_date:date,f_try_time:'10:00'}]}));
 submit('F','DP',{...F,f_consent:'3',f_status:'4'});assert.equal(tasks('G','PV').length,0);
 const other=trial('V2-XYZ2');other.submit('F','DP',{...F,f_consent_date:index_date});
 assert.throws(()=>other.submit('G','PV',{...G,g12_date:'2026-06-25'}));
 assert.throws(()=>other.submit('G','PV',{...G,g12_date:'2026-07-07'}));
 other.submit('G','PV',{...G,g12_date:'2026-06-26'});
 assert.equal(validateReview('G',{...G,g12_date:'2026-07-06'},{index_date,consent:date}).v.f_day,35);
});
test('G/H: one classification per item, longest exposure, unknown products flagged separately',()=>{
 const {submit,tasks}=trial('V2-XYZ3');
 submit('F','DP',F);submit('G','PV',{...G,meds:[G.meds[0],{...G.meds[0],g9_days:'3',g9_source:'2'}]});
 assert.deepEqual(Object.keys(tasks('H','DS')[0].context),['meds']);
 assert.throws(()=>submit('H','DS',form('H')));
 const m=row('H','classifications');
 const v=submit('H','DS',{...form('H'),classifications:[m,m]}).entries.at(-1).v;
 assert.equal(v.v2_nsaid_def,true);assert.equal(v.v2_nsaid_poss,false);assert.equal(v.v2_source,'2');assert.equal(v.v2_days_max,'3');
 const z=validateReview('H',{...form('H'),classifications:[{...m,h_class:'5'}]},{meds:G.meds,use:'-98'}).v;
 assert.equal(z.v2_nsaid_poss,true);assert.equal(z.v2_nsaid_def,false);assert.equal(z.v2_took_index,null);
});
test('E/I: QC needs all three thresholds, append-only history, SIM isolation',()=>{
 const e={...form('E'),n_fields:'100',different:'5',p0:'95',p1:'100',k2:'0.75'};
 assert.equal(validateReview('E',e).v.pass,true);assert.equal(validateReview('E',{...e,different:'6'}).v.pass,false);
 assert.equal(validateReview('E',{...e,k2:'0.74'}).v.pass,false);
 assert.throws(()=>trial('SIM-QC1').submit('E','M',e));assert.throws(()=>trial('QC1',true).submit('E','M',e));
 const {submit}=trial('SIM-QC1',true);const r=submit('I','M',form('I'));assert.equal(submit('I','M',form('I')).version,2);assert.equal(r.entries.length,1);
});
