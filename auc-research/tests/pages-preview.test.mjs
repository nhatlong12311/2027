import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildPages,PAGES_ASSETS} from '../scripts/build-pages.mjs';
test('GitHub Pages build is relative, synthetic, read-only and does not contact API or localStorage',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),out=await mkdtemp(join(root,'.pages-test-'));
 try{
  await buildPages(out);
  const names=(await readdir(out)).sort();assert.deepEqual(names,[...PAGES_ASSETS,'.nojekyll'].sort());
  const html=await readFile(join(out,'index.html'),'utf8');assert.match(html,/src="\.\/app.js"/);assert.match(html,/href="\.\/styles.css"/);assert.match(html,/noindex,nofollow/);
  for(const name of names.filter(x=>x.endsWith('.js')))execFileSync(process.execPath,['--check',join(out,name)],{stdio:'pipe'});
  const nodes=new Map(),handlers={},pathControls=[{disabled:false}],actions=[{dataset:{action:'save'}},{dataset:{action:'new'},setAttribute(){}}];
  function node(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:'',textContent:'',className:'',classList:{remove(){}},scrollIntoView(){}});return nodes.get(sel);}
  globalThis.document={querySelector:node,querySelectorAll:sel=>sel==='[data-action]'?actions:sel.startsWith('[data-path]')?pathControls:[],addEventListener:(type,cb)=>handlers[type]=cb};
  globalThis.window={addEventListener(){},scrollTo(){}};globalThis.location={hash:''};globalThis.history={replaceState(_a,_b,url){location.hash=url;}};
  let network=0,storage=0;
  globalThis.fetch=async()=>{network++;throw Error('Network forbidden in preview initialization');};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){storage++;throw Error('Draft storage forbidden');}});
  const {initialization}=await import(pathToFileURL(join(out,'app.js')).href);await initialization;
  const view=()=>node('#app').innerHTML;
  assert.match(view(),/GITHUB PAGES · CHỈ XEM DỮ LIỆU GIẢ LẬP/);assert.match(view(),/Đợt điều trị/);assert.doesNotMatch(view(),/Chưa hiển thị được phần này/);
  assert.equal(pathControls[0].disabled,true);assert.equal(actions[0].hidden,true);assert.equal(actions[1].textContent,'Xem phiếu mẫu');
  const click=async dataset=>handlers.click({target:{closest:()=>({dataset,disabled:false})},preventDefault(){}});
  await click({nav:'records'});assert.match(view(),/AUC-DEMO/);await click({action:'new'});assert.match(view(),/AUC-DEMO/);assert.match(view(),/Sàng lọc/);
  await click({action:'save'});await click({action:'import'});await click({action:'exit-demo'});await click({nav:'progress'});assert.match(view(),/Pop-PK & Bayesian/);assert.match(view(),/AUC & phương trình CL/);
  assert.equal(network,0);assert.equal(storage,0);
 }finally{await rm(out,{recursive:true,force:true});}
});