import {TABLES,RAW_TABLES,emptyData,validateData,day,dOf,stamp,num} from './schema.mjs';
export const ARMS=['systemic','paracetamol','topical','combined_topical_para'];
export const labels={systemic:'NSAID toàn thân',paracetamol:'Paracetamol đơn thuần',topical:'NSAID bôi đơn thuần',combined_topical_para:'Paracetamol + NSAID bôi'};
const analgesics=new Set(['NSAID_SYSTEMIC','NSAID_TOPICAL','PARACETAMOL','PARACETAMOL_OPIOID']);
const AKI=new Set(['N17.0','N17.1','N17.2','N17.8','N17.9']);
const hasCode=(x,codes)=>String(x||'').toUpperCase().split(/[;,| ]+/).some(k=>codes.has(k));
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2:null;};
const within=(v,a,b)=>v!==null&&v>=a&&v<=b;
const scr=x=>x.kind==='creatinine'?(x.unit==='mg/dL'?Number(x.value)*88.4:Number(x.value)):null;
const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
const background=g=>({ace:['ACEI','ARB','ACEI_DIURETIC','ARB_DIURETIC'].includes(g),diur:['DIURETIC','ACEI_DIURETIC','ARB_DIURETIC'].includes(g)});
const days=r=>r.days?Number(r.days):30;
export function armFor(rows){const g=new Set(rows.map(r=>r.group));if(g.has('NSAID_SYSTEMIC'))return 'systemic';if(g.has('PARACETAMOL')&&g.has('NSAID_TOPICAL'))return 'combined_topical_para';if(g.has('PARACETAMOL'))return 'paracetamol';if(g.has('NSAID_TOPICAL'))return 'topical';return null;}
export function baseline(labs,index){const daily=(lo,hi)=>{const byDay=new Map(),seen=new Set();for(const l of labs){const d=dOf(l.sample_time);if(l.kind!=='creatinine'||l.setting!=='outpatient'||!within(d,index+lo,index+hi))continue;const key=l.sample_time+'|'+scr(l);if(seen.has(key))continue;seen.add(key);if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(scr(l));}return [...byDay.values()].map(a=>a.reduce((x,y)=>x+y,0)/a.length);};const near=daily(-90,-8),far=daily(-365,-91);return {value:median(near.length?near:far),window:near.length?'−90 đến −8':far.length?'−365 đến −91':null,n:near.length||far.length};}
export function stableUse(rx,index,which){const eligible=rx.filter(r=>background(r.group)[which]&&within(day(r.date),index-180,index-1));if(new Set(eligible.map(r=>r.visit_id)).size<2)return false;const latest=Math.max(...eligible.map(r=>day(r.date)));return eligible.filter(r=>day(r.date)===latest).some(r=>day(r.date)+days(r)-1+30>=index);}
function eligibleLab(lab,admissions){
 if(['outpatient','emergency'].includes(lab.setting))return true;
 if(lab.setting!=='inpatient'||lab.sample_time.length<=10)return false;
 const a=admissions.get(lab.admission_id);if(!a||a.admit_time.length<=10)return false;
 const diff=stamp(lab.sample_time)-stamp(a.admit_time);return diff>=0&&diff<=86400000;
}
export function outcome(bundle,index,base,complete=true,horizon=30){
 if(!complete||!(base>0))return {observed:false,aki:null,tested:null,stage:null};
 const adm=new Map(bundle.admissions.map(x=>[x.id,x]));
 const all=bundle.labs.filter(x=>x.kind==='creatinine'&&eligibleLab(x,adm)).sort((a,b)=>stamp(a.sample_time)-stamp(b.sample_time));
 const follow=all.filter(x=>within(dOf(x.sample_time),index+1,index+horizon)),ratioHits=follow.filter(x=>scr(x)>=1.5*base-1e-9);
 const absoluteHits=follow.filter(x=>x.sample_time.length>10&&all.some(y=>y.id!==x.id&&y.sample_time.length>10&&stamp(y.sample_time)<stamp(x.sample_time)&&stamp(x.sample_time)-stamp(y.sample_time)<=172800000&&scr(x)-scr(y)>=26.5-1e-9));
 const hosp=bundle.admissions.filter(a=>within(dOf(a.admit_time),index+1,index+horizon)&&(hasCode(a.primary_icd,AKI)||hasCode(a.secondary_icd,AKI)));
 const acuteDialysis=bundle.procedures.some(p=>p.kind==='acute_dialysis'&&within(day(p.date),index+1,index+horizon));
 const hits=[...ratioHits,...absoluteHits],aki=hits.length>0||hosp.length>0,max=follow.length?Math.max(...follow.map(scr)):null;
 const stage=aki?(acuteDialysis||max!==null&&(max/base>=3||max>=353.6)?3:max!==null&&max/base>=2?2:hits.length?1:null):null;
 const hyper=bundle.labs.some(l=>l.kind==='potassium'&&l.unit==='mmol/L'&&Number(l.value)>=5.5&&within(dOf(l.sample_time),index+1,index+horizon))||bundle.admissions.some(a=>within(dOf(a.admit_time),index+1,index+horizon)&&[a.primary_icd,a.secondary_icd].some(x=>hasCode(x,new Set(['E87.5']))));
 const eventDays=[...hits.map(x=>dOf(x.sample_time)-index),...hosp.map(a=>dOf(a.admit_time)-index)];
 const unclear=bundle.labs.some(l=>l.kind==='creatinine'&&within(dOf(l.sample_time),index+1,index+horizon)&&(l.setting==='unknown'||l.setting==='discharge'||l.setting==='inpatient'&&(l.sample_time.length<=10||!adm.get(l.admission_id)||adm.get(l.admission_id).admit_time.length<=10)));
 if(unclear&&!aki)return {observed:false,aki:null,tested:null,stage:null,unclearMeasurement:true};
 return {observed:true,aki,testCount:follow.length,tested:follow.length>0,creatinineCriterion:hits.length>0,hospitalCriterion:hosp.length>0,primaryAdmission:hosp.some(a=>hasCode(a.primary_icd,AKI)),acuteDialysis,hyperkalemia:hyper,stage,eventDay:eventDays.length?Math.min(...eventDays):null,noRecordedTestOrHospital:!follow.length&&!hosp.length,firstTestDay:follow.length?dOf(follow[0].sample_time)-index:null};
}
function groupPeople(tables){
 const m=new Map(tables.patients.map(p=>[p.id,{patient:p,visits:[],prescriptions:[],labs:[],admissions:[],procedures:[],reviews:[]}]));
 for(const key of ['visits','prescriptions','labs','admissions','procedures','reviews'])for(const r of tables[key])m.get(r.patient_id)?.[key].push(r);
 return m;
}
function deriveCohort(data,{demo=false}={}){
 const t=data.tables,s=data.settings,from=day(s.study_start),to=day(s.study_end),through=day(s.extract_through),configured=from!==null&&to!==null&&through!==null&&to>=from;
 const people=groupPeople(t),candidates=[],selected=[],bPotential=[],exclusions={},pending={};
 const inc=(m,k)=>m[k]=(m[k]||0)+1;
 for(const [pid,b] of people){
  const p=b.patient,rx=b.prescriptions,vis=new Map(b.visits.map(v=>[v.id,v])),groups=new Map();
  for(const r of rx){const d=day(r.date);if(!groups.has(d))groups.set(d,[]);groups.get(d).push(r);}
  // Part B is source-cohort feasibility only, never an invented matched OR.
  if(configured){const possible=rx.filter(r=>(background(r.group).ace||background(r.group).diur)&&vis.get(r.visit_id)?.setting==='outpatient'&&(!r.rx_setting||r.rx_setting==='outpatient')&&within(day(r.date),from,to)&&day(p.data_from)<=day(r.date)-365&&baseline(b.labs,day(r.date)).value!==null).sort((a,c)=>day(a.date)-day(c.date));if(possible.length)bPotential.push(pid);}
  if(!configured)continue;
  let firstEligible=false,earlierPending=false;
  for(const [index,rr] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){
   if(!within(index,from,to)||!rr.some(r=>analgesics.has(r.group)))continue;
   const arm=armFor(rr),base=baseline(b.labs,index),review=b.reviews.find(r=>r.part==='A'&&day(r.index_date)===index);
   const reasons=[],wait=[];const fail=(condition,label)=>{if(condition)reasons.push(label);},need=(condition,label)=>{if(condition)wait.push(label);};
   fail(!arm,'Không thuộc nhánh chính/phụ');fail(!rr.filter(r=>analgesics.has(r.group)).every(r=>vis.get(r.visit_id)?.setting==='outpatient'&&(!r.rx_setting||r.rx_setting==='outpatient')),'Đơn không từ ngoại trú');
   fail(day(p.data_from)>index-365,'Thiếu 365 ngày dữ liệu nền');fail(!stableUse(rx,index,'ace'),'Chưa đủ đơn ACEi/ARB ổn định');fail(!stableUse(rx,index,'diur'),'Chưa đủ đơn lợi tiểu ổn định');
   fail(rx.some(r=>analgesics.has(r.group)&&within(day(r.date),index-90,index-1)),'Có thuốc nghiên cứu trong rửa trôi 90 ngày');fail(base.value===null,'Thiếu creatinine nền');
   fail(rr.some(r=>['OPIOID','PARACETAMOL_OPIOID'].includes(r.group)),'Opioid ngày chỉ số');fail(rr.some(r=>vis.get(r.visit_id)?.acute_illness==='yes'),'Bệnh cấp tính ngày chỉ số');
   need(rr.some(r=>!['yes','no'].includes(vis.get(r.visit_id)?.acute_illness)),'Chưa đối chiếu bệnh cấp tính');
   need(rx.some(r=>r.group==='UNMAPPED'&&within(day(r.date),index-180,index)),'Thuốc chưa phân nhóm');
   fail(b.admissions.some(a=>within(dOf(a.discharge_time),index-30,index-1)),'Xuất viện trong 30 ngày trước');
   fail(b.admissions.some(a=>within(dOf(a.admit_time),index-30,index-1)&&[a.primary_icd,a.secondary_icd].some(x=>hasCode(x,AKI))),'Mã AKI trong 30 ngày trước');
   fail(base.value!==null&&b.labs.some(l=>l.kind==='creatinine'&&within(dOf(l.sample_time),index-7,index)&&scr(l)>=1.5*base.value),'AKI hiện hữu −7 đến 0');
   need(!review||review.verified!=='yes'&&!(review.verified==='unknown'&&s.form_a_version==='1.0'&&review.id.startsWith('RA-')),'Thiếu phiếu rà soát A tại ngày chỉ số');
   if(review){need(num(review.age)===null,'Thiếu tuổi tại ngày chỉ số');need(num(review.egfr)===null,'Thiếu eGFR nền');fail(num(review.age)!==null&&num(review.age)<18,'Tuổi dưới 18');fail(num(review.egfr)!==null&&num(review.egfr)<15,'eGFR dưới 15');for(const [k,l] of [['renal_history_clear','Lọc máu chu kỳ / ghép thận'],['no_prior_aki','AKI 30 ngày trước'],['not_pregnant','Mang thai']]){fail(review[k]==='no',l);need(review[k]==='unknown','Chưa xác minh: '+l);}}
   const complete=configured&&through>=index+30&&day(p.data_through)>=index+30;
   let status=reasons.length?'excluded':wait.length?'pending':firstEligible?'later_episode':'eligible';
   // Earlier unresolved candidates must be resolved before later first episode is counted.
   if(status==='eligible'&&earlierPending){status='pending';wait.push('Đợt trước chưa xác định đủ tiêu chuẩn');}
   if(status==='eligible')firstEligible=true;if(status==='pending')earlierPending=true;
   const item={patient:pid,index:iso(index),arm,status,reason:reasons[0]||wait[0]||'',reasons,wait,baseline:base,complete};
   candidates.push(item);if(status==='excluded')inc(exclusions,item.reason);if(status==='pending')inc(pending,item.reason);
   if(status==='eligible')selected.push({...item,outcome:outcome(b,index,base.value,complete),age:num(review.age),egfr:num(review.egfr)});
  }
 }
 const primary=selected.filter(x=>['systemic','paracetamol'].includes(x.arm)),completed=primary.filter(x=>x.outcome.observed);
 const counts=Object.fromEntries(ARMS.map(a=>[a,selected.filter(x=>x.arm===a).length]));
 const v1=t.validation_outcome.filter(x=>x.algorithm!=='negative_without_reference'&&x.reference!=='indeterminate'),v2=t.validation_exposure.filter(x=>x.completed==='yes'&&x.consent==='yes');
 // Before registration and diagnostics, return ONLY arm sizes separately from pooled event counts. No linked patient/arm/outcome rows in UI.
 const result={configured,rows:Object.fromEntries(Object.keys(TABLES).map(k=>[k,t[k].length])),patients:people.size,candidates:candidates.length,selected:selected.length,counts,primary:primary.length,complete:completed.length,followupPending:primary.filter(x=>!x.complete).length,outcomePending:primary.filter(x=>x.complete&&!x.outcome.observed).length,events:completed.filter(x=>x.outcome.aki).length,tests:completed.filter(x=>x.outcome.tested).length,noRecorded:completed.filter(x=>x.outcome.noRecordedTestOrHospital).length,excluded:candidates.filter(x=>x.status==='excluded').length,pending:candidates.filter(x=>x.status==='pending').length,later:candidates.filter(x=>x.status==='later_episode').length,exclusions,pendingReasons:pending,bPotential:bPotential.length,validation:{v1:v1.length,v1NoReference:t.validation_outcome.filter(x=>x.algorithm==='negative_without_reference').length,v2:v2.length},assumedDays:t.prescriptions.filter(x=>!x.days).length,unknownDrugs:t.prescriptions.filter(x=>x.group==='UNMAPPED').length,inpatientTimeUnclear:countUnclearInpatient(t)};
 // Aggregate-only feasibility. Never expose selected records or outcome counts by arm.
 const covKeys=new Set(t.covariates.filter(c=>c.verified==='yes').map(c=>c.patient_id+'|'+c.index_date));
 const unreviewed=primary.filter(x=>!covKeys.has(x.patient+'|'+x.index)||!people.get(x.patient).reviews.some(r=>r.part==='A'&&r.index_date===x.index&&r.verified==='yes')).length;
 result.readiness={unreviewed,missingBaseline:candidates.filter(x=>x.reasons.includes('Thiếu creatinine nền')).length,
   noVisit:[...people.values()].filter(b=>!b.visits.length).length,noRx:[...people.values()].filter(b=>!b.prescriptions.length).length,
   peopleWithCandidate:new Set(candidates.map(x=>x.patient)).size};
 // Raw estimates only for synthetic demonstration after simulated gate; never present as adjusted SAP result.
 if(demo&&s.locked&&s.registration_ref&&s.diagnostic_ref){result.syntheticComparison=['systemic','paracetamol'].map(arm=>{const a=completed.filter(x=>x.arm===arm),events=a.filter(x=>x.outcome.aki).length;return {arm,n:a.length,events,risk:a.length?events/a.length:null};});}
 return {result,selected,people};
}
export function analyze(data,options={}){return deriveCohort(data,options).result;}
export function demoData(){
 const d=emptyData(),t=d.tables;d.settings={...d.settings,study_start:'2026-01-01',study_end:'2026-09-30',extract_through:'2026-11-30'};
 const index=day('2026-06-01'),dt=x=>iso(index+x),at=(x,h='08:00')=>dt(x)+'T'+h;
 for(let i=1;i<=12;i++){
  const p='SIM-'+String(i).padStart(3,'0'),add=(k,r)=>t[k].push({id:p+'-'+k+'-'+(t[k].length+1),patient_id:p,...r});
  t.patients.push({id:p,birth_year:'1955',sex:i%2?'male':'female',insurance:'SIM',data_from:'2025-01-01',data_through:i===12?'2026-06-10':'2026-11-30'});
  for(const j of [-120,-20]){const v=p+'-V'+j;t.visits.push({id:v,patient_id:p,date:dt(j),setting:'outpatient',acute_illness:'no'});for(const [group,ingredient] of [['ACEI','enalapril'],['DIURETIC','hydrochlorothiazide']])add('prescriptions',{date:dt(j),visit_id:v,ingredient,group,route:'oral',days:'30'});}
  const v=p+'-INDEX';t.visits.push({id:v,patient_id:p,date:dt(0),setting:'outpatient',clinic:'Giả lập',specialty:'Nội',acute_illness:i===10?'yes':'no',indication:'back_pain'});
  const group=i<=4?'NSAID_SYSTEMIC':i<=9?'PARACETAMOL':'NSAID_TOPICAL';add('prescriptions',{date:dt(0),visit_id:v,ingredient:group==='NSAID_SYSTEMIC'?'ibuprofen':group==='PARACETAMOL'?'paracetamol':'diclofenac',group,route:group==='NSAID_TOPICAL'?'topical':'oral',days:'5'});
  if(i!==11)add('labs',{sample_time:at(-45),kind:'creatinine',value:'90',unit:'umol/L',setting:'outpatient'});
  if([1,3,5,8,10].includes(i))add('labs',{sample_time:at(7),kind:'creatinine',value:i===1?'145':'92',unit:'umol/L',setting:'outpatient'});
  if(i===6)add('admissions',{admit_time:at(15),discharge_time:at(18),primary_icd:'N17.9',disposition:'discharged'});
  add('reviews',{index_date:dt(0),part:'A',age:'71',egfr:'65',egfr_method:'SIM CKD-EPI đã giả định',renal_history_clear:'yes',no_prior_aki:'yes',not_pregnant:'yes',verified:'yes',reviewer:'SIM-QA'});
 }
 return validateData(d,{demo:true});
}

