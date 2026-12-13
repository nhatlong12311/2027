import test from 'node:test';
import assert from 'node:assert/strict';
import {checkFormFiles,sampleFormFiles} from '../public/form-a.mjs';
import {analyze} from '../public/engine.mjs';
import {normalizeRow} from '../public/schema.mjs';

const asFiles=source=>Object.entries(source).map(([name,text])=>new File([text],name));
const read=(source, demo=true)=>checkFormFiles(asFiles(source),{demo});
function metadata(key,change){
 const src=sampleFormFiles(),value=JSON.parse(src[key]);change(value);
 src[key]=JSON.stringify(value);return src;
}

test('Form A keeps the source when a baseline is absent, without a verified eGFR',async()=>{
 const {data,quality}=await read(sampleFormFiles());
 const result=analyze(data,{demo:true});
 assert.equal(data.tables.patients.length,3);
 assert.equal(data.tables.reviews.length,2);
 assert(!data.tables.reviews.some(x=>x.patient_id==='SIM-HIS-03'));
 assert.equal(quality.missing_baselines,1);
 assert.equal(result.exclusions['Thiếu creatinine nền'],1);
 assert.equal(result.selected,2);
 assert.equal(result.events,1);
 assert.equal(quality.duplicates_labs,1);
 assert.equal(data.tables.labs.length,5);
 assert.equal(result.syntheticComparison,undefined);
});
test('A6 allows same-day discharge with unknown hour, rejects explicit reversed times',async()=>{
 const {data}=await read(sampleFormFiles());
 const a=data.tables.admissions[0], check=discharge_time=>normalizeRow('admissions',{...a,discharge_time},{demo:true});
 assert.equal(a.admit_time,'2026-07-10T08:30');
 assert.equal(a.discharge_time,'2026-07-10');
 assert.throws(()=>check('2026-07-09'),/Ra viện trước/);
 assert.throws(()=>check('2026-07-10T08:29'),/Ra viện trước/);
 assert.equal(check('2026-07-10T08:31').discharge_time,'2026-07-10T08:31');
});
test('A0 extraction confirmation is true only as a JSON boolean',async()=>{
 for(const v of ['false','true','0',0,1,null,undefined,false]){
  const src=metadata('A0.json',a=>a.complete_extraction_confirmed=v);
  await assert.rejects(read(src),/A0\/A8/);
 }
 await assert.rejects(read(metadata('A8.json',d=>d.derivation_ref='  ')),/A0\/A8/);
});
test('Empty extract cannot replace a populated database',async()=>{
 const src=sampleFormFiles();
 for(const k of Object.keys(src).filter(k=>k.endsWith('.csv')))src[k]=src[k].split('\r\n')[0]+'\n';
 await assert.rejects(read(src),/A1.*patient.csv/);
});
test('A8 rejects ambiguous lab overrides, blank reasons and unknown ICD flags',async()=>{
 const key='SIM-HIS-01-L1';
 await assert.rejects(read(metadata('A8.json',d=>{d.lab_resolutions[key]={reason:'xx'};d.lab_exclusions[key]='xx';})),/vừa loại vừa sửa/);
 await assert.rejects(read(metadata('A8.json',d=>d.lab_exclusions[key]=' ')),/lý do/);
 await assert.rejects(read(metadata('A8.json',d=>d.lab_resolutions[key]={reason:' '})),/lý do/);
 await assert.rejects(read(metadata('A8.json',d=>d.diagnoses.I10=['diabtes'])),/Cờ ICD/);
});
test('Input set checks list missing files and reject duplicates or oversized sources',async()=>{
 const src=sampleFormFiles();delete src['lab.csv'];delete src['A8.json'];
 await assert.rejects(read(src),/lab.csv, A8.json/);
 const files=asFiles(sampleFormFiles());
 await assert.rejects(checkFormFiles([...files,files[0]],{demo:true}),/trùng tệp/);
 await assert.rejects(checkFormFiles(files.map(f=>({name:f.name,size:2*1024**2})),{demo:true}),/15 MB/);
 await assert.rejects(read({...sampleFormFiles(),'A0.json':'{'}),/A0.json sai/);
 await assert.rejects(read({...sampleFormFiles(),'other.csv':''}),/ngoài bộ mẫu/);
});
test('Form sample accepts UTF-8 BOM, preserves protected study separation',async()=>{
 const src=sampleFormFiles();for(const k of Object.keys(src))src[k]='\uFEFF'+src[k];
 assert.equal((await read(src)).data.tables.patients.length,3);
 await assert.rejects(read(src,false),/SIM-/);
 const bad=sampleFormFiles();bad['patient.csv']=bad['patient.csv'].replace('SIM-HIS-01','OTHER');
 await assert.rejects(read(bad),/SIM-/);
});
