import test from 'node:test';import assert from 'node:assert/strict';
import {createResearchClient} from '../public/research-auth.js';
import {buildLive,LIVE_ASSETS} from '../scripts/build-live.mjs';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';import {fileURLToPath,pathToFileURL} from 'node:url';import {join} from 'node:path';import {execFileSync} from 'node:child_process';
test('client sends JWT to fixed project and denies requests before login',async()=>{
 const calls=[],client=createResearchClient({url:'https://fixture.test',key:'public-test',fetcher:async(url,opts)=>{calls.push([url,opts]);return Response.json(url.includes('/token')?{access_token:'a.b.c',refresh_token:'r',expires_in:3600}:{records:[]});}});
 await assert.rejects(client.api('/api/state'),e=>e.status===401);await client.signIn('synthetic@example.test','test-only-password');assert.deepEqual(await client.api('/api/state'),{records:[]});
 assert.equal(calls[1][1].headers.Authorization,'Bearer a.b.c');await client.signOut();await assert.rejects(client.api('/api/state'),e=>e.status===401);
});
test('live build gates login, uses memory drafts and renders authorized synthetic empty workspace',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),out=await mkdtemp(join(root,'.live-test-'));
 try{
  await buildLive(out);assert.deepEqual((await readdir(out)).sort(),[...LIVE_ASSETS,'.nojekyll'].sort());
  const html=await readFile(join(out,'index.html'),'utf8'),app=await readFile(join(out,'app.js'),'utf8');assert.match(html,/connect-src 'self' https:\/\/cghtubmhuvlksdpaxwfx\.supabase\.co/);assert.match(html,/src="\.\/app.js"/);assert.match(app,/async function init\(\)\{renderLogin\(\)/);
  for(const n of LIVE_ASSETS.filter(x=>x.endsWith('.js')))execFileSync(process.execPath,['--check',join(out,n)],{stdio:'pipe'});
  const nodes=new Map(),handlers={};function node(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:'',textContent:'',classList:{remove(){}},scrollIntoView(){}});return nodes.get(sel);}
  globalThis.document={querySelector:node,querySelectorAll:()=>[],addEventListener:(t,cb)=>handlers[t]=cb};globalThis.window={addEventListener(){},scrollTo(){}};globalThis.location={hash:''};globalThis.history={replaceState(a,b,v){location.hash=v;}};
  let network=0;globalThis.fetch=async url=>{network++;return Response.json(url.includes('/token')?{access_token:'a.b.c',refresh_token:'r',expires_in:3600}:{records:[],settings:{},storage:'cloud',audit:[]});};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('No persistent storage allowed');}});
  const {initialization}=await import(pathToFileURL(join(out,'app.js')).href);await initialization;
  assert.match(node('#app').innerHTML,/Đăng nhập nghiên cứu/);assert.equal(network,0);
  const form={querySelector:()=>({disabled:false}),elements:{email:{value:'synthetic@example.test'},password:{value:'test-only'}}};
  await node('#research-login').onsubmit({preventDefault(){},currentTarget:form});
  assert.equal(form.elements.password.value,'');assert.equal(network,2);assert.match(node('#app').innerHTML,/Nghiên cứu vancomycin/);assert.match(node('#app').innerHTML,/Đăng xuất/);assert.doesNotMatch(node('#app').innerHTML,/Chưa hiển thị được phần này/);
 }finally{await rm(out,{recursive:true,force:true});}
});
