import test from 'node:test';
import assert from 'node:assert/strict';
import {stopDemo,stopInventory,stopFiles} from '../public/early-stop.js';
import {studyRow,stopSource} from '../public/stop-data.js';
import {analyzeStop,durationTest,incidence,sequence,simulateRows} from '../public/stop-analysis.js';
import {reportFiles,stopResults} from '../public/stop-results.js';
import {validateSettings} from '../server/api.js';
import {parseCsv} from '../public/reports.js';
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y);
const at=h=>new Date(Date.UTC(2027,0,9)+h*36e5).toISOString().slice(0,16);
const row=(extra={},group='1')=>studyRow({group,v:{B01:at(-80),D07:at(-24),D10:at(0),...extra}});
const demo=()=>stopInventory(stopDemo(),{demo:true});
const example=analyzeStop(stopSource(demo(),{demo:true,illustrate:true}));
test('only explicit demo or locked extracts permit T24 outcome comparisons',()=>{
 assert.throws(()=>stopSource(demo()),/khóa/);
 assert.throws(()=>stopSource(demo(),{locked:true,illustrate:true}),/khóa/);
 assert.throws(()=>analyzeStop({source:'open',rows:[]}),/khóa/);
 const real=stopInventory(stopDemo().map((x,i)=>({...x,id:'AUC-SYN-'+i,isDemo:false})));
 assert.ok(!stopFiles(real)['phan_tich_t24.csv']);
 const numeric=stopFiles(real,false,true)['phan_tich_t24.csv'];
 assert.equal(parseCsv(numeric).length,2);
 assert.doesNotMatch(numeric,/AUC-|VAN-|2027-/);
 const before=stopResults({stopResult:example},()=>'',false);
 assert.match(before,/Chưa khóa/);assert.doesNotMatch(before,/es-plot|stop-report|stop-sim/);
});
test('T0 units, late values, binary codes, missing signals and first/last actual doses',()=>{
 const lab={E09:'1',E05:'3',E15:'1.5',E15unit:'mgdl',E15at:at(-24),E17:'18.016',E17unit:'mgdl',E17at:at(-25),E20:'9'};
 const x=row({E:[{},lab],E21:'-2',F01:'1',A11:'9',B07:'1',B06:at(-80)});
 assert.deepEqual([x.delta,x.sofa,x.pressor,x.ventilation,x.pip,x.lung,x.duration],[-2,9,1,1,1,0,0]);
 near(x.cr,132.6);near(x.lactate,2);
 const late=row({E:[{},{...lab,E15at:at(-23)}],B07:'0',B06:at(-32)});
 assert.equal(late.cr,null);assert.equal(late.sofa,null);assert.equal(late.duration,null);
 assert.equal(row().pip,null);assert.equal(row().ventilation,null);
});
test('adjudicated outcomes respect T24, death and right endpoints of 7, 28 and 30 days',()=>{
 assert.equal(row({K11:'4',K07:'3',K06:at(672)}).h2,1);
 assert.equal(row({K11:'4',K07:'3',K06:at(672)}).strict,0);
 assert.equal(row({K11:'3',K07:'2',K08:at(673)}).h2,null);
 assert.equal(row({K11:'1',K07:'6',K08:at(22)}).h2,null);
 assert.equal(row({K11:'9',K07:'4',K06:at(10)}).transfer,1);
 assert.equal(row({J12:'1',J12at:at(0),J13:'0'}).h3,null);
 assert.equal(row({J12:'1',J12at:at(168)}).h3,1);
 assert.equal(row({J12:'0',J13:'1',J13at:at(720)}).h3time,720);
 assert.equal(row({J12:'0',J13:'1',J13at:at(721)}).h3,null);
 assert.equal(row({J12:'1',J12at:at(56),K06:at(54)}).severe,null);
 assert.equal(row({J12:'0',J13:'UNK'}).h3,null);
});
test('missing G13/G15 are unknown and verified NA means no switch',()=>{
 for(const g of ['1','2']){
  const k=g==='1'?'G15':'G13';
  for(const value of ['','UNK',at(0),at(-1)])assert.equal(row({[k]:value},g).deviation,null);
  assert.equal(row({[k]:'NA'},g).deviation,0);
  assert.equal(row({[k]:at(48)},g).deviation,48);
 }
 assert.equal(row({G13:at(49)},'2').deviation,0);assert.equal(row({G15:at(49)}).deviation,49);
});
test('AKI requires the risk set, clinical confirmation and plausible follow-up',()=>{
 const base={H06:'1',H11confirm:'1',H12:at(336)};
 assert.equal(row(base).cause,1);assert.equal(row({...base,H06:'0'}).cause,null);
 assert.equal(row({...base,H12:at(337)}).cause,null);
 assert.equal(row({...base,H17at:at(24)}).cause,null);
 assert.equal(row({H06:'1',H17:'1'}).cause,null);
 assert.equal(row({H06:'1',H11confirm:'0',H17:'3'}).cause,null);
 assert.equal(row({H06:'1',H11confirm:'0',H17:'3',H17at:at(238)}).cause,2);
});
test('Aalen–Johansen handles weights, simultaneous exits, competing events and unsupported tails',()=>{
 const obs=[{i:0,c:1,t:1},{i:1,c:2,t:1},{i:2,c:4,t:1},{i:3,c:1,t:2},{i:4,c:0,t:336}];
 near(incidence(obs,[1,1,1,1,1],336),.2+.6*.5);
 near(incidence(obs,[2,1,1,3,3],336),.2+.7*.5);
 assert.equal(incidence([{i:0,c:4,t:10}],[1],336),null);
 assert.equal(incidence([{i:0,c:3,t:10}],[1],336),0);
 assert.equal(incidence([] ,[],336),null);
});
test('H1 shift and p match R wilcox.test with ties and continuity correction',()=>{
 assert.equal(example.h1.shift,-68);assert.deepEqual(example.h1.ci,[-73,-62]);
 near(example.h1.p,2.82822904032529e-45,1e-55);
 assert.equal(durationTest([1,1,4],[1,3,4]).shift,0);
 assert.equal(durationTest([],[]).shift,null);
 assert.equal(durationTest(Array(30).fill(5),Array(30).fill(5)).p,null);
});
test('stratified resampling, overlap weights and competing-risk differences match synthetic R reference',()=>{
 near(example.results.h2.weighted.rd,-1.15880200677228);
 near(example.results.h4.weighted.rd,-1.72025958512803);
 near(example.results.h2.weighted.ci[1],9.30972240087249);
 assert.equal(example.results.h3Received.weighted.valid,2000);
 for(const x of example.baseline.slice(-7))near(x.after,0);
 assert.ok(example.diagnostics.ess[0]<100&&example.diagnostics.ess[1]<200);
 assert.ok(example.sequence.open4);
});
test('one small arm, missing baseline values or separation cannot yield an adjusted verdict',()=>{
 const rows=simulateRows();
 const run=rows=>analyzeStop({source:'demo',rows,plan:{ref:'test',margin:10}});
 for(const sample of [rows.slice(0,85),rows.slice(0,98).map(r=>({...r,cr:null})),rows.slice(0,100).map(r=>({...r,pip:r.a}))]){
   const z=run(sample);
   assert.ok(z.diagnostics.reason);assert.equal(z.results.h2.weighted,null);assert.equal(z.sequence.open3,false);
 }
 const partial=run(rows.map((r,i)=>i%3===0&&i<225?{...r,h2:null}:r));
 assert.equal(partial.results.h2.weighted,null);assert.equal(partial.results.h2.counts[0].n,25);
 assert.equal(partial.results.missingDeath.counts[0].n,100);
 assert.equal(partial.sequence.open3,false);
});
test('strict NI boundaries, simultaneous H1/H2 and signed H3 margin gate H4',()=>{
 const {h1,results,plan,clean}=structuredClone(example);
 const check=()=>sequence(h1,results,plan,clean);
 plan.margin=null;assert.equal(check().open4,false);assert.equal(check().infection,null);
 plan.margin=10;results.h3Received.weighted.ci[1]=10;assert.equal(check().open4,false);
 results.h2Received.weighted.ci[1]=10;assert.equal(check().open3,false);
 results.h2Received.weighted.ci[1]=9;plan.ref='';assert.equal(check().open3,false);
 plan.ref='signed';clean.primary=false;assert.equal(check().open3,false);
 clean.primary=true;h1.p=.05;assert.equal(check().open3,false);
});
test('settings require a plan reference and respect data lock',()=>{
 assert.throws(()=>validateSettings({stopH3Margin:8}),/SAP/);
 assert.throws(()=>validateSettings({stopSapRef:'test',stopH3Margin:11}),/SAP/);
 const locked=validateSettings({stopSapRef:'test',stopH3Margin:7,dataLockedAt:at(12)});
 assert.throws(()=>validateSettings({...locked,stopH3Margin:8},locked),/khóa/);
});
test('aggregate report separates the numerical simulation and escapes plan identifiers',()=>{
 const simulation=reportFiles(example);
 assert.equal(parseCsv(simulation['phan_tich_t24.csv']).length,300);
 assert.equal(parseCsv(simulation['hieu-nguy-co.csv']).length,22);
 const files=reportFiles(analyzeStop(stopSource(demo(),{demo:true,ref:'<script>bad</script>'})));
 assert.ok(!files['phan_tich_t24.csv']);assert.doesNotMatch(files['bao-cao.html'],/<script>|VAN-00|AUC-DEMO/);
});
test('concentration discrepancy stays a query and never removes a T24 patient',()=>{
 const r=stopDemo()[0];
 r.earlyStop.values.H08[0].reading='179';
 const t=stopInventory([r],{demo:true});
 assert.equal(t.classified,1);
 assert.ok(t.rows[0].issues.some(s=>s.includes('H08')));
 assert.equal(stopSource(t,{demo:true}).rows[0].check,1);
});
