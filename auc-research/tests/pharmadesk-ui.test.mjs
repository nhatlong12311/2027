import test from 'node:test';import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';
import {makeBayesianPlan} from '../public/bayesian-validation.js';
import {GOTI} from '../public/candidate-models.js';
test('PharmaDesk shell uses common records and separate results routes',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../public/pharmadesk.css',import.meta.url),'utf8');
 assert.match(html,/PharmaDesk/);assert.match(html,/\/pharmadesk\.css/);assert.match(css,/#f7f5f3/);
 assert.match(app,/records:renderSharedRecordsView/);assert.match(app,/'auc-records':renderRecords/);assert.match(app,/exports:renderExportsView/);
 assert.match(app,/sharedRecordsTable\(\)[\s\S]*?allRecords\(\)/);assert.match(app,/renderFeasibility\(\)\}\$\{renderBayesianValidation\(\)/);
 assert.match(app,/sharedExtra\('support'\)/);assert.match(app,/sharedExtra\('concentrations'\)/);assert.match(app,/sharedExtra\('monitoring'\)/);
});
test('built worker serves PharmaDesk assets and validates immutable Bayesian plan',async()=>{
 const cwd=fileURLToPath(new URL('../',import.meta.url));execFileSync(process.execPath,['scripts/build.mjs'],{cwd,stdio:'pipe'});
 const {default:worker}=await import('../dist/server/index.js');
 const url='https://research.example',actor='synthetic-ci';
 const request=(path,init={})=>new Request(url+path,{...init,headers:{'oai-authenticated-user-id':actor,Origin:url,'Content-Type':'application/json',...init.headers}});
 const h=await worker.fetch(request('/'),{});assert.equal(h.status,200);assert.match(await h.text(),/PharmaDesk/);
 const css=await worker.fetch(request('/pharmadesk.css'),{});assert.equal(css.status,200);assert.match(css.headers.get('content-type'),/text\/css/);
 let setting=null;
 const db={prepare(sql){return {bind(...args){return {sql,args,async all(){return {results:[]}},async first(){return setting}}}}},async batch(stmts){const a=stmts[0].args;setting={payload:a[1],revision:1};return [{meta:{changes:1}},{meta:{changes:1}}]}};
 const plan=makeBayesianPlan({modelId:GOTI,selectionRationale:'Synthetic CI only selection',investigator:'SYNTH',approvalRef:'TEST',auditRef:'Synthetic test',declaredBeforeTest:true});
 const put=settings=>worker.fetch(request('/api/settings',{method:'PUT',body:JSON.stringify({settings,expectedRevision:setting?.revision||0})}),{DB:db});
 const ok=await put({bayesianPlan:plan});assert.equal(ok.status,200,await ok.clone().text());
 const blocked=await put({bayesianPlan:{...plan,modelId:'unknown'}});assert.equal(blocked.status,409);
});
