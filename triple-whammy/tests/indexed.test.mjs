import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,writeFile,rm,readdir,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {indexBatch,records} from '../deploy/import-indexed.mjs';
import {checkFormFiles,sampleFormFiles} from '../public/form-a.mjs';
import {analyze} from '../public/engine.mjs';
test('stream handles split Unicode, escaped quotes, CRLF and multiline fields',async()=>{
 const raw='a,"cột ""dữ""\r\nliệu"\r\n1,2\r\n';
 const rows=[];for await(const v of records(Readable.from([...Buffer.from(raw)].map(x=>Buffer.from([x])))))rows.push(v);
 assert.deepEqual(rows,['a,"cột ""dữ""\r\nliệu"','1,2']);
});
test('indexed HIS: same totals as browser, atomic rollback, immutable snapshot, raw and normalized rows',async()=>{
 const input=await mkdtemp(join(tmpdir(),'tw-index-')),dir=join(input,'db');
 try{
  const files=sampleFormFiles();
  for(const [k,v] of Object.entries(files))await writeFile(join(input,k),v);
  const {data,quality}=await checkFormFiles(Object.entries(files).map(([name,v])=>({name,text:async()=>v,size:v.length})),{demo:true});
  const options={input,dir,actor:'SIM-X',approval:'SIM-A',demo:true,batchSize:1};
  const s=await indexBatch(options);
  assert.deepEqual(s.quality,quality);assert.deepEqual(s.pooled,analyze(data,{demo:true}));
  assert.equal((await indexBatch({...options,batchSize:3})).reused,true);
  const db=new DatabaseSync(join(dir,s.version+'.sqlite'),{readOnly:true});
  try{
   assert.equal(db.prepare("SELECT count(*) AS n FROM source WHERE kind='lab'").get().n,quality.source_rows.lab);
   assert.equal(db.prepare("SELECT count(*) AS n FROM normalized WHERE kind='covariates'").get().n,data.tables.covariates.length);
  }finally{db.close();}
  await assert.rejects(indexBatch({...options,demo:false}));
  await appendFile(join(input,'diagnosis.csv'),'UNKNOWN,,I10,1,\r\n');
  await assert.rejects(indexBatch(options),/liên kết/);
  await writeFile(join(input,'diagnosis.csv'),files['diagnosis.csv']);
  await appendFile(join(input,'lab.csv'),files['lab.csv'].split('\r\n')[1].replace('SIM-HIS-01,','SIM-HIS-02,')+'\r\n');
  await assert.rejects(indexBatch(options),/Trùng khóa/);
  assert.deepEqual(await readdir(dir),[s.version+'.sqlite']);
 }finally{await rm(input,{recursive:true,force:true});}
});
