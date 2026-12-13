// Form A 1.0: seven source tables + A0 and reviewed A8 mapping. No patient identifiers.
import {emptyData,validateData,parseCSV,day,dOf,codeOk,GROUPS} from './schema.mjs';
import {baseline,outcome} from './engine.mjs';
export const COLUMNS={
 patient:'study_id birth_year sex insurance first_enc_date last_enc_date death_date',
 encounter:'enc_id study_id enc_date enc_type clinic_id specialty prescriber_id sbp dbp',
 diagnosis:'enc_id adm_id dx_code dx_position dx_text',
 prescription:'rx_id study_id enc_id rx_date rx_setting drug_code ingredient strength strength_unit route daily_dose days_supply quantity',
 lab:'lab_id study_id sample_date sample_time test result_raw unit_raw lab_setting adm_id method',
 admission:'adm_id study_id adm_date adm_time dis_date dis_status',
 procedure:'proc_id study_id proc_date proc_type'
};
export const templates=()=>Object.fromEntries(Object.entries(COLUMNS).map(([k,v])=>[k+'.csv',v.split(' ').join(',')+'\r\n']));
export const a0Template=()=>({query_ref:'',query_sha256:'',operator_code:'',extract_date:'',extract_from:'',extract_through:'',study_start:'',study_end:'',complete_extraction_confirmed:false,system_changes:''});
export const a8Template=()=>({version:'',approval_ref:'',derivation_ref:'',ckd_epi:'',pregnancy_lookback_days:null,proteinuria_rule:'',drugs:{},diagnoses:{},proteinuria_results:{},lab_resolutions:{},lab_exclusions:{}});
const missing=x=>['','-97','-98','-99'].includes(String(x??'').trim()),iso=x=>new Date(x*86400000).toISOString().slice(0,10);
function dt(x,required=true){if(missing(x)){if(required)throw Error('Thiếu ngày');return '';}let s=String(x).trim(),m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(m)s=m[3]+'-'+m[2]+'-'+m[1];if(day(s)===null)throw Error('Ngày không hợp lệ');return s;}
function timestamp(d,t){const s=dt(d);if(missing(t))return s;const v=String(t);if(!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v))throw Error('Giờ không hợp lệ');return s+'T'+v;}
function numeric(x){if(missing(x))return '';const s=String(x).trim();if(!/^\d+([.,]\d+)?$/.test(s)||!Number.isFinite(Number(s.replace(',','.'))))throw Error('Số phi chuẩn cần rà soát');return s.replace(',','.');}
function key(x){if(!codeOk(x))throw Error('Mã nghiên cứu/khóa không hợp lệ');return x;}
function lookup(o,k,label){if(!Object.hasOwn(o||{},k))throw Error('Mã '+label+' chưa đối chiếu: '+k);return o[k];}
function rows(k,txt){if(typeof txt!=='string')throw Error('Thiếu '+k+'.csv');const rr=parseCSV(txt),h=rr.shift(),cols=COLUMNS[k].split(' ');if(!h||h.length!==cols.length||new Set(h).size!==h.length||cols.some(x=>!h.includes(x)))throw Error('Tiêu đề '+k+'.csv không đúng mẫu A');return rr.map(r=>{if(r.length!==h.length)throw Error('Sai số cột '+k);return Object.fromEntries(h.map((v,i)=>[v,r[i].trim()]));});}
const sets={'1':'outpatient','2':'emergency','3':'inpatient'},rxsets={'1':'outpatient','2':'emergency','3':'discharge','4':'inpatient'},routes={'1':'oral','2':'injection','3':'rectal','4':'topical','5':'eye','6':'other'},dis={'1':'discharged','2':'transferred','3':'death','4':'unknown'},proc={'1':'acute_dialysis','2':'chronic_dialysis','3':'contrast','4':'kidney_transplant'};
const indications=['osteoarthritis','back_pain','gout','injury','headache','other'],conditions=['diabetes','heart_failure','coronary','cerebrovascular','liver','copd','gout','cancer'],meds={sglt2:'SGLT2',ccb:'CCB',beta_blocker:'BETA_BLOCKER',metformin:'METFORMIN',aspirin_low:'ASPIRIN_LOW',anticoagulant:'ANTICOAGULANT',steroid:'STEROID',ppi:'PPI',allopurinol:'ALLOPURINOL',nephrotoxic_abx:'NEPHROTOXIC_ABX'};
const icdFlags=new Set(['aki','renal_exclusion','pregnancy','acute_illness','nc_care','pc_gi',...conditions,...indications.map(x=>'indication_'+x)]);
const yn=b=>b?'yes':'no',between=(v,a,b)=>v!==null&&v>=a&&v<=b;
export function ckdepi2021(age,sex,umol){if(age<18||!['male','female'].includes(sex)||!(umol>0))return null;const f=sex==='female',x=umol/88.4/(f?.7:.9);return 142*Math.min(x,1)**(f?-.241:-.302)*Math.max(x,1)**(-1.2)*.9938**age*(f?1.012:1);}
export function convertFormA(texts,a,d,{demo=false}={}){
 const filled=v=>typeof v==='string'&&v.trim().length>0;
 if(!filled(a?.query_ref)||!codeOk(a?.operator_code)||a.complete_extraction_confirmed!==true||!filled(d?.version)||!filled(d?.approval_ref)||!filled(d?.derivation_ref)||d.ckd_epi!=='2021_creatinine'||!Number.isInteger(d.pregnancy_lookback_days)||d.pregnancy_lookback_days<0||d.pregnancy_lookback_days>365||d.proteinuria_rule!=='any_positive'||!d.drugs||!d.diagnoses||!d.proteinuria_results||! /^[a-f0-9]{64}$/i.test(a.query_sha256||''))throw Error('A0/A8 cần hoàn tất xác nhận truy vấn, thời gian, từ điển, CKD-EPI và quy tắc dẫn xuất.');
 if(demo&&(!a.query_ref.startsWith('SIM-')||!d.approval_ref.startsWith('SIM-')))throw Error('Pages chỉ nhận SIM- giả lập');
 const from=day(dt(a.extract_from)),through=day(dt(a.extract_through)),start=day(dt(a.study_start)),end=day(dt(a.study_end)),ex=day(dt(a.extract_date));
 if(through-from>36525||from>start-365||start>end||end>through||through>ex)throw Error('Khoảng dữ liệu không phù hợp');
 const raw=Object.fromEntries(Object.keys(COLUMNS).map(k=>[k,rows(k,texts[k])])),out=emptyData(),t=out.tables,qa={source_rows:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v.length])),duplicates_labs:0,missing_baselines:0,missing_days:0,lab_exclusions:0,lab_resolutions:0};
 if(!raw.patient.length)throw Error('A1 · patient.csv chỉ có tiêu đề. Cần ít nhất một dòng bệnh nhân để thay nguồn.');
 Object.assign(qa,{duplicates_rx:0,bp_flags:0,age_flags:0,potassium_flags:0,creat_flags:0,
  icd_valid:0,icd_total:0,creat_total:0,creat_unit:0,opd_total:0,opd_dx:0,missing_ingredients:0,
  raw_days_missing:0,by_year:{},by_month:{},source_patients:raw.patient.length});
 const bump=(date,k)=>{const m=date.slice(0,7);qa.by_month[m]??={rx:0,scr:0};qa.by_month[m][k]++;};
 for(let i=from;i<=through;i+=28){const m=iso(i).slice(0,7);qa.by_month[m]??={rx:0,scr:0};}
 qa.by_month[iso(through).slice(0,7)]??={rx:0,scr:0};
 const P=new Map(),V=new Map(),H=new Map(),DX=new Map(),F=new Map(),event=x=>{const s=dt(x);if(!between(day(s),from,through))throw Error('Ngày ngoài khoảng trích');return s;};
 function person(id){if(!P.has(id))throw Error('Khóa study_id chưa liên kết');return id;}
 for(const x of raw.patient){const id=key(x.study_id),birth=Number(numeric(x.birth_year)),first=dt(x.first_enc_date),last=dt(x.last_enc_date),death=dt(x.death_date,false);if(P.has(id)||birth<1900||birth>2008||!Number.isInteger(birth)||day(first)>day(last)||day(last)>through||death&&day(death)>through)throw Error('A1 không hợp lệ');if(demo&&!id.startsWith('SIM-'))throw Error('Chỉ nhận SIM-');const p={id,birth_year:String(birth),sex:lookup({'1':'male','2':'female'},x.sex,'giới'),insurance:missing(x.insurance)?'':x.insurance,data_from:iso(Math.max(from,day(first))),data_through:iso(through),last_enc_date:last,death_date:death};P.set(id,p);t.patients.push(p);F.set(id,[]);}
 for(const x of raw.encounter){const id=key(x.enc_id);if(V.has(id)||missing(x.clinic_id)||missing(x.specialty))throw Error('A2 thiếu/trùng khóa hoặc phòng khám');const v={id,patient_id:person(x.study_id),date:event(x.enc_date),setting:lookup(sets,x.enc_type,'lượt'),clinic:x.clinic_id,specialty:x.specialty,prescriber_code:missing(x.prescriber_id)?'':key(x.prescriber_id),sbp:numeric(x.sbp),dbp:numeric(x.dbp),diagnoses:'',acute_illness:'unknown',indication:'unknown'};if(v.sbp!==''&&!between(+v.sbp,60,260)||v.dbp!==''&&!between(+v.dbp,30,150))qa.bp_flags++;
 if(v.setting==='outpatient')qa.opd_total++;
 V.set(id,v);t.visits.push(v);}
 for(const x of raw.admission){const id=key(x.adm_id);if(H.has(id))throw Error('Trùng adm_id');const h={id,patient_id:person(x.study_id),admit_time:timestamp(event(x.adm_date),x.adm_time),discharge_time:missing(x.dis_date)?'':event(x.dis_date),primary_icd:'',secondary_icd:'',disposition:missing(x.dis_status)?'unknown':lookup(dis,x.dis_status,'ra viện')};H.set(id,h);t.admissions.push(h);}
 for(const x of raw.diagnosis){const v=missing(x.enc_id)?null:V.get(x.enc_id),h=missing(x.adm_id)?null:H.get(x.adm_id);if((!!v+!!h)!==1||!['1','2'].includes(x.dx_position)||!missing(x.enc_id)&&!v||!missing(x.adm_id)&&!h)throw Error('A3 liên kết/vị trí ICD không hợp lệ');if(missing(x.dx_code))throw Error('A3 thiếu mã chẩn đoán.');
 const code=x.dx_code.toUpperCase();qa.icd_total++;if(/^[A-Z]\d[0-9A-Z](?:\.?[A-Z0-9]{1,4})?$/.test(code))qa.icd_valid++;
 const flags=lookup(d.diagnoses,code,'ICD');if(!Array.isArray(flags))throw Error('Mảng cờ ICD chưa duyệt');
 const unknownFlag=flags.some(f=>!icdFlags.has(f));
 if(unknownFlag)throw Error('A8 · Cờ ICD ngoài danh mục của ứng dụng. Kiểm tra lại bảng diagnoses trước khi nhập.');
 F.get((v||h).patient_id).push({date:v?v.date:h.admit_time.slice(0,10),flags});if(v){const arr=DX.get(v.id)||[];arr.push({code,flags});DX.set(v.id,arr);}else if(x.dx_position==='1'){if(h.primary_icd&&h.primary_icd!==code)throw Error('Nhiều ICD chính');h.primary_icd=code;}else h.secondary_icd=[h.secondary_icd,code].filter(Boolean).join(';');}
 for(const v of t.visits){const ds=DX.get(v.id)||[],flags=ds.flatMap(x=>x.flags),ii=indications.filter(x=>flags.includes('indication_'+x));if(v.setting==='outpatient'&&ds.length)qa.opd_dx++;v.diagnoses=[...new Set(ds.map(x=>x.code))].join(';');v.acute_illness=ds.length?yn(flags.includes('acute_illness')):'unknown';v.indication=ii.length===1?ii[0]:ii.length?'unknown':ds.length?'other':'unknown';}
 const rxRows=new Map();
 for(const x of raw.prescription){
 const rowKey=JSON.stringify(x);
 if(rxRows.has(x.rx_id)){
   if(rxRows.get(x.rx_id)!==rowKey)throw Error('A4 · Cùng rx_id nhưng nội dung không khớp.');
   qa.duplicates_rx++;continue;
 }
 rxRows.set(x.rx_id,rowKey);
 const v=V.get(x.enc_id),p=person(x.study_id),date=event(x.rx_date),drug=lookup(d.drugs,x.drug_code,'thuốc'),st=lookup(rxsets,x.rx_setting,'nơi kê');if(!v||v.patient_id!==p||v.date!==date||!drug?.ingredient||!GROUPS.includes(drug.group)||drug.group==='UNMAPPED')throw Error('A4 khóa/nhóm thuốc chưa hợp lệ');if(st!=='discharge'&&st!==v.setting)throw Error('Nơi kê không khớp lượt');let days=numeric(x.days_supply),dose=numeric(x.daily_dose),qty=numeric(x.quantity);if(missing(x.ingredient))qa.missing_ingredients++;
 if(dose!==''&&+dose<=0||qty!==''&&+qty<=0)throw Error('A4 · Liều và số lượng phải dương.');
 const y=date.slice(0,4);qa.by_year[y]??={rx:0,has_days:0,long_supply:0};
 const yr=qa.by_year[y];yr.rx++;if(days){yr.has_days++;if(+days>180)yr.long_supply++;}else qa.raw_days_missing++;
 bump(date,'rx');
 if(!days&&dose&&qty&&drug.quantity_dose_same_unit===true&&Number(dose)>0&&Number.isInteger(Number(qty)/Number(dose)))days=String(Number(qty)/Number(dose));if(!days)qa.missing_days++;t.prescriptions.push({id:key(x.rx_id),patient_id:p,date,visit_id:v.id,prescriber_code:v.prescriber_code,ingredient:drug.ingredient,group:drug.group,route:lookup(routes,x.route,'đường dùng'),strength:[x.strength,x.strength_unit].filter(z=>!missing(z)).join(' '),daily_dose:dose,days,diuretic_class:drug.diuretic_class||'',cox2:drug.cox2||'unknown',rx_setting:st});}
 const seen=new Set(),labRows=new Map();
 for(const x of raw.lab){
 const rawLab=JSON.stringify(x);
 if(labRows.has(x.lab_id)&&labRows.get(x.lab_id)!==rawLab)throw Error('A5 · Cùng lab_id nhưng nội dung không khớp.');
 labRows.set(x.lab_id,rawLab);
 const id=key(x.lab_id),p=person(x.study_id),ts=timestamp(event(x.sample_date),x.sample_time),st=lookup(sets,x.lab_setting,'nơi xét nghiệm'),kind=x.test==='acr'?'proteinuria':x.test;
 if(kind==='creatinine'){qa.creat_total++;if(!missing(x.unit_raw))qa.creat_unit++;}
 if(st==='inpatient'&&(!H.has(x.adm_id)||H.get(x.adm_id).patient_id!==p))throw Error('A5 · Mã nhập viện không liên kết đúng người bệnh.');
 if(!['creatinine','potassium','hba1c','lipid','tsh','proteinuria'].includes(kind))throw Error('A5 xét nghiệm ngoài danh mục');if(Object.hasOwn(d.lab_exclusions||{},id)&&Object.hasOwn(d.lab_resolutions||{},id))throw Error('A8 · Không thể vừa loại vừa sửa cùng một xét nghiệm.');
 if(Object.hasOwn(d.lab_exclusions||{},id)){if(!filled(d.lab_exclusions[id]))throw Error('Cần lý do loại xét nghiệm');qa.lab_exclusions++;continue;}const fix=Object.hasOwn(d.lab_resolutions||{},id)?d.lab_resolutions[id]:undefined;if(fix!==undefined&&!filled(fix?.reason))throw Error('Cần lý do sửa xét nghiệm');if(fix)qa.lab_resolutions++;let value='',unit=String(fix?.unit??x.unit_raw);
 if(kind==='proteinuria'){const cls=lookup(d.proteinuria_results,x.test+'|'+x.result_raw+'|'+x.unit_raw,'protein niệu');if(!['positive','negative'].includes(cls))throw Error('Chưa phân loại protein niệu');value=cls==='positive'?'1':'0';unit='classification';}else if(['hba1c','lipid','tsh'].includes(kind)){value='0';unit='occurrence_only';}else{value=numeric(fix?.value??x.result_raw);if(!value||Number(value)<=0)throw Error('A5 kết quả phi số/thiếu cần rà soát');if(kind==='creatinine'){if(unit==='mg/dL')value=String(Number(value)*88.4);else if(!['µmol/L','μmol/L','umol/L'].includes(unit))throw Error('Đơn vị creatinine chưa duyệt');unit='umol/L';if(Number(value)<20||Number(value)>5000)qa.creat_flags++;if((Number(value)<20||Number(value)>5000)&&!fix)throw Error('Creatinine ngoài 20–5000: xác nhận lab_resolutions');}else if(unit!=='mmol/L')throw Error('Kali cần mmol/L');}
 const fingerprint=JSON.stringify([p,ts,kind,value,unit,st,x.adm_id,x.method,x.result_raw,x.unit_raw]);if(seen.has(fingerprint)){qa.duplicates_labs++;continue;}seen.add(fingerprint);
 if(kind==='creatinine')bump(ts,'scr');
 if(kind==='potassium'&&!between(+value,1.5,9))qa.potassium_flags++;
 t.labs.push({id,source_value:x.result_raw,source_unit:x.unit_raw,method:x.method,patient_id:p,sample_time:ts,kind,value,unit,setting:st,admission_id:missing(x.adm_id)?'':x.adm_id});}
 for(const x of raw.procedure)t.procedures.push({id:key(x.proc_id),patient_id:person(x.study_id),date:event(x.proc_date),kind:lookup(proc,x.proc_type,'thủ thuật')});
 const B=new Map(t.patients.map(p=>[p.id,{p,visits:[],prescriptions:[],labs:[],admissions:[],procedures:[]}]));
 for(const k of ['visits','prescriptions','labs','admissions','procedures'])for(const x of t[k])B.get(x.patient_id)[k].push(x);
 let seq=0;const eligible=new Set(['NSAID_SYSTEMIC','NSAID_TOPICAL','PARACETAMOL','PARACETAMOL_OPIOID']);
 for(const b of B.values()){
  const p=b.p,rx=b.prescriptions,labs=b.labs,flags=F.get(p.id),flag=(k,lo,hi)=>flags.some(x=>between(day(x.date),lo,hi)&&x.flags.includes(k)),done=new Set();
  for(const r of rx){const i=day(r.date);if(!eligible.has(r.group)||r.rx_setting!=='outpatient'||done.has(i)||!between(i,start,end))continue;done.add(i);const base=baseline(labs,i),age=Number(r.date.slice(0,4))-Number(p.birth_year),egfr=ckdepi2021(age,p.sex,base.value),prior=base.value?outcome(b,i-31,base.value,true,30):null,renal=b.procedures.some(x=>day(x.date)<=i&&['chronic_dialysis','kidney_transplant'].includes(x.kind))||flag('renal_exclusion',day(p.data_from),i);
   // Missing baseline is already an exclusion in deriveCohort. Keep the
   // source records, without inventing an eGFR or a verified review.
   seq++;if(age<18||age>110)qa.age_flags++;
   if(base.value===null)qa.missing_baselines++;
   else t.reviews.push({id:'RA-'+seq,patient_id:p.id,index_date:r.date,part:'A',age:String(age),egfr:egfr===null?'':String(egfr),egfr_method:'CKD-EPI 2021; '+d.derivation_ref,renal_history_clear:yn(!renal),no_prior_aki:flag('aki',i-30,i-1)||prior?.aki===true?'no':prior?.observed?'yes':'unknown',not_pregnant:yn(!flag('pregnancy',i-d.pregnancy_lookback_days,i)),verified:'unknown',reviewer:a.operator_code});
   const bg=rx.filter(x=>between(day(x.date),i-180,i)&&day(x.date)+Number(x.days||30)-1+30>=i),groups=new Set(bg.map(x=>x.group)),diur=[...new Set(bg.map(x=>x.diuretic_class).filter(x=>x&&x!=='unknown'))],ace=['ACEI','ACEI_DIURETIC'].some(x=>groups.has(x)),arb=['ARB','ARB_DIURETIC'].some(x=>groups.has(x)),pot=labs.filter(l=>l.kind==='potassium'&&l.setting==='outpatient'&&between(dOf(l.sample_time),i-365,i)).sort((a,b)=>b.sample_time.localeCompare(a.sample_time))[0],pro=labs.filter(l=>l.kind==='proteinuria'&&between(dOf(l.sample_time),i-365,i));
   const c={id:'CA-'+seq,patient_id:p.id,index_date:r.date,verified:'unknown',reviewer:a.operator_code,potassium:pot?.value||'',proteinuria:pro.some(l=>l.value==='1')?'positive':pro.length?'negative':'not_measured',ace_arb:ace&&arb?'both':ace?'ACEI':arb?'ARB':'unknown',diuretic_class:diur.length>1||diur[0]==='loop_aldosterone'?'combination':diur[0]||'unknown',prior_aki:yn(flag('aki',i-365,i-31)||base.value&&labs.some(l=>l.kind==='creatinine'&&between(dOf(l.sample_time),i-365,i-31)&&Number(l.value)>=1.5*base.value)),contrast7:yn(b.procedures.some(x=>x.kind==='contrast'&&between(day(x.date),i-7,i))),nc_care:yn(flag('nc_care',i+1,i+30)),pc_gi:yn(flag('pc_gi',i+1,i+30))};for(const k of conditions)c[k]=yn(flag(k,i-365,i));for(const [k,g] of Object.entries(meds))c[k]=yn(rx.some(x=>x.group===g&&between(day(x.date),i-90,i)));t.covariates.push(c);
  }
 }
 Object.assign(out.settings,{study_start:iso(start),study_end:iso(end),extract_through:iso(through),extract_ref:a.query_ref,extract_sha256:a.query_sha256,dictionary_ref:d.version+' | '+d.approval_ref,derivation_ref:d.derivation_ref,form_a_version:'1.0'});
 out.quality=qa;
 return {data:validateData(out,{demo}),quality:qa};
}