function countUnclearInpatient(t){const a=new Map(t.admissions.map(x=>[x.id,x]));return t.labs.filter(x=>x.setting==='inpatient'&&(x.sample_time.length<=10||!(a.get(x.admission_id)?.admit_time?.length>10))).length;}


export const COVARIATE_NAMES=['age','sex','insurance','clinic','specialty','year','egfr','potassium','proteinuria','prior_aki','diabetes','heart_failure','coronary','cerebrovascular','liver','copd','gout','cancer','sbp','dbp','ace_arb','diuretic_class','ace_arb_dose','diuretic_dose','sglt2','ccb','beta_blocker','metformin','aspirin_low','anticoagulant','steroid','ppi','allopurinol','nephrotoxic_abx','contrast7','indication','visits365','scr365','admissions365'];
const clean=v=>v===undefined||v===null||v===''||v==='unknown'?null:v;
const binary=v=>v==='yes'?1:v==='no'?0:null;
export function prepareAnalysis(data,{stage='diagnostics',demo=false}={}){
 const s=data.settings;
 if(!demo&&(!s.ethics_ref||!s.dictionary_ref||!s.registration_ref||!s.sap_ref||!s.independent_check_ref))throw Error('Cần phê duyệt, đăng ký/SAP, danh mục và đối chiếu độc lập.');
 if(stage==='final'&&!demo&&(!s.locked||!s.diagnostic_ref))throw Error('Chưa khóa dữ liệu và xác nhận chẩn đoán sai lệch.');
 const {result,selected,people}=deriveCohort(data,{demo}),cov=new Map((data.tables.covariates||[]).map(x=>[x.patient_id+'|'+x.index_date,x]));
 if(!result.configured)throw Error('Chưa cấu hình thời gian nghiên cứu.');
 const rows=[],blocked={incomplete:0,unreviewedCovariates:0,ambiguousVisit:0};
 for(const item of selected.filter(x=>['systemic','paracetamol','topical'].includes(x.arm))){
  if(!item.outcome.observed){blocked.incomplete++;continue;}
  const b=people.get(item.patient),i=day(item.index),c=cov.get(item.patient+'|'+item.index),indexVisit=b.visits.filter(v=>day(v.date)===i&&b.prescriptions.some(r=>r.visit_id===v.id&&analgesics.has(r.group)));
  if(indexVisit.length!==1){blocked.ambiguousVisit++;continue;}
  if(!c||c.verified!=='yes'||!b.reviews.some(r=>r.part==='A'&&r.index_date===item.index&&r.verified==='yes')){blocked.unreviewedCovariates++;continue;}
  const v=indexVisit[0],o=item.outcome,priorLabs=b.labs.filter(l=>l.kind==='creatinine'&&within(dOf(l.sample_time),i-365,i-1));
  const row={patient_id:item.patient,arm:item.arm,index_date:item.index,age:item.age,sex:clean(b.patient.sex),insurance:clean(b.patient.insurance),clinic:clean(v.clinic),specialty:clean(v.specialty),year:Number(item.index.slice(0,4)),egfr:item.egfr,potassium:num(c.potassium),proteinuria:clean(c.proteinuria),sbp:num(v.sbp),dbp:num(v.dbp),ace_arb:clean(c.ace_arb),diuretic_class:clean(c.diuretic_class),ace_arb_dose:num(c.ace_arb_dose),diuretic_dose:num(c.diuretic_dose),indication:clean(v.indication),visits365:b.visits.filter(v=>v.setting==='outpatient'&&within(day(v.date),i-365,i-1)).length,scr365:new Set(priorLabs.map(l=>dOf(l.sample_time))).size,admissions365:b.admissions.filter(a=>within(dOf(a.admit_time),i-365,i-1)).length};
  for(const k of ['prior_aki','diabetes','heart_failure','coronary','cerebrovascular','liver','copd','gout','cancer','sglt2','ccb','beta_blocker','metformin','aspirin_low','anticoagulant','steroid','ppi','allopurinol','nephrotoxic_abx','contrast7'])row[k]=binary(c[k]);
  const o14=outcome(b,i,item.baseline.value,true,14);
  const earlyOnly=o.aki&&o.eventDay<=2;
  const o90=outcome(b,i,item.baseline.value,day(s.extract_through)>=i+90&&day(b.patient.data_through)>=i+90,90);
  const target=b.prescriptions.filter(r=>r.group==='NSAID_SYSTEMIC'&&day(r.date)===i);
  const starts=b.prescriptions.filter(r=>r.group==='NSAID_SYSTEMIC'&&within(day(r.date),i+1,i+30)).map(r=>day(r.date)-i);
  const history=b.visits.filter(v=>within(day(v.date),i+1,i+30));
  const daysOf=vis=>[...new Set(vis.map(v=>day(v.date)-i))].sort((x,y)=>x-y).join(',');
  Object.assign(row,{aki90:o90.observed?+o90.aki:null,n_creat_fu:o.testCount,aki_stage:o.stage,
    death_inhosp30:+(within(day(b.patient.death_date),i+1,i+30)||b.admissions.some(h=>h.disposition==='death'&&within(dOf(h.discharge_time),i+1,i+30))),
    cens_day:item.arm!=='systemic'&&starts.length?Math.min(...starts):null,
    visit_days:daysOf(history.filter(v=>v.setting==='outpatient')),
    pain_days:daysOf(history.filter(v=>v.indication&&!['other','unknown'].includes(v.indication))),
    nsaid_ingredient:target.map(r=>r.ingredient).join('|'),cox2:target.map(r=>r.cox2).join('|'),
    nsaid_route:target.map(r=>r.route).join('|'),nsaid_days:target.map(r=>r.days).join('|')});

  Object.assign(row,{aki:+o.aki,aki_creat:+o.creatinineCriterion,scr_base:item.baseline.value,scr_base_win:item.baseline.window,scr_base_n:item.baseline.n,tested:+o.tested,tested14:o14.tested===null?null:+o14.tested,first_test_day:o.firstTestDay,event_day:o.eventDay,aki_stage2:o.aki?(o.stage===null?null:+(o.stage>=2)):0,hospital_aki:+o.hospitalCriterion,primary_admission:+o.primaryAdmission,acute_dialysis:+o.acuteDialysis,hyperkalemia:+o.hyperkalemia,aki14:o14.aki===null?null:+o14.aki,aki_after_day2:earlyOnly?null:+o.aki,nc_lab:+b.labs.some(l=>['hba1c','lipid','tsh'].includes(l.kind)&&within(dOf(l.sample_time),i+1,i+30)),nc_prior:+b.labs.some(l=>l.kind==='creatinine'&&within(dOf(l.sample_time),i-365,i-31)&&scr(l)>=1.5*item.baseline.value),nc_care:binary(c.nc_care),pc_gi:binary(c.pc_gi),any_info:+(o.tested||b.admissions.some(a=>within(dOf(a.admit_time),i+1,i+30))||b.visits.some(v=>v.setting==='emergency'&&within(day(v.date),i+1,i+30)))});
  rows.push(row);
 }
 return {stage,rows,blocked,validation:stage==='final'?validationSummary(data):null,sourceCounts:{selected:result.selected,primary:result.primary,completed:result.complete,events:result.events},covariates:COVARIATE_NAMES,source:'protocol_1.4_prepared_cohort',settings:{sap_ref:s.sap_ref,registration_ref:s.registration_ref,diagnostic_ref:s.diagnostic_ref,locked:s.locked}};
}


