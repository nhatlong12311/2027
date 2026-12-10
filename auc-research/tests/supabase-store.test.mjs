import test from 'node:test';import assert from 'node:assert/strict';
import {SupabaseStore} from '../server/supabase-store.js';import {createEdgeHandler} from '../server/supabase-edge.js';import {createEmptyRecord} from '../public/engine.js';
test('storage checks revisions, account isolation, locking, import and demo rejection',async()=>{
 const rows=new Map(),transport={async read(a){return structuredClone(rows.get(a)||null);},async cas(a,rev,payload){if((rows.get(a)?.version||0)!==rev)return false;rows.set(a,{version:rev+1,payload:structuredClone(payload)});return true;}},s=new SupabaseStore(transport);
 const a=createEmptyRecord('AUC-SYNTH-1');a.sharedResearch={patientCode:'SYNTH-1',aucScope:'pending',bayesianUse:'yes'};
 assert.equal((await s.saveRecord('a',a,0)).revision,1);assert.equal((await s.state('b')).records.length,0);
 await assert.rejects(s.saveRecord('a',a,0),e=>e.status===409);
 const both=await Promise.allSettled([s.saveRecord('a',a,1),s.saveRecord('a',a,1)]);assert.equal(both.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await s.importRecords('a',[a])).skipped,1);
 await assert.rejects(s.saveRecord('a',{...a,id:'AUC-DEMO-X',isDemo:true},0),e=>e.status===400);
 await s.saveSettings('a',{dataLockedAt:'2026-12-11'},0);await assert.rejects(s.saveRecord('a',a,2),e=>e.status===409);
 assert.ok((await s.state('a')).audit.length>=3);
});
test('edge rejects wrong origin, missing JWT, invalid user and unapproved account before data access',async()=>{
 const id='11111111-1111-4111-8111-111111111111',origin='https://nhatlong12311.github.io',base='https://example.test',calls=[];let allowed=false,valid=true;
 const fetcher=async url=>{calls.push(url);if(url.includes('/auth/v1/user'))return new Response(JSON.stringify(valid?{id,email_confirmed_at:'2026-12-11'}:{}),{status:valid?200:401});if(url.includes('pharmadesk_access'))return Response.json(allowed?[{user_id:id}]:[]);if(url.includes('pharmadesk_workspace'))return Response.json([]);throw Error('Unexpected URL');};
 const handler=createEdgeHandler({url:base,anonKey:'test',serviceKey:'test',fetcher});
 const req=(o,token,method='GET')=>new Request(base+'/?path=%2Fapi%2Fstate',{method,headers:{Origin:o,...(token?{Authorization:token}:{})}});
 assert.equal((await handler(req('https://bad.test','Bearer a.b.c'))).status,403);
 assert.equal((await handler(req(origin,null,'OPTIONS'))).status,204);assert.equal((await handler(req(origin,null))).status,401);assert.equal(calls.length,0);
 valid=false;assert.equal((await handler(req(origin,'Bearer a.b.c'))).status,401);valid=true;
 assert.equal((await handler(req(origin,'Bearer a.b.c'))).status,403);assert.ok(!calls.some(x=>x.includes('pharmadesk_workspace')));
 allowed=true;const r=await handler(req(origin,'Bearer a.b.c'));assert.equal(r.status,200);assert.deepEqual((await r.json()).records,[]);
});
