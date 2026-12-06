import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeStudy,createDemoRecords,createEmptyRecord,DEFAULT_SETTINGS } from '../public/engine.js';
import { parseCsv,toCsv,importCsvBundle,templateFiles,renderManuscript,buildDocx,buildDatasetFiles,sha256 } from '../public/reports.js';

test('CSV preserves quotes, commas, newlines and UTF-8, protects spreadsheet formulas',()=>{
  const text=toCsv(['id','note'],[{id:'AUC-001',note:'Đồng Nai, "mẫu"\nDòng 2'},{id:'AUC-002',note:'=HYPERLINK("bad")'}]);
  const rows=parseCsv(text);assert.equal(rows[0].note,'Đồng Nai, "mẫu"\nDòng 2');assert.ok(rows[1].note.startsWith("'="));
});
test('linked CSV import joins doses and renal rows, never joins unknown patient silently',async()=>{
  const files=[{name:'patients.csv',text:async()=> 'id,patient.age\nAUC-001,55\n'},{name:'doses.csv',text:async()=> 'id,sequence,amountMg,start,end,timeSource,note\nAUC-001,1,1000,2026-01-01T08:00,2026-01-01T09:00,actual,\n'},{name:'creatinines.csv',text:async()=> 'id,time,value,unit\nAUC-999,2026-01-01T07:00,1,mg/dL\n'}];
  const data=await importCsvBundle(files);assert.equal(data.records[0].patient.age,55);assert.equal(data.records[0].doses[0].amountMg,1000);assert.equal(data.errors.length,1);
});
test('blank templates contain no fabricated patient and import cleanly as zero rows',()=>{
  const files=templateFiles();for(const name of ['patients.csv','doses.csv','creatinines.csv'])assert.equal(parseCsv(files[name]).length,0);
});
test('empty manuscript has no invented result or nonfinite number and escapes author input',()=>{
  const html=renderManuscript(analyzeStudy([]),{...DEFAULT_SETTINGS,principalInvestigator:'<img src=x onerror=alert(1)>'});
  assert.ok(html.includes('chưa có ca đủ điều kiện'));assert.ok(!/NaN|undefined|Infinity/.test(html));assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img src=x'));
});
test('demo manuscript is conspicuously labeled and paired comparison p values render',()=>{
  const a=analyzeStudy(createDemoRecords(),DEFAULT_SETTINGS,{includeDemo:true,bootstrap:200});const html=renderManuscript(a,DEFAULT_SETTINGS);
  assert.ok(html.includes('BẢN MINH HỌA'));assert.ok(html.includes('F20'));assert.ok(!/undefined|NaN/.test(html));assert.ok(html.includes('Wilcoxon'));
});
test('Word export has real Office Open XML ZIP signatures, not renamed HTML',async()=>{
  const bytes=await buildDocx(analyzeStudy([]),DEFAULT_SETTINGS);assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50);const text=new TextDecoder().decode(bytes);assert.ok(text.includes('[Content_Types].xml'));assert.ok(text.includes('word/document.xml'));assert.ok(text.includes('w:tblHeader'));assert.ok(text.includes('Times New Roman'));
});
test('dataset export excludes demo and contains deterministic snapshot fingerprint',async()=>{
  const r=createEmptyRecord('AUC-001');const files=await buildDatasetFiles([r,...createDemoRecords()],DEFAULT_SETTINGS);const manifest=JSON.parse(files['manifest.json']);assert.equal(manifest.recordCount,1);assert.equal(parseCsv(files['patients.csv']).length,1);assert.equal(manifest.datasetSha256,await sha256([r]));assert.equal(JSON.parse(files['backup.json']).records.length,1);
});
