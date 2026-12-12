// Prospective ICU registry. Only recorded source values travel with an episode.
// Recompute all derived values for the editor, audit, study counts and exports.
import {stopSource} from './stop-data.js';
import {schema,CRFCalc,Dictionary,Audit} from './stop-crf.js';
import {createEmptyRecord,parseTime} from './engine.js';
import {makeZip,toCsv} from './reports.js';

const groups=schema.sections.flatMap(s=>s.groups.filter(g=>!g.legacy));
const fields=groups.filter(g=>!g.key).flatMap(g=>g.fields);
const enrolled=v=>v.S11==='1'&&v.S13==='1';
const known=x=>typeof x==='string'&&!['','NA','UNK','9'].includes(x);
const patient=r=>String(r.sharedResearch?.patientCode||'').trim().toUpperCase();
const instant=CRFCalc.instant;
const validId=x=>/^VAN-\d{3}$/.test(x||'');
const validScreen=x=>/^\d+$/.test(x||'')&&+x>=1&&+x<=9999;
const isDemo=r=>!!r.isDemo||/^AUC-DEMO(?:-|$)/i.test(r.id);
const local=time=>{
 const n=parseTime(time);
 return n===null||n%60000!==0?'':new Date(n+7*3600000).toISOString().slice(0,16);
};
const editable=f=>!['auto','note'].includes(f.type);
export const stopSelected=r=>r?.earlyStop?.scope==='yes';
export function stopShape(s){
 if(s===undefined)return true;
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 if(!obj(s)||!['','yes','no','unknown',undefined].includes(s.scope)||
    ![undefined,1].includes(s.version)||!['','yes','no','unknown',undefined].includes(s.atT24))return false;
 const v=s.values??{};
 const strings=o=>obj(o)&&Object.values(o).every(x=>typeof x==='string');
 if(!obj(v))return false;
 for(const [k,x] of Object.entries(v)){
   const g=groups.find(g=>g.key===k);
   if(g){if(!Array.isArray(x)||x.length>(g.maxRows||g.rows?.length||200)||!x.every(strings))return false;}
   else if(['review1','review2'].includes(k)){if(!strings(x))return false;}
   else if(typeof x!=='string')return false;
 }
 if(v.packetEvidence){try{if(!strings(JSON.parse(v.packetEvidence)))return false;}catch{return false;}}
 return true;
}
function columns(row,fs){
 const out={};
 for(const f of fs)if(editable(f)&&row[f.id])out[f.id==='value'?'reading':f.id]=row[f.id];
 return out;
}
export function pack(v){
 const out=columns(v,fields);
 for(const g of groups)if(g.key&&v[g.key]?.length)out[g.key]=v[g.key].map(row=>columns(row,g.fields));
 for(const k of ['review1','review2','packet1','packet2','packetEvidence','reviewNote','blindCode'])
   if(v[k])out[k]=structuredClone(v[k]);
 return out;
}
export function unpack(r){
 if(!stopShape(r.earlyStop))throw Error('Sai cấu trúc phiếu ngừng sớm. Kiểm tra bản sao JSON.');
 const v=structuredClone(r.earlyStop?.values||{});
 for(const key of ['H08','B11'])for(const row of v[key]||[]){
   if(row.reading){row.value=row.reading;delete row.reading;}
 }
 if(enrolled(v))for(const g of groups)if(g.rows){
   const rows=v[g.key]??=[];
   while(rows.length<g.rows.length)rows.push({});
 }
 return CRFCalc.derive(v,r.id);
}

