import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStudy,createDemoRecords,createEmptyRecord,DEFAULT_SETTINGS} from '../public/engine.js';
import {buildManuscriptBlocks,modelTable} from '../public/manuscript-content.js';
import {chartSvg,renderChartGallery} from '../public/manuscript-charts.js';
import {renderManuscript,buildDocx,buildDatasetFiles,importCsvBundle,parseCsv,templateFiles} from '../public/reports.js';
function unzipStored(bytes){const out={},view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let i=0;while(i+30<bytes.length&&view.getUint32(i,true)===0x04034b50){const method=view.getUint16(i+8,true),n=view.getUint16(i+26,true),extra=view.getUint16(i+28,true),size=view.getUint32(i+18,true);assert.equal(method,0);const start=i+30+n+extra;out[new TextDecoder().decode(bytes.subarray(i+30,i+30+n))]=bytes.subarray(start,start+size);i=start+size;}return out;}
let demo;
const fixture=()=>demo||=(analyzeStudy(createDemoRecords(),DEFAULT_SETTINGS,{includeDemo:true,bootstrap:30}));
test('full report retains six chapters and all protocol result table families',()=>{
 const a=fixture(),blocks=buildManuscriptBlocks(a,DEFAULT_SETTINGS),titles=blocks.filter(b=>b.type==='h').map(b=>b.text),tables=blocks.filter(b=>b.type==='table');
 for(let c=1;c<=6;c++)assert.ok(titles.some(t=>t.startsWith('CHƯƠNG '+c+'.')));
 for(let n=1;n<=11;n++)assert.ok(tables.some(t=>new RegExp('^Bảng 4\\.'+n+'(?:[a-z]|[. ])').test(t.title)),`Bảng4.${n}`);
 assert.ok(tables.find(t=>t.id==='4-9').rows.some(r=>r[0].startsWith('MPE')));
 assert.ok(tables.find(t=>t.id==='4-9').rows.some(r=>r[0].startsWith('F30')&&r[1].includes('[')));
 assert.ok(blocks.some(b=>b.type==='h'&&b.text.includes('5.9.')));
 assert.ok(blocks.some(b=>b.type==='table'&&b.id==='audit-quality'));
 assert.equal(tables.find(t=>t.id==='crf-p1').rows.length,8);
 assert.equal(tables.find(t=>t.id==='crf-p2').rows.length,6);
});
test('all statistics in summary matrix keep confidence intervals, units and reference context',()=>{
 const m={name:'Model',n:5,mdpe:1,mdape:2,mpe:3,mape:4,rmse:5,rmsePercent:6,f20:40,f30:60,accuracy:80,kappa:.65,ci:{mdpe:[-1,2],mdape:[1,3],mpe:[2,4],mape:[3,5],rmse:[4,6],rmsePercent:[5,7],f20:[20,60],f30:[40,80],accuracy:[60,90]},blandAltman:{biasRatio:1.03,loaLow:.8,loaHigh:1.2,ciLow:[.7,.9],ciHigh:[1.1,1.4],proportionalBias:{slope:.1,p:.2}},accepted:true};
 const t=modelTable([m]);assert.ok(t.rows.find(r=>r[0].startsWith('MPE'))[1].includes('3,0 [2,0; 4,0]'));assert.ok(t.rows.find(r=>r[0].startsWith('LoA dưới'))[1].includes('0,800 [0,700; 0,900]'));assert.ok(t.rows.find(r=>r[0].startsWith('RMSE (%)'))[1].includes('6,0 [5,0; 7,0]'));
});
test('figures use actual observations and Carkeet confidence bands without nonfinite graphics',()=>{
 const a=fixture(),blocks=buildManuscriptBlocks(a,DEFAULT_SETTINGS).filter(b=>b.type==='chart');
 assert.ok(blocks.some(b=>b.kind==='histogram'));assert.ok(blocks.some(b=>b.kind==='peCrcl'));assert.ok(blocks.filter(b=>b.kind==='blandAltman').length===a.models.length);
 for(const block of blocks){const svg=chartSvg(block);assert.ok(svg.startsWith('<svg'));assert.ok(!/NaN|undefined|Infinity/.test(svg));assert.ok(!/<script/.test(svg));}
 const b=blocks.find(b=>b.kind==='scatter');assert.equal((chartSvg(b).match(/<circle/g)||[]).length,b.model.points.length);
 assert.ok(renderChartGallery(a).includes('Bland–Altman'));
});
test('Word contains all figures as separate native drawing resources and repeated table headings',async()=>{
 const a=fixture(),figures=buildManuscriptBlocks(a,DEFAULT_SETTINGS).filter(b=>b.type==='chart'&&!b.empty),svgCalls=[];
 const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z/bsAAAAASUVORK5CYII='),c=>c.charCodeAt(0));
 const zip=unzipStored(await buildDocx(a,DEFAULT_SETTINGS,{rasterizeSvg:async(svg,b)=>{svgCalls.push(b.id);return png;}})),doc=new TextDecoder().decode(zip['word/document.xml']);
 assert.equal(svgCalls.length,figures.length);assert.equal(Object.keys(zip).filter(k=>k.startsWith('word/media/')).length,figures.length);assert.equal((doc.match(/<w:drawing>/g)||[]).length,figures.length);assert.ok(doc.includes('w:tblHeader'));assert.ok(doc.includes('CHƯƠNG 2. TỔNG QUAN TÀI LIỆU'));assert.ok(doc.includes('Bảng 4.11'));assert.ok(!/undefined|NaN/.test(doc));
 const ids=[...doc.matchAll(/wp:docPr id="(\d+)"/g)].map(r=>r[1]);assert.equal(new Set(ids).size,ids.length);
});
test('empty report does not fabricate clinical results, approval or zero unknown source totals',()=>{
 const a=analyzeStudy([],DEFAULT_SETTINGS,{bootstrap:0});const h=renderManuscript(a,{...DEFAULT_SETTINGS,principalInvestigator:'<script>bad</script>',pilotCompleted:'no',sourcesVerified:'no'});
 assert.ok(h.includes('chưa có ca đủ điều kiện'));assert.ok(h.includes('CHƯA BỔ SUNG'));assert.ok(!h.includes('<script>bad'));assert.ok(h.includes('&lt;script&gt;'));assert.ok(!/NaN|undefined|Infinity/.test(h));assert.ok(h.includes('Chưa xác nhận'));
 assert.doesNotMatch(h,/Chưa có\s*%/);
 const blocks=buildManuscriptBlocks(a,{...DEFAULT_SETTINGS,pilotCompleted:'no',sourcesVerified:'no'}),table=blocks.find(b=>b.type==='table'&&b.id==='readiness');assert.equal(table.rows.find(r=>r[0]==='Thí điểm 10–20 hồ sơ')[1],'Chưa ghi nhận');
});
test('CSV round trip preserves newly required assay, microbiology, follow-up and independent review fields',async()=>{
 const r=createEmptyRecord('AUC-EXPORT');r.patient.microbiology='MRSA, bệnh phẩm hô hấp';r.patient.micMethod='Broth microdilution';r.renalFollowup={creatinineAssay:'Enzymatic',treatmentEnd:'2026-03-03T12:00',observedThrough:'2026-03-03T12:00',complete:'yes'};r.quality={collector:'A',independentReviewer:'B',independentReviewedAt:'2026-03-05T11:00',discrepancyDetected:'yes',discrepancyFields:'tdm.peakTime',discrepancyResolution:'Đối chiếu phiếu',resolutionCompleted:'yes'};r.creatinines=[{time:'2026-03-01T07:00',value:1.2,unit:'mg/dL',assay:'Enzymatic'}];
 const f=await buildDatasetFiles([r],DEFAULT_SETTINGS,analyzeStudy([r],DEFAULT_SETTINGS,{bootstrap:0})),files=['patients.csv','doses.csv','creatinines.csv'].map(name=>({name,text:async()=>f[name]})),round=await importCsvBundle(files);
 assert.deepEqual(round.errors,[]);assert.equal(round.records[0].patient.microbiology,r.patient.microbiology);assert.equal(round.records[0].creatinines[0].assay,'Enzymatic');assert.deepEqual(round.records[0].quality,r.quality);assert.deepEqual(round.records[0].renalFollowup,r.renalFollowup);
 assert.ok(f['tables/4-9.csv']);assert.ok(f['figures/4-1.svg']);assert.ok(f['bao-cao-nghien-cuu.html']);assert.ok(JSON.parse(f['manifest.json']).outputTables>20);assert.equal(parseCsv(templateFiles()['patients.csv']).length,0);
});
test('intentional demo export is labeled and a demo analysis cannot contaminate a real export',async()=>{
 const examples=createDemoRecords(),a=fixture(),real=createEmptyRecord('AUC-REAL');
 const demoFiles=await buildDatasetFiles([...examples,real],{...DEFAULT_SETTINGS,isDemo:true},a),demoManifest=JSON.parse(demoFiles['manifest.json']);
 assert.equal(demoManifest.isDemo,true);assert.equal(demoManifest.recordCount,examples.length);assert.ok(demoFiles['HUONG-DAN.txt'].startsWith('DỮ LIỆU GIẢ LẬP'));assert.ok(demoFiles['figures/4-1.svg'].includes('DỮ LIỆU GIẢ LẬP'));assert.ok(parseCsv(demoFiles['patients.csv']).every(r=>r.id.startsWith('AUC-DEMO-')));
 const realFiles=await buildDatasetFiles([...examples,real],{...DEFAULT_SETTINGS,bootstrapReplicates:0},a),realAnalysis=JSON.parse(realFiles['analysis.json']);assert.equal(realAnalysis.isDemo,false);assert.equal(realAnalysis.counts.screened,1);assert.deepEqual(realAnalysis.reproducibility.sourceRecordIds,['AUC-REAL']);
});
