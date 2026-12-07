import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {noncentralTCdfPositive,luPower,luSampleSize,pilotSampleSizePlanning} from '../public/sample-size.js';
import {validateSettings} from '../server/api.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/lu-scipy.json',import.meta.url)));

test('Lu noncentral-t integration agrees with independent SciPy including high df and negative noncentrality',()=>{
  for(const x of fixture.cdf)assert.ok(Math.abs(noncentralTCdfPositive(x.t,x.df,x.nc)-x.value)<2e-8,JSON.stringify(x));
  for(const x of fixture.power)assert.ok(Math.abs(luPower(x.n,x)-x.power)<2e-8,JSON.stringify(x));
});
test('Lu finds minimum integer n under equation 5, not the larger equation 6 table approximation',()=>{
  for(const [mu,sigma,delta,n] of [[0,1,2.7,59],[.1,1,2.7,64],[.2,1,2.7,82],[.001167,.001129,.004,79],[0,1,2,19149]]){
    const x={mu,sigma,delta},result=luSampleSize(x);
    assert.equal(result.nRequired,n);assert.ok(luPower(n,x)>=.8);assert.ok(luPower(n-1,x)<.8);
  }
});
test('Lu does not offer sample inflation as a fix for unacceptable population limits',()=>{
  assert.equal(luSampleSize({mu:.2,sigma:.1}).status,'infeasible');
  assert.equal(luSampleSize({mu:0,sigma:0}).status,'invalid_pilot');
  assert.equal(luPower(1,{mu:0,sigma:1}),null);
});
test('Pilot uses only declared eligible IDs and requires a recorded selection, never all available records',()=>{
  const points=Array.from({length:15},(_,i)=>({id:`AUC-${i+1}`,logRatio:(i-5)*.005}));
  const models=[{id:'rodvold',name:'Rodvold',points}];
  assert.equal(pilotSampleSizePlanning(models,{}).status,'not_configured');
  const settings={pilotRecordIds:points.slice(0,10).map(x=>x.id).join('\n'),pilotDeclaredAt:'2027-01-10',pilotSelectionReason:'10 ca liên tiếp của đợt thí điểm',pilotPower:.8,targetN:97};
  const result=pilotSampleSizePlanning(models,settings);
  assert.equal(result.results[0].pilotN,10);assert.equal(result.results[0].status,'calculated');
  assert.equal(pilotSampleSizePlanning(models,{...settings,pilotRecordIds:settings.pilotRecordIds.replace('AUC-1\n','AUC-MISSING\n')}).results[0].status,'invalid_pilot');
  assert.equal(pilotSampleSizePlanning(models,{...settings,pilotSelectionReason:''}).status,'invalid_pilot');
});
test('Pilot assumptions participate in the existing method lock',()=>{
  const prev={protocolVersion:'1',lockedAt:'2027-01-10',pilotPower:.8};
  assert.throws(()=>validateSettings({...prev,pilotPower:.9},prev),/Kế hoạch đã khóa/);
  assert.throws(()=>validateSettings({pilotPower:0}),/Lực thống kê/);
  assert.throws(()=>validateSettings({pilotRecordIds:'BAD-ID'}),/Danh sách thí điểm/);
  assert.equal(validateSettings({...prev,pilotPower:.9,protocolVersion:'2',amendmentReason:'Tăng lực sau thí điểm'},prev).pilotPower,.9);
});