export function validationSummary(data){
 const rx=new Map();for(const r of data.tables.prescriptions){const key=r.patient_id+'|'+r.date;if(!rx.has(key))rx.set(key,[]);rx.get(key).push(r);}
 const armOf=r=>armFor(rx.get(r.patient_id+'|'+r.index_date)||[]),wilson=(k,n)=>{if(!n)return null;const z=1.959963984540054,p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;return {n,k,estimate:p,lower:Math.max(0,c-h),upper:Math.min(1,c+h)};};
 const a=[],issues=[];const unique=(rows,label)=>{const m=new Map();for(const r of rows){const key=r.patient_id+'|'+r.index_date;if(m.has(key)){issues.push(label+': duplicate review/interview');m.set(key,null);}else m.set(key,r);}return [...m.values()].filter(Boolean);};
 const v1=unique(data.tables.validation_outcome,'V1'),v2=unique(data.tables.validation_exposure,'V2');
 for(const arm of ['systemic','paracetamol','topical']){
  const p=v1.filter(r=>armOf(r)===arm),pos=p.filter(r=>r.algorithm==='positive'&&r.reference!=='indeterminate'),neg=p.filter(r=>r.algorithm==='negative_with_information'&&r.reference!=='indeterminate'),v=v2.filter(r=>armOf(r)===arm&&r.completed==='yes'&&r.consent==='yes'),known=v.filter(r=>['yes','no'].includes(r.outside_nsaid));
  a.push({arm,positiveReviewed:pos.length,ppv:wilson(pos.filter(r=>r.reference==='aki').length,pos.length),negativeReviewed:neg.length,reviewedNegativeAkiFraction:wilson(neg.filter(r=>r.reference==='aki').length,neg.length),noReference:p.filter(r=>r.algorithm==='negative_without_reference').length,indeterminate:p.filter(r=>r.reference==='indeterminate').length,interviews:v.length,outsideNsaid:wilson(known.filter(r=>r.outside_nsaid==='yes').length,known.length),outsideNsaidUnknown:v.length-known.length});
 }
 return {arms:a,issues,unlinkedV1:v1.filter(r=>!armOf(r)).length,unlinkedV2:v2.filter(r=>!armOf(r)).length,note:'PPV and proportion among reviewed informative negatives only; not population sensitivity. V2 descriptive; prospective eligibility and sampling must be audited.'};
}