// Explicit, one-way fill. Use an actual first infusion, never the earliest
// available fragment of an incomplete infusion history or a planned dose.
export function sharedFill(r,v){
 const p=r.patient||{},doses=r.doses||[],first=doses.filter(d=>+d.sequence===1);
 const start=first.length===1&&first[0].timeSource==='actual'&&+first[0].amountMg>0&&
  !doses.some(d=>parseTime(d.start)!==null&&parseTime(d.start)<parseTime(first[0].start))?local(first[0].start):'';
 const data={S02:start,B01:start,S04:+p.age>0?(+p.age>=18?'1':'0'):'',
   A02:+p.age>=18&&+p.age<=110?p.age:'',A03:({male:'1',female:'2'})[p.sex],A04:+p.weightKg>=25&&+p.weightKg<=250?p.weightKg:'',A06:local(p.icuAdmission)};
 const added={},conflicts=[];
 for(const [k,x] of Object.entries(data)){
  if(!x)continue;
  if(v[k]&&String(x)!==v[k]&&!(+x===+v[k]))conflicts.push(k);
  else if(!v[k]&&(enrolled(v)||['S02','B01','S04'].includes(k)))added[k]=String(x);
 }
 const measurements=[],seen=new Map((v.H08||[]).map(m=>[m.at,m]));
 if(enrolled(v))for(const row of r.creatinines||[]){
   const at=local(row.time),unit=({'mg/dL':'mgdl','umol/L':'umol'})[row.unit];
   if(!at||!unit||!(+row.value>0)||['estimated','unknown'].includes(row.timingQuality))continue;
   const m={at,unit,value:String(row.value)},prev=seen.get(at);
   if(prev){if(prev.unit!==unit||+prev.value!==+m.value)conflicts.push('H08 '+at);continue;}
   if((v.H08?.length||0)+measurements.length>=200){conflicts.push('H08 quá 200 dòng');break;}
   if(Dictionary.numericIssue(groups.find(g=>g.key==='H08').fields.find(f=>f.id==='value'),m)){conflicts.push('H08 '+at);continue;}
   seen.set(at,m);measurements.push(m);
 }
 const levels=[],knownTimes=new Map((v.B11||[]).map(x=>[x.at,x]));
 const s=r.sharedResearch||{},tdm=r.tdm||{};
 const pair=['peak','trough'].map(type=>({...s[type+'Meta'],type,time:tdm[type+'Time'],valueMgL:tdm[type+'MgL']}));
 if(enrolled(v))for(const x of [...pair,...(s.concentrations||[])]){
   const at=local(x.time);
   if(!at||!(+x.valueMgL>0&&+x.valueMgL<=100)||x.qualifier!=='quantified'||x.resultStatus!=='final'||x.timingQuality!=='actual')continue;
   const prior=knownTimes.get(at);
   if(prior){if(+prior.value!==+x.valueMgL)conflicts.push('B11 '+at);continue;}
   if((v.B11?.length||0)+levels.length>=30){conflicts.push('B11 quá 30 dòng');break;}
   // The source label 'peak' by itself does not prove the indication 'used for AUC'.
   const row={at,value:String(x.valueMgL),type:({trough:'1',random:'2'})[x.type]||''};
   levels.push(row);knownTimes.set(at,row);
 }
 return {added,measurements,levels,conflicts};
}
export function applyShared(r,v){
 const {added,measurements,levels}=sharedFill(r,v);
 Object.assign(v,added);
 if(levels.length)(v.B11??=[]).push(...levels);
 if(measurements.length)(v.H08??=[]).push(...measurements);
 return CRFCalc.derive(v,r.id);
}
export function stopErrors(r){
 if(!['','retrospective','prospective',undefined].includes(r.sharedResearch?.collectionMode))return ['Cách thu thập không hợp lệ.'];
 if(!stopShape(r.earlyStop))return ['Cấu trúc phiếu ngừng sớm không hợp lệ.'];
 if(!stopSelected(r))return [];
 const v=unpack(r);
 return Dictionary.errors(schema,v);
}
function duplicateKeys(rows,fn){
 const seen=new Set(),dups=new Set();
 for(const x of rows){const k=fn(x);if(!k)continue;if(seen.has(k))dups.add(k);seen.add(k);}
 return dups;
}
const screen=v=>validScreen(v.S01)?String(+v.S01):'';
export function stopInventory(records,{demo=false}={}){
 const rows=records.filter(r=>r&&r.status!=='archived'&&isDemo(r)===demo&&stopSelected(r)).map(r=>{
   const invalid=!stopShape(r.earlyStop),v=invalid?{}:unpack(r);
   return {r,v,invalid,inside:enrolled(v),person:patient(r),issues:[],block:[]};
 });
 const cohort=rows.filter(x=>x.inside);
 const screens=duplicateKeys(rows,x=>screen(x.v)),codes=duplicateKeys(cohort,x=>x.v.S14),people=duplicateKeys(cohort,x=>x.person);
 for(const x of rows){
   const {v,r,person,block}=x,t=instant(v.D10);
   const audit=Audit.check(schema,v);
   const conflicts=sharedFill(r,v).conflicts;
   // A disputed lab during follow-up is a query, not a reason to delete
   // an otherwise eligible patient from the T24 denominator.
   const labs=conflicts.filter(k=>/^(B11|H08) /.test(k));
   const identity=conflicts.filter(k=>!labs.includes(k));
   if(x.invalid)block.push('Sai cấu trúc phiếu');
   if(!screen(v)||screens.has(screen(v)))block.push('Thiếu hoặc trùng S01');
   if(v.S13==='1'&&!x.inside)block.push('S11 chưa xác nhận vào đoàn hệ');
   if(x.inside){
     if(!person||people.has(person))block.push('Thiếu hoặc trùng mã người bệnh trong đoàn hệ');
     if(!validId(v.S14)||codes.has(v.S14))block.push('Thiếu hoặc trùng mã VAN');
     if(t===null||!v.D?.some(d=>['D02a','D02b','D02c','D02d','D03','D04','D05'].every(k=>d[k]==='1')&&instant(d.D01)>=instant(v.D07)&&instant(d.D01)<=instant(v.S02)+72*3600000))block.push('Chưa đủ bằng chứng T0');
     if(r.earlyStop.atT24!=='yes'||['W01','W02','W03'].some(k=>v[k]!=='0')||
       [v.K06,v.K08].some(d=>instant(d)!==null&&instant(d)<=t))
       block.push('Đối chiếu còn sống, còn nằm viện và Phiếu 8 tại T24');
     if(!['1','2'].includes(v.G07))block.push('Chưa phân nhóm G07 hoặc ngoài tập T24');
     if(v.G07==='1'&&v.B07!=='1')block.push('Chưa xác minh liều cuối');
     if(v.G07==='1'&&((instant(v.B05)!==null&&v.B05!==v.G06at)||
       [v.G15,v.M04at].some(d=>instant(d)!==null&&instant(d)<=t)))block.push('Đối chiếu ngừng và khởi lại đến T24');
     if(v.G07==='2'&&!['0','1'].includes(v.G06))block.push('Chưa ghi tình trạng y lệnh ngừng');
     const gates=audit.filter(a=>/^R(02|04|05|06|07|09|10|11|12) ·/.test(a));
     if(gates.length)block.push('Rà soát '+gates.map(a=>a.slice(0,3)).join(', '));
     if(instant(v.B01)===null||v.S02!==v.B01)block.push('Đối chiếu S02 và B01');
     if(identity.length)block.push('Khác dữ liệu chung ở '+identity.join(', '));
     if(labs.length)audit.push('Đối chiếu xét nghiệm với hồ sơ chung ở '+labs.join(', '));
   }
   block.push(...Dictionary.errors(schema,v));
   x.issues=[...block,...audit];
   x.group=x.inside&&!block.length?v.G07:null;
   x.stage=x.group==='1'?'Ngừng sớm':x.group==='2'?'Tiếp tục':x.inside?'Đối chiếu T24':
     ['2','3','4','5','6'].includes(v.S13)?'Không vào đoàn hệ':'Đang sàng lọc';
 }
 const landmark=rows.filter(x=>x.group);
 const count=fn=>landmark.filter(({v})=>fn(v)).length;
 const risk=count(v=>v.H06==='1');
 return {rows,screened:rows.length,enrolled:cohort.length,classified:landmark.length,early:count(v=>v.G07==='1'),
   continued:count(v=>v.G07==='2'),flagged:rows.filter(x=>x.issues.length).length,
   coverage:[['H1 · Thời gian dùng thuốc',count(v=>v.B07==='1'&&v.B09!=null),landmark.length],
   ['H2 · Tình trạng sống ngày 28',count(v=>known(v.k11_tv28)),landmark.length],
   ['H3 · Kết luận nhiễm khuẩn',count(v=>known(v.J14)),landmark.length],
   ['H4 · AKI xác nhận ngày 14',count(v=>v.H06==='1'&&['0','1'].includes(v.H11confirm)),risk]],
   pendingRisk:count(v=>!['0','1'].includes(v.H06))};
}

