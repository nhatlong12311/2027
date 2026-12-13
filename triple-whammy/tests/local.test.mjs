import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {Script} from 'node:vm';
import {freshBook,revised,seal,unseal,verifiedWrite,readBook} from '../local/vault.mjs';
import {buildLocal} from '../local/build.mjs';
import {sampleFormFiles,checkFormFiles} from '../public/form-a.mjs';
const pass=()=>randomBytes(24).toString('hex');
const fake=()=>{
 let disk=new Uint8Array(),held=false;
 return {name:'Test.twdb',getFile:async()=>new File([disk],'Test.twdb'),createWritable:async opts=>{
  assert.equal(opts.mode,'exclusive');if(held)throw Error('busy');held=true;let temp;
  return {write:async raw=>{temp=raw.slice();},close:async()=>{disk=temp;held=false;},abort:async()=>{held=false;}};
 }};
};
test('local single file has correct CSP hash, no network client, no external resources or sample cohort',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'tw-offline-'));
 try{
  await buildLocal(dir);
  const html=await readFile(join(dir,'PharmaDesk-NgoaiTru.html'),'utf8');
  assert.equal(html,await readFile(join(dir,'index.html'),'utf8'));
  const js=html.match(/<script>([\s\S]*)<\/script>/)[1];
  const noNetwork=new Script(js.replace('if(!desktop)landing();','globalThis.offlineAPI=lib; if(!desktop)landing();'));
  const main={innerHTML:''};
  const ctx={window:{},document:{querySelector:()=>main},location:{protocol:'https:'},TextEncoder,structuredClone};
  noNetwork.runInNewContext(ctx);
  assert.match(main.innerHTML,/Tải ứng dụng nhập liệu/);
  assert.doesNotMatch(main.innerHTML,/<input/);
  assert.equal(ctx.offlineAPI.engine.analyze(ctx.offlineAPI.schema.emptyData()).patients,0);
  const batch=Object.entries(sampleFormFiles()).map(([name,value])=>new File([value.replaceAll('SIM-','TEST-')],name));
  const imported=await ctx.offlineAPI['form-a'].checkFormFiles(batch);
  const summary=ctx.offlineAPI.engine.analyze(imported.data);
  assert.equal(summary.patients,3);
  assert.equal(summary.configured,true);
  assert.equal(summary.syntheticComparison,undefined);
  assert.ok(html.includes("script-src 'sha256-"+createHash('sha256').update(js).digest('base64')+"'"));
  assert.match(html,/connect-src 'none'/);assert.match(js,/location\.protocol==='file:'/);
  assert.doesNotMatch(html,/demoData|sampleFormFiles|SIM-HIS|SIM-001|fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|https?:\/\//);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('local book starts at zero and preserves only valid rows across a password-protected round-trip',async()=>{
 const pw=pass(),first=await freshBook(pw,'RESEARCH-QA');
 assert.ok(Object.values(first.book.data.tables).every(v=>v.length===0));
 const d=structuredClone(first.book.data);
 d.tables.patients.push({id:'QA-PRIVATE-001',sex:'female',data_from:'2024-02-01',data_through:'2026-01-01'});
 assert.throws(()=>revised(first,d,'RESEARCH-QA','test'),/phê duyệt/);
 d.settings.ethics_ref='QA-REF';
 const second=revised(first,d,'RESEARCH-QA','test'),raw=await seal(second);
 assert.equal(second.book.version,1);assert.equal(first.book.data.tables.patients.length,0);
 assert.equal(Buffer.from(raw).includes('QA-PRIVATE-001'),false);
 assert.equal(Buffer.from(raw).includes('RESEARCH-QA'),false);
 assert.notDeepEqual(await seal(second),raw);
 assert.deepEqual((await unseal(raw,pw)).book,second.book);
 await assert.rejects(unseal(raw,pass()),/mật khẩu/);
 raw[raw.length-1]^=1;await assert.rejects(unseal(raw,pw),/mật khẩu/);
 d.tables.patients[0].id='SIM-123';assert.throws(()=>revised(first,d,'A','add'),/minh họa/);
});
test('local writer refuses nonempty destination, stale writers, deleted files, other extensions and post-write corruption',async()=>{
 const file=fake(),pw=pass(),b=await freshBook(pw,'QA','TEST'),raw=await seal(b);
 const fingerprint=await verifiedWrite(file,raw);
 const active=await readBook(await file.getFile(),pw);assert.deepEqual(active.fingerprint,fingerprint);
 await assert.rejects(verifiedWrite(file,raw),/đã có/);
 const second=revised(active,active.book.data,'QA','edit');
 await verifiedWrite(file,await seal(second),active.fingerprint);
 await assert.rejects(verifiedWrite(file,raw,fingerprint),/thay đổi/);
 await assert.rejects(verifiedWrite(fake(),raw,fingerprint),/thay đổi/);
 assert.equal((await readBook(await file.getFile(),pw)).book.version,1);
 await assert.rejects(verifiedWrite({...file,name:'x.html'},raw),/twdb/);
 const broken=fake();broken.getFile=async()=>new File([],'x.twdb');
 await assert.rejects(verifiedWrite(broken,raw),/xác minh/);
});
test('nine-file local source survives reopen with QC and source counts',async()=>{
 const pw=pass(),s=await freshBook(pw,'QA','TEST');
 const files=Object.entries(sampleFormFiles()).map(([name,value])=>new File([value.replaceAll('SIM-','TEST-')],name));
 const {data}=await checkFormFiles(files);data.settings.ethics_ref='TEST';
 const r=await unseal(await seal(revised(s,data,'QA','HIS')),pw);
 assert.equal(r.book.data.tables.patients.length,3);
 assert.equal(r.book.data.quality.missing_baselines,1);
});