// Only the coordinator's source service may use this function. Never return the
// linkage keys, arm, stratum or algorithm to a reviewer.
export function classifyV1(b,index,base,observationDays){
 const o=outcome(b,index,base,observationDays>=30);
 if(!o.observed)return {stratum:null,late:null};
 if(o.aki)return {stratum:'S1',component:o.creatinineCriterion?(o.hospitalCriterion?'both':'creatinine'):'admission',late:null};
 const adm=new Map(b.admissions.map(a=>[a.id,a]));
 const labs=b.labs.filter(x=>x.kind==='creatinine'&&eligibleLab(x,adm));
 const fu=labs.filter(l=>within(dOf(l.sample_time),index+1,index+30));
 const near=fu.some(l=>scr(l)>=1.2*base-1e-9||scr(l)-base>=26.5-1e-9||
  fu.some(y=>dOf(y.sample_time)<dOf(l.sample_time)&&scr(l)-scr(y)>=26.5-1e-9));
 const visit=b.admissions.some(a=>within(dOf(a.admit_time),index+1,index+30))||
   (b.visits||[]).some(v=>v.setting==='emergency'&&within(day(v.date),index+1,index+30));
 const stratum=near?'S2a':visit?'S2b':fu.length?'S2c':'S3';
 const late=stratum!=='S3'||observationDays<60?null:labs.some(l=>within(dOf(l.sample_time),index+31,index+60)&&scr(l)>=1.5*base-1e-9);
 return {stratum,late,overlap:near&&visit};
}
export function validationFrame(data){
 const {selected,people}=deriveCohort(data);
 return selected.filter(i=>['systemic','paracetamol'].includes(i.arm)&&i.outcome.observed).map(i=>{
  const b=people.get(i.patient),j=day(i.index);
  return {study_id:i.patient,index_date:i.index,scr_base:i.baseline.value,arm:i.arm,
   ...classifyV1(b,j,i.baseline.value,Math.min(day(data.settings.extract_through),day(b.patient.data_through))-j)};
 });
}
export function sourceCheck(t){
 const n=t.reviews.filter(r=>r.part==='A'&&r.verified!=='yes').length;
 const c=t.covariates.filter(r=>r.verified!=='yes').length;
 return {reviews:n,covariates:c};
}