export function stopFiles(inv,demo=false,locked=false){
 if(!inv.rows.length)throw Error('Chưa có đợt ngừng sớm để xuất.');
 const tables={},trace=[],control=[];
 for(const {r,v,inside,group,issues,block,invalid} of inv.rows){
   if(invalid||isDemo(r)!==demo)throw Error('Kiểm tra cấu trúc hoặc nguồn minh họa của phiếu.');
   if(block.length&&(!inside||!validId(v.S14)||!instant(v.D07)||block.some(m=>/trùng|Thiếu hoặc|S11/.test(m))))
      throw Error(r.id+' · '+block.join(' · '));
   for(const [name,data] of Object.entries(Dictionary.tables(schema,v)))if(data.length)(tables[name]??=[]).push(...data);
   trace.push({scr_id:v.S01,study_id:inside?v.S14:'',episode_id:r.id,revision:r.revision||0,
     t0:v.D07||'',t24:v.D10||'',doi_chieu:issues.join(' | ')});
   if(inside)control.push({study_id:v.S14,con_nam_vien_t24:r.earlyStop.atT24||'',du_moc_t24:group?'1':'0',nhom_t24:group==='1'?'1':group==='2'?'0':'',ly_do:block.join(' | ')});
 }
 tables.doi_chieu=trace;if(control.length)tables.moc_t24=control;
 if((demo||locked)&&inv.classified)tables.phan_tich_t24=stopSource(inv,{demo,locked}).rows;
 const files={};
 for(const [name,data] of Object.entries(tables)){
   const cols=Object.keys(data[0]);
   // Protect formula-like free text, but keep negative numeric changes as numbers for R.
   files[name+'.csv']=toCsv(cols,data.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='string'&&/^-\d+(?:\.\d+)?$/.test(v)?Number(v):v]))));
 }
 files['manifest.json']=JSON.stringify({schema:'vancomycin-stop-1',isDemo:demo,locked,generatedAt:new Date().toISOString(),
   screened:inv.screened,enrolled:inv.enrolled,classified:inv.classified,flagged:inv.flagged,
   status:'Dữ liệu nguồn và bảng đối chiếu. Xem báo cáo tổng hợp riêng trong Phân tích H1–H4.',timeZone:'Asia/Ho_Chi_Minh'},null,2);
 return files;
}
export function downloadStop(inv,demo,locked){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([makeZip(stopFiles(inv,demo,locked))],{type:'application/zip'}));
 a.download=(demo?'MINH-HOA-':'')+'ngung-som-vancomycin.zip';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export function stopDemo(){
 return ['1','2','3',''].map((group,i)=>{
   const r=createEmptyRecord('AUC-DEMO-STOP-'+(i+1));
   r.isDemo=true;r.sharedResearch={patientCode:'DEMO-S'+(i+1),aucScope:'bayesian_only',bayesianUse:'no'};
   const start='2027-01-0'+(i+1)+'T08:00',at=h=>new Date(instant(start)+h*3600000).toISOString().slice(0,16);
   Object.assign(r.patient,{age:52+i,sex:i%2?'female':'male',weightKg:60+i,icuAdmission:at(-3)});
   r.doses=[{sequence:1,start,end:at(2),amountMg:1000,timeSource:'actual'}];
   r.creatinines=[{time:at(-1),value:80,unit:'umol/L'},{time:at(52),value:85,unit:'umol/L'},{time:at(92),value:87,unit:'umol/L'}];
   const v={S01:String(i+1),S03:'1',S05:'1',S06:'1',S08:'0',S09:'0',S10:'1'};
   if(group)Object.assign(v,{S11:'1',S13:'1',S14:'VAN-00'+(i+1),A05:at(-6),D:[{D01:at(54),D02a:'1',D02b:'1',D02c:'1',D02d:'1',D03:'1',D04:'1',D05:'1'}],
     G07:group,G06:i?'0':'1',G06at:i?'':at(60),B05:i?'':at(60),B06:i?'':at(48),B07:i?'':'1',W01:'0',W02:'0',W03:'0',
     Mdays:Array.from({length:14},(_,j)=>({v:j<3||i===1&&j<6?'1':''}))});
   else Object.assign(v,{S06:'0',S13:'3',S07:at(24),S08:'',S09:'',S10:''});
   applyShared(r,v);
   r.earlyStop={version:1,scope:'yes',atT24:group?'yes':'',values:pack(v)};
   return r;
 });
}
