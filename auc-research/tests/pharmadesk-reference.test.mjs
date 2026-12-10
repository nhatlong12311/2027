import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmptyRecord} from '../public/engine.js';
test('Reference dashboard renders and routes through five primary tabs',async()=>{
 const nodes=new Map(),handlers={};
 function node(selector){if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',className:'',classList:{remove(){}},scrollIntoView(){}});return nodes.get(selector);}
 globalThis.document={querySelector:node,querySelectorAll:()=>[],addEventListener:(type,cb)=>{handlers[type]=cb}};
 globalThis.window={addEventListener(){},scrollTo(){}};
 globalThis.location={hash:''};globalThis.history={replaceState(_a,_b,url){globalThis.location.hash=url;}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){return null},setItem(){},removeItem(){}}});
 const r=createEmptyRecord('AUC-REF-001');r.sharedResearch={patientCode:'TEST-001',aucScope:'pending',bayesianUse:'yes'};r.updatedAt='2026-11-28T08:00:00+07:00';
 globalThis.fetch=async()=>new Response(JSON.stringify({records:[r],settings:{},storage:'cloud',audit:[]}),{status:200});
 const {initialization}=await import('../public/app.js');await initialization;
 const html=()=>node('#app').innerHTML;
 assert.match(html(),/THU THẬP DỮ LIỆU/);assert.match(html(),/Người bệnh duy nhất/);assert.match(html(),/Bản ghi nháp/);assert.match(html(),/Dữ liệu được lưu ở đâu/);assert.match(html(),/AUC-REF-001/);assert.doesNotMatch(html(),/Chưa hiển thị được phần này/);
 const nav=html().match(/<nav class="pd-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
 assert.deepEqual([...nav.matchAll(/data-nav="([^"]+)"/g)].map(m=>m[1]),['overview','records','progress','exports','help']);
 const click=async dataset=>handlers.click({target:{closest:()=>({dataset,disabled:false})},preventDefault(){}});
 await click({nav:'progress'});assert.match(html(),/Pop-PK & Bayesian/);assert.match(html(),/AUC & phương trình CL/);assert.doesNotMatch(html(),/Chưa hiển thị được phần này/);
 await click({nav:'records'});assert.match(html(),/AUC-REF-001/);assert.match(html(),/Chờ phân luồng/);assert.doesNotMatch(html(),/Chưa hiển thị được phần này/);
 await click({nav:'bayesian'});assert.match(html(),/Kiểm định Bayesian · Ba prior/);assert.doesNotMatch(html(),/Chưa hiển thị được phần này/);
 await click({nav:'exports'});assert.match(html(),/Lưu trữ & xuất dữ liệu/);assert.match(html(),/Bản thảo AUC/);assert.doesNotMatch(html(),/Chưa hiển thị được phần này/);
 await click({nav:'overview'});assert.match(html(),/Đợt cập nhật gần đây/);
});
