import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStudy,createDemoRecords,DEFAULT_SETTINGS} from '../public/engine.js';
import {buildDatasetFiles} from '../public/reports.js';

test('export never mixes a stale same-ID analysis with updated source numbers or method settings',async()=>{
  const records=createDemoRecords().slice(0,3),settings={...DEFAULT_SETTINGS,bootstrapReplicates:200,isDemo:true};
  const cached=analyzeStudy(records,settings,{includeDemo:true});
  records[0].tdm.peakMgL=Number(records[0].tdm.peakMgL)*1.1;
  const updated=JSON.parse((await buildDatasetFiles(records,settings,cached))['analysis.json']);
  assert.notEqual(updated.records[0].pk.ke,cached.records[0].pk.ke);
  assert.equal(updated.records[0].peakMgL,records[0].tdm.peakMgL);
  const changedMethod=JSON.parse((await buildDatasetFiles(records,{...settings,seed:99},updated))['analysis.json']);
  assert.equal(changedMethod.reproducibility.seed,99);
  assert.equal(changedMethod.settings.seed,99);
  const quick=analyzeStudy(records,settings,{includeDemo:true,bootstrap:0});
  const full=JSON.parse((await buildDatasetFiles(records,settings,quick))['analysis.json']);
  assert.equal(full.reproducibility.bootstrapReplicates,200);
});
