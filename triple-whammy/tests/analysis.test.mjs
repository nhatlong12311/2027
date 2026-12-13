import test from 'node:test';import assert from 'node:assert/strict';import {demoData,analyze,prepareAnalysis,COVARIATE_NAMES} from '../public/engine.mjs';import {validateData,TABLES} from '../public/schema.mjs';
test('protocol covariates, version migration, analysis gate and missing review rejection',()=>{
 const d=demoData();const old=structuredClone(d);delete old.tables.covariates;assert.deepEqual(validateData(old,{demo:true}).tables.covariates,[]);
 assert.throws(()=>prepareAnalysis(d),/phê duyệt/);
 const p=prepareAnalysis(d,{demo:true});assert.equal(p.rows.length,0);assert.equal(p.blocked.unreviewedCovariates,9);assert.ok(COVARIATE_NAMES.includes('scr365'));
 d.tables.covariates.push({id:'SIM-COV',patient_id:'SIM-001',index_date:'2026-06-01',verified:'yes',reviewer:'SIM-QA',diabetes:'no',potassium:'4.2',proteinuria:'negative'});
 const clean=validateData(d,{demo:true}),q=prepareAnalysis(clean,{demo:true});assert.equal(q.rows.length,1);assert.equal(q.rows[0].aki,1);assert.equal(q.rows[0].scr365,1);assert.equal(q.rows[0].diabetes,0);assert.equal(q.rows[0].heart_failure,null);assert.equal(q.rows[0].potassium,4.2);assert.ok(TABLES.covariates.fields.length>25);assert.equal(analyze(clean,{demo:true}).events,2);
});