// Preserve the input filenames expected by both the pilot and the HIS export.
export const formFiles=()=>[ 'A0.json',...Object.keys(templates()),'A8.json' ];
export async function checkFormFiles(files,{demo=false}={}){
 const names=formFiles(), expected=new Set(names.map(n=>n.toLowerCase()));
 const selected=new Map();
 for(const f of files){
  const k=f.name.toLowerCase();
  if(!expected.has(k))throw Error('Tệp ngoài bộ mẫu A. Chỉ chọn 7 CSV, A0.json và A8.json.');
  if(selected.has(k))throw Error('Chọn trùng tệp '+k+'.');
  selected.set(k,f);
 }
 const absent=names.filter(n=>!selected.has(n.toLowerCase()));
 if(absent.length)throw Error('Còn thiếu '+absent.join(', ')+'. Giải nén và chọn cùng lúc cả 9 tệp.');
 if(files.reduce((s,f)=>s+f.size,0)>15*1024*1024)throw Error('Bộ tệp vượt 15 MB. Cần xử lý tại máy chủ cơ sở.');
 async function read(name){
  const text=(await selected.get(name.toLowerCase()).text()).replace(/^\uFEFF/,'');
  if(!name.endsWith('.json'))return text;
  try{return JSON.parse(text);}catch{throw Error(name+' sai định dạng JSON. Kiểm tra dấu phẩy và dấu ngoặc.');}
 }
 const a=await read('A0.json'),d=await read('A8.json'),texts={};
 for(const k of Object.keys(COLUMNS))texts[k]=await read(k+'.csv');
 return convertFormA(texts,a,d,{demo});
}

