// Reproducible synthetic stress test on a disposable directory, not the live store.
import {mkdtemp,writeFile,appendFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {sampleFormFiles} from '../public/form-a.mjs';
import {indexBatch} from './import-indexed.mjs';
const input=await mkdtemp(join(tmpdir(),'tw-simulation-')),dir=join(input,'output');
try{
 const files=sampleFormFiles(),copies=10000;
 let bytes=0;
 for(const [k,v] of Object.entries(files)){
  const f=join(input,k);
  if(k.endsWith('.csv')){
   const i=v.indexOf('\n')+1;
   await writeFile(f,v.slice(0,i));
   for(let n=0;n<copies;n+=100){
    const text=Array.from({length:100},(_,j)=>v.slice(i).replaceAll('SIM-HIS-','SIM-'+(n+j)+'-')).join('');
    if(text)await appendFile(f,text);
   }
  }else await writeFile(f,v);
  bytes+=(await stat(f)).size;
 }
 const start=performance.now();
 const s=await indexBatch({input,dir,demo:true,actor:'SIM',approval:'SIM-ONLY'});
 assert.equal(s.pooled.patients,copies*3);assert.equal(s.quality.missing_baselines,copies);
 assert.equal(s.pooled.primary,copies*2);assert.equal(s.pooled.events,copies);
 console.log(JSON.stringify({node:process.version,bytes,patients:s.pooled.patients,source_rows:s.quality.source_rows,
   pooledEvents:s.pooled.events,seconds:(performance.now()-start)/1000,peakRSSKiB:process.resourceUsage().maxRSS,
   outputBytes:(await stat(join(dir,s.version+'.sqlite'))).size}));
}finally{await rm(input,{recursive:true,force:true});}
