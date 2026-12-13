import test from 'node:test';import assert from 'node:assert/strict';import {OUTPUTS,outputStatus} from '../public/output-catalog.mjs';import {modelConfigHash} from '../analysis/run.mjs';
test('all official outputs cataloged; no premature stage 4 or 5 release',()=>{assert.equal(OUTPUTS.length,32);const z=outputStatus({},null,{});assert.equal(z.find(x=>x.id==='Bảng 3').status,'Chưa đến giai đoạn mở khóa');assert.equal(z.find(x=>x.id==='Bảng S12').status,'Chưa đến giai đoạn mở khóa');const cfg={seed:1,diagnostic_grade:'',stage5_ref:''};assert.equal(modelConfigHash(cfg),modelConfigHash({...cfg,diagnostic_grade:'pass',stage5_ref:'A'}));assert.notEqual(modelConfigHash(cfg),modelConfigHash({...cfg,seed:2}));});
import {releaseStage,verifyRelease} from '../analysis/run.mjs';
test('runner refuses early sensitivity, validation and unversioned result files',()=>{
 const f={stage:'final',release_stage:4,primary:{main:{},followup:{curve:[]}}};
 for(const v of [null,false,1,'','  ',{}])assert.equal(releaseStage('final',{stage5_ref:v}),4);
 assert.equal(releaseStage('diagnostics',{stage5_ref:'approved'}),3);
 assert.equal(verifyRelease(f,'final',{}),f);
 assert.throws(()=>verifyRelease({...f,stage:'diagnostics',release_stage:3},'diagnostics',{}),/4/);
 for(const field of ['validation','nested','qba','bias_scenarios'])assert.throws(()=>verifyRelease({...f,[field]:{}},'final',{}),/5/);
 for(const v of [{sensitivity:{}},{followup:{per_protocol_sensitivity:{}}}])assert.throws(()=>verifyRelease({...f,topical:v},'final',{}),/5/);
 assert.throws(()=>verifyRelease({...f,release_stage:null},'final',{}));
 const late={...f,release_stage:5,validation:{}};
 assert.equal(verifyRelease(late,'final',{stage5_ref:'TEST'}),late);
 assert.throws(()=>verifyRelease(late,'final',{}));
});