// The sample has one missing baseline, one repeated test and a same-day stay.
// It is deliberately unusable in institutional mode (SIM- patient codes).
export function sampleFormFiles(){
 const a={...a0Template(),query_ref:'SIM-QUERY',operator_code:'SIM-IT',
  query_sha256:'0'.repeat(64),complete_extraction_confirmed:true,
  extract_from:'2025-01-01',extract_through:'2026-11-30',extract_date:'2026-12-01',
  study_start:'2026-01-01',study_end:'2026-09-30'};
 const d={...a8Template(),version:'SIM-1',approval_ref:'SIM-DICT',derivation_ref:'SIM-DEMO',
  ckd_epi:'2021_creatinine',pregnancy_lookback_days:180,proteinuria_rule:'any_positive',
  drugs:{E:{ingredient:'enalapril',group:'ACEI'},D:{ingredient:'hydrochlorothiazide',group:'DIURETIC',diuretic_class:'thiazide'},
    N:{ingredient:'ibuprofen',group:'NSAID_SYSTEMIC'},P:{ingredient:'paracetamol',group:'PARACETAMOL'}},
  diagnoses:{I10:[],M54:['indication_back_pain']}};
 const files=templates(),add=(key,values)=>{
  if(values.length!==COLUMNS[key].split(' ').length)throw Error('Sai số cột minh họa '+key);
  files[key+'.csv']+=values.join(',')+'\r\n';
 };
 for(let n=1;n<=3;n++){
  const p='SIM-HIS-0'+n;
  add('patient',[p,1955+n,n===2?1:2,'SIM','2025-01-01','2026-07-10','']);
  for(const [j,dt] of ['2026-02-01','2026-05-12','2026-06-01'].entries()){
   const v=p+'-V'+j;
   add('encounter',[v,p,dt,1,'SIM-CL','SIM-SP','SIM-DR',120,75]);
   add('diagnosis',[v,'',j===2?'M54':'I10',1,'']);
   for(const code of j===2?[n===2?'P':'N']:['E','D'])
    add('prescription',[v+'-'+code,p,v,dt,1,code,d.drugs[code].ingredient,'','',1,'',j===2?5:30,'']);
  }
  if(n!==3)add('lab',[p+'-L1',p,'2026-05-01','08:00','creatinine',1,'mg/dL',1,'','']);
  add('lab',[p+'-L2',p,'2026-06-10','09:00','creatinine',n===1?145:90,'umol/L',1,'','']);
  if(n===2){
   add('lab',[p+'-L3',p,'2026-06-10','09:00','creatinine',90,'umol/L',1,'','']);
   add('admission',[p+'-H1',p,'2026-07-10','08:30','2026-07-10',1]);
  }
 }
 return {...files,'A0.json':JSON.stringify(a,null,2),'A8.json':JSON.stringify(d,null,2)};
}
