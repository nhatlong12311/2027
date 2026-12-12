
import {sampleRows,cohortPlan} from './bayesian-validation.js';
import {createEmptyRecord,parseTime} from './engine.js';

export const TEMPLATE_COLUMNS=Object.freeze({"Dot_dieu_tri":["patient_id","episode_id","age_years","sex_recorded","initial_ward","indication","therapy_start_local","timezone","prior_vanco_history","rrt_at_start","ecmo_at_start","history_start_local","history_complete","source_record","notes"],"Truyen_thuoc":["segment_id","episode_id","dose_event_id","event_status","actual_amount_mg","actual_start_local","actual_end_local","scheduled_start_local","timing_quality","source_record","notes"],"Nong_do":["sample_id","episode_id","sample_time_local","result_available_local","concentration_value","quantifier","concentration_unit","sampling_label","dose_event_id","timing_quality","assay_method","lloq","source_record","notes","sample_draw_site","rrt_phase","support_session_id","sample_context_notes"],"Theo_doi":["observation_id","episode_id","observation_time_local","available_time_local","variable","numeric_value","text_value","unit","timing_quality","source_record","notes","window_start_local","window_end_local"],"RRT_sessions":["rrt_segment_id","episode_id","support_session_id","modality","actual_start_local","actual_end_local","timing_quality","prescribed_start_local","prescribed_end_local","settings_basis","blood_flow_mL_min","dialysate_mL_h","replacement_pre_mL_h","replacement_post_mL_h","net_UF_mL_h","total_effluent_mL_h","effluent_basis","effluent_definition","delivered_effluent_mL","filter_device","filter_surface_m2","filter_change_at_start","filter_change_time_local","downtime_before_min","source_record","notes"],"ECMO_runs":["ecmo_segment_id","episode_id","ecmo_run_id","mode","actual_start_local","actual_end_local","timing_quality","blood_flow_L_min","flow_basis","circuit_type","oxygenator_type","circuit_change_at_start","circuit_change_time_local","oxygenator_change_at_start","oxygenator_change_time_local","source_record","notes"],"Study_inventory":["stratum","definition","unique_patients","unique_episodes","analysis_intervals","vanco_samples","peak_trough_pairs","period_start","period_end","notes"]});
export const EXT_COLUMNS=Object.freeze({"Dot_dieu_tri":["shared_record_id","source_episode_id","history_complete_through_local","episode_start_reviewed","shifted_dates","rrt_during_episode","ecmo_during_episode","auc_scope","bayesian_use","collection_mode","prospective_at"],"Nong_do":["result_status","uloq","first_tdm_role"],"RRT_sessions":["ongoing","replacement_total_mL_h"],"ECMO_runs":["ongoing"]});
const SIX=['Dot_dieu_tri','Truyen_thuoc','Nong_do','Theo_doi','RRT_sessions','ECMO_runs'];
const has=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
const numeric=v=>has(v)&&typeof v!=='boolean'&&Number.isFinite(Number(v))?Number(v):null;
const flag=v=>['yes','no','unknown'].includes(v)?v:'';
const local=v=>{const t=typeof v==='number'?v:parseTime(v);return t===null||!Number.isFinite(t)?'':new Date(t+7*3600000).toISOString().slice(0,19);};
const val=(x,k)=>x?.[k]??'';
const sourceId=r=>r.sharedResearch?.sourceEpisodeId||r.id;
const patientId=r=>String(r.sharedResearch?.patientCode||'').trim();
const defaultQuality=v=>['actual','estimated','unknown'].includes(v)?v:'unknown';
const isDemo=r=>r?.isDemo===true||/^AUC-DEMO(?:-|$)/i.test(r?.id||'');
function append(out,key,row){out[key].push(Object.fromEntries([...TEMPLATE_COLUMNS[key],...(EXT_COLUMNS[key]||[])].map(k=>[k,row[k]??''])));}
function toSampleLabel(v){return v==='peak'?'postinfusion':v==='trough'?'trough':v==='random'||v==='steady'?'random':'unknown';}
function sourceFromSample(s){return {sample_id:s.id,sample_time_local:local(s.time),result_available_local:local(s.available),concentration_value:s.value,quantifier:s.quantifier==='unknown'?'':s.quantifier,concentration_unit:'mg/L',sampling_label:toSampleLabel(s.type),dose_event_id:s.doseEventId,timing_quality:s.timingQuality,assay_method:s.assay,lloq:s.lloq,source_record:s.source,notes:s.notes,sample_draw_site:s.drawSite,rrt_phase:s.rrtPhase,support_session_id:s.supportSessionId,sample_context_notes:s.notes,result_status:s.resultStatus,uloq:s.uloq,first_tdm_role:s.firstPair?s.type:''};}
export function buildTemplateTables(records,{includeDemo=false}={}){
 const all=(Array.isArray(records)?records:[]).filter(r=>r&&r.status!=='archived'&&(includeDemo?isDemo(r):!isDemo(r)));
 const chosen=all.filter(r=>r.sharedResearch?.bayesianUse==='yes');
 const out=Object.fromEntries(Object.keys(TEMPLATE_COLUMNS).map(k=>[k,[]]));
 const usedEpisodes=new Set(),warnings=[];
 for(const r of chosen){
  const s=r.sharedResearch||{},p=r.patient||{},reg=r.regimen||{},id=sourceId(r),pid=patientId(r),rv=s.baeReview||{};
  if(usedEpisodes.has(id))throw Error('Trùng mã đợt nguồn '+id+'; cần đối chiếu trước khi xuất.');
  usedEpisodes.add(id);
  if(!pid)warnings.push('Đợt '+r.id+' chưa có mã người bệnh dùng chung.');
  const actualStarts=(r.doses||[]).filter(x=>x.timeSource==='actual'&&numeric(x.amountMg)>0).map(x=>parseTime(x.start)).filter(x=>x!==null);
  const start=actualStarts.length?Math.min(...actualStarts):null;
  append(out,'Dot_dieu_tri',{patient_id:pid,episode_id:id,age_years:numeric(p.age),sex_recorded:p.sex||s.sexRecorded||'',initial_ward:s.initialWard,indication:p.infection,therapy_start_local:s.episodeStartReviewed==='yes'?local(start):local(s.sourceTherapyStart),timezone:'+07:00',prior_vanco_history:s.priorHistoryKnown,rrt_at_start:s.rrtAtStart,ecmo_at_start:s.ecmoAtStart,history_start_local:local(s.historyStart),history_complete:reg.historyComplete,source_record:s.sourceRecord,notes:s.sourceNotes,shared_record_id:r.id,source_episode_id:s.sourceEpisodeId,history_complete_through_local:local(reg.historyCompleteThrough),episode_start_reviewed:s.episodeStartReviewed,shifted_dates:s.shiftedDates,rrt_during_episode:s.rrtDuringEpisode,ecmo_during_episode:s.ecmoDuringEpisode,auc_scope:s.aucScope,bayesian_use:s.bayesianUse,collection_mode:s.collectionMode,prospective_at:s.prospectiveAt});
  for(const [i,d] of (r.doses||[]).entries())append(out,'Truyen_thuoc',{segment_id:d.segmentId||id+'-seg-'+(i+1),episode_id:id,dose_event_id:d.doseEventId||id+'-dose-'+(d.sequence??i+1),event_status:'administered',actual_amount_mg:numeric(d.amountMg),actual_start_local:local(d.start),actual_end_local:local(d.end),scheduled_start_local:local(d.scheduledTime),timing_quality:defaultQuality(d.timeSource),source_record:d.sourceRecord,notes:d.note});
  for(const [i,d] of (s.omittedDoses||[]).entries())append(out,'Truyen_thuoc',{segment_id:d.segmentId||id+'-omit-'+(i+1),episode_id:id,dose_event_id:d.doseEventId,event_status:'omitted',actual_amount_mg:0,scheduled_start_local:local(d.scheduledTime),timing_quality:defaultQuality(d.timingQuality),source_record:d.sourceRecord,notes:d.reason});
  for(const [i,d] of (s.unknownDoseEvents||[]).entries())append(out,'Truyen_thuoc',{segment_id:d.segmentId||id+'-unk-'+(i+1),episode_id:id,dose_event_id:d.doseEventId,event_status:'unknown',actual_amount_mg:numeric(d.amountMg),actual_start_local:local(d.start),actual_end_local:local(d.end),scheduled_start_local:local(d.scheduledTime),timing_quality:defaultQuality(d.timingQuality),source_record:d.sourceRecord,notes:d.notes});
  for(const x of sampleRows(r)){if(x.duplicate)warnings.push('Mẫu lặp tại '+r.id+': '+x.id+'; giữ để đối chiếu, không tính kiểm định.');append(out,'Nong_do',{episode_id:id,...sourceFromSample(x)});}
  const seenObservations=new Set();
  function obs(oid,variable,value,text,unit,tm,av,qual,source,notes,ws,we){
   if(!has(value)&&!has(text)&&!has(tm))return;
   const obsId=oid||id+'-obs-'+(out.Theo_doi.length+1);
   if(seenObservations.has(obsId)){warnings.push('Trùng mã quan sát '+obsId+'; giữ dòng để đối chiếu.');}
   seenObservations.add(obsId);
   append(out,'Theo_doi',{observation_id:obsId,episode_id:id,observation_time_local:local(tm),available_time_local:local(av),variable,numeric_value:numeric(value),text_value:text,unit,timing_quality:defaultQuality(qual),source_record:source,notes,window_start_local:local(ws),window_end_local:local(we)});
  }
  for(const [i,x] of (r.creatinines||[]).entries())obs(x.observationId||id+'-scr-'+(i+1),'SCr',x.value,'',x.unit,x.time,x.availableTime,x.timingQuality,x.sourceRecord,x.notes);
  const cov=s.covariates||[];
  if(has(p.weightKg)&&!cov.some(x=>x.variable==='weight'||has(x.weightKg)))obs(id+'-baseline-weight','weight',p.weightKg,'','kg',rv.weightTime,rv.baselineAvailableTime,rv.weightTime?'actual':'unknown','',p.weightSource||'');
  if(has(p.heightCm)&&!cov.some(x=>x.variable==='height'||has(x.heightCm)))obs(id+'-baseline-height','height',p.heightCm,'','cm','','','unknown','','Chiều cao nền; chưa có giờ đo riêng');
  for(const [i,x] of cov.entries()){
   const defs=[['weight','weightKg','kg'],['height','heightCm','cm'],['albumin','albuminGL','g/L'],['urine_output','urineMl24h','mL'],['fluid_balance','fluidBalanceMl24h','mL']];
   if(x.variable&&has(x.rawUnit)){obs(x.observationId,x.variable,x.rawValue,x.rawText,x.rawUnit,x.time,x.availableTime,x.timingQuality,x.sourceRecord,x.notes,x.windowStart,x.windowEnd);continue;}
   for(const [v,k,u] of defs)if(has(x[k]))obs(x.observationId?x.observationId+'-'+v:id+'-cov-'+(i+1)+'-'+v,v,x[k],'',u,x.time,x.availableTime,x.timingQuality,x.sourceRecord,x.notes,x.windowStart,x.windowEnd);
  }
  for(const [i,x] of (s.wardEvents||[]).entries())obs(x.observationId||id+'-ward-'+(i+1),'ward','',x.ward,'not_applicable',x.time,x.availableTime,x.timingQuality,x.sourceRecord,x.notes);
  for(const x of s.otherObservations||[])obs(x.observationId,x.variable,x.rawValue,x.rawText,x.rawUnit,x.time,x.availableTime,x.timingQuality,x.sourceRecord,x.notes,x.windowStart,x.windowEnd);
  for(const [i,x] of (s.rrtEvents||[]).entries())append(out,'RRT_sessions',{rrt_segment_id:x.segmentId||id+'-rrt-'+(i+1),episode_id:id,support_session_id:x.supportSessionId,modality:x.modality,actual_start_local:local(x.start),actual_end_local:local(x.end),timing_quality:defaultQuality(x.timingQuality),prescribed_start_local:local(x.prescribedStart),prescribed_end_local:local(x.prescribedEnd),settings_basis:x.settingsBasis,blood_flow_mL_min:numeric(x.bloodFlowMlMin),dialysate_mL_h:numeric(x.dialysateMlH),replacement_pre_mL_h:numeric(x.replacementPreMlH),replacement_post_mL_h:numeric(x.replacementPostMlH),net_UF_mL_h:numeric(x.netUltrafiltrationMlH),total_effluent_mL_h:numeric(x.effluentMlH),effluent_basis:x.effluentBasis,effluent_definition:x.effluentDefinition,delivered_effluent_mL:numeric(x.deliveredEffluentMl),filter_device:x.filterDevice,filter_surface_m2:numeric(x.filterSurfaceM2),filter_change_at_start:x.filterChangeAtStart,filter_change_time_local:local(x.filterChangeTime),downtime_before_min:numeric(x.downtimeBeforeMin),source_record:x.sourceRecord,notes:x.notes,ongoing:x.ongoing,replacement_total_mL_h:numeric(x.replacementMlH)});
  for(const [i,x] of (s.ecmoEvents||[]).entries())append(out,'ECMO_runs',{ecmo_segment_id:x.segmentId||id+'-ecmo-'+(i+1),episode_id:id,ecmo_run_id:x.ecmoRunId,mode:x.modality,actual_start_local:local(x.start),actual_end_local:local(x.end),timing_quality:defaultQuality(x.timingQuality),blood_flow_L_min:numeric(x.flowLMin),flow_basis:x.flowBasis,circuit_type:x.circuitType,oxygenator_type:x.oxygenatorType,circuit_change_at_start:x.circuitChangeAtStart,circuit_change_time_local:local(x.circuitChangeTime),oxygenator_change_at_start:x.oxygenatorChangeAtStart,oxygenator_change_time_local:local(x.oxygenatorChangeTime),source_record:x.sourceRecord,notes:x.notes,ongoing:x.ongoing});
 }
 const plan=cohortPlan(all,{includeDemo}),eligible=plan.rows.filter(r=>['development','temporal_test','overlap_excluded','unresolved_person_history'].includes(r.status)),eligibleIds=new Set(eligible.map(x=>x.episodeId)),screened=chosen.filter(r=>eligibleIds.has(r.id));
 append(out,'Study_inventory',{stratum:'ALL_UNIQUE',definition:'Đợt đã xác minh bắt đầu trong cửa sổ, gồm người trùng giữa hai giai đoạn; không đếm cộng phân nhóm',unique_patients:new Set(screened.map(patientId).filter(Boolean)).size,unique_episodes:screened.length,vanco_samples:screened.reduce((n,r)=>n+sampleRows(r).length,0),period_start:'2024-12-01',period_end:'2026-11-30',notes:'Chỉ số sơ bộ trên hồ sơ đã lưu, không phải mẫu số HIS toàn viện; không suy cặp đủ điều kiện từ nhãn.'});
 return {schema:'vancomycin-template-v0.2-compatible-extensions-1',isDemo:includeDemo,timeZone:'+07:00',generatedAt:new Date().toISOString(),tables:out,warnings};
}
export function parseCsv(text){
 let s=String(text||'').replace(/^\uFEFF/,''),rows=[],row=[],cell='',quoted=false,afterQuote=false;
 for(let i=0;i<s.length;i++){const ch=s[i];if(quoted){if(ch==='"'){if(s[i+1]==='"'){cell+='"';i++;}else{quoted=false;afterQuote=true;}}else cell+=ch;continue;}
  if(ch==='"'){if(cell!==''||afterQuote)throw Error('Dấu nháy CSV không hợp lệ.');quoted=true;continue;}
  if(ch===','){row.push(cell);cell='';afterQuote=false;continue;}
  if(ch==='\r'||ch==='\n'){if(ch==='\r'&&s[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';afterQuote=false;continue;}
  if(afterQuote)throw Error('Ký tự sau dấu nháy CSV không hợp lệ.');
  cell+=ch;
 }
 if(quoted)throw Error('CSV chưa đóng dấu nháy.');
 if(cell||row.length){row.push(cell);rows.push(row);}
 rows=rows.filter(r=>r.some(has));if(!rows.length)throw Error('CSV thiếu tiêu đề.');
 const head=rows.shift().map(x=>x.trim());if(new Set(head).size!==head.length||head.some(x=>!x||['__proto__','constructor','prototype'].includes(x)))throw Error('Tên cột CSV không hợp lệ/trùng.');
 return {headers:head,rows:rows.map((r,i)=>{if(r.length!==head.length)throw Error('Dòng '+(i+2)+' khác số cột tiêu đề.');return Object.fromEntries(head.map((k,j)=>[k,r[j]]));})};
}
function safeCode(s){return /^[A-Za-z0-9][A-Za-z0-9-]{0,47}$/.test(s);}
function hashedEpisode(s){let h=2166136261;for(const c of s){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;}return 'AUC-B-'+h.toString(16).padStart(8,'0');}
function convertTime(v,field){if(!has(v))return '';const t=parseTime(v);if(t===null)throw Error('Sai định dạng thời gian '+field+': '+v);return local(t);}
function convertNumber(v,field,{signed=false}={}){if(!has(v))return '';const n=numeric(v);if(n===null||(!signed&&n<0))throw Error('Số không hợp lệ tại '+field+': '+v);return n;}
export function importTemplateTables(tables,existing=[]){
 const errors=[],warnings=[],records=[],sourceMap=new Map(),seen=new Set();
 for(const table of SIX){if(!Array.isArray(tables[table]))errors.push('Thiếu bảng '+table+'.csv (bảng trống vẫn cần tiêu đề).');}
 if(errors.length)return {records,errors,warnings};
 try{
  const existingSources=new Map(existing.map(r=>[sourceId(r),r.id]));
  for(const row of tables.Dot_dieu_tri){
   const pid=String(row.patient_id||'').trim(),episode=String(row.episode_id||'').trim();
   if(!safeCode(pid)||!safeCode(episode))throw Error('Mã người bệnh/đợt phải giả danh, chỉ chữ/số/gạch ngang, tối đa 48 ký tự.');
   if(/DEMO|SYNTHETIC/i.test(pid+' '+episode))throw Error('Không nhập bộ minh họa vào nghiên cứu thật.');
   if(seen.has(episode))throw Error('Trùng episode_id '+episode);seen.add(episode);
   if(row.timezone!=='+07:00'&&row.timezone!=='Asia/Ho_Chi_Minh')throw Error('Cần xác nhận múi giờ +07:00 của '+episode);
   const id=existingSources.get(episode)||(/^AUC-[A-Za-z0-9-]{1,32}$/.test(episode)?episode:hashedEpisode(episode));
   if(existing.some(r=>r.id===id&&sourceId(r)!==episode)||records.some(r=>r.id===id))throw Error('Va chạm mã đợt '+episode+'; cần xử lý trước khi nhập.');
   const r=createEmptyRecord(id);r.patient.age=convertNumber(row.age_years,'age_years');r.patient.sex=['male','female'].includes(row.sex_recorded)?row.sex_recorded:'';r.patient.infection=row.indication||'';
   r.regimen.historyComplete=flag(row.history_complete);r.regimen.historyCompleteThrough=convertTime(row.history_complete_through_local,'history_complete_through_local');
   r.sharedResearch={patientCode:pid,collectionMode:row.collection_mode||'',prospectiveAt:row.prospective_at||'',sourceEpisodeId:episode,sourceRecord:row.source_record||'',sourceNotes:row.notes||'',sexRecorded:row.sex_recorded||'',initialWard:row.initial_ward||'',sourceTherapyStart:convertTime(row.therapy_start_local,'therapy_start_local'),historyStart:convertTime(row.history_start_local,'history_start_local'),priorHistoryKnown:['known','unknown'].includes(row.prior_vanco_history)?row.prior_vanco_history:'',rrtAtStart:flag(row.rrt_at_start),ecmoAtStart:flag(row.ecmo_at_start),rrtDuringEpisode:flag(row.rrt_during_episode),ecmoDuringEpisode:flag(row.ecmo_during_episode),aucScope:'pending',bayesianUse:'yes',episodeStartReviewed:'',shiftedDates:flag(row.shifted_dates),concentrations:[],rrtEvents:[],ecmoEvents:[],covariates:[],wardEvents:[],omittedDoses:[],unknownDoseEvents:[],otherObservations:[]};
   sourceMap.set(episode,r);records.push(r);
  }
  const keys={Truyen_thuoc:'segment_id',Nong_do:'sample_id',Theo_doi:'observation_id',RRT_sessions:'rrt_segment_id',ECMO_runs:'ecmo_segment_id'};
  for(const table of SIX.slice(1)){
   const ids=new Set();
   for(const row of tables[table]){
    const r=sourceMap.get(String(row.episode_id||'').trim());if(!r)throw Error('Dòng '+table+' không nối được episode_id '+row.episode_id);
    const unique=String(row[keys[table]]||'').trim();if(!unique||ids.has(unique))throw Error('Thiếu/trùng '+keys[table]+': '+unique);ids.add(unique);
    const s=r.sharedResearch,t=(k)=>convertTime(row[k],table+'.'+k),n=(k,o)=>convertNumber(row[k],table+'.'+k,o),q=defaultQuality(row.timing_quality);
    if(table==='Truyen_thuoc'){
     const d={segmentId:unique,doseEventId:row.dose_event_id||'',scheduledTime:t('scheduled_start_local'),start:t('actual_start_local'),end:t('actual_end_local'),amountMg:n('actual_amount_mg'),sourceRecord:row.source_record||'',timeSource:q,note:row.notes||''};
     if(row.event_status==='administered')r.doses.push(d);
     else if(row.event_status==='omitted'){if(d.amountMg!==0||d.start||d.end)throw Error('Liều bỏ phải có lượng 0 và không có giờ truyền thực.');s.omittedDoses.push({segmentId:d.segmentId,doseEventId:d.doseEventId,scheduledTime:d.scheduledTime,timingQuality:q,sourceRecord:d.sourceRecord,reason:d.note});}
     else if(row.event_status==='unknown')s.unknownDoseEvents.push({...d,timingQuality:q,notes:d.note});
     else throw Error('event_status không hợp lệ.');
    }else if(table==='Nong_do'){
     if(!['mg/L','ug/mL'].includes(row.concentration_unit)&&has(row.concentration_value))throw Error('Đơn vị nồng độ không được hỗ trợ: '+row.concentration_unit);
     const qualifier={equal:'quantified',less_than:'below_lloq',greater_than:'above_uloq'}[row.quantifier]||'unknown';
     s.concentrations.push({sampleId:unique,time:t('sample_time_local'),availableTime:t('result_available_local'),valueMgL:n('concentration_value'),qualifier,type:row.sampling_label==='postinfusion'?'peak':row.sampling_label==='trough'?'trough':row.sampling_label==='random'?'random':'unknown',timingQuality:q,resultStatus:['final','corrected','cancelled','unknown'].includes(row.result_status)?row.result_status:'',drawSite:row.sample_draw_site||'',doseEventId:row.dose_event_id||'',rrtPhase:row.rrt_phase||'',supportSessionId:row.support_session_id||'',assay:row.assay_method||'',lloq:n('lloq'),uloq:n('uloq'),sourceRecord:row.source_record||'',notes:[row.notes,row.sample_context_notes].filter(Boolean).join(' | ')});
    }else if(table==='Theo_doi'){
     const x={observationId:unique,time:t('observation_time_local'),availableTime:t('available_time_local'),timingQuality:q,sourceRecord:row.source_record||'',notes:row.notes||'',windowStart:t('window_start_local'),windowEnd:t('window_end_local'),variable:row.variable||'',rawValue:n('numeric_value',{signed:row.variable==='fluid_balance'}),rawText:row.text_value||'',rawUnit:row.unit||''};
     if(row.variable==='SCr'&&['mg/dL','umol/L'].includes(row.unit))r.creatinines.push({...x,value:x.rawValue,unit:row.unit});
     else if(row.variable==='ward')s.wardEvents.push({...x,ward:row.text_value||''});
     else if(['weight','height','albumin','urine_output','fluid_balance'].includes(row.variable))s.covariates.push(x);
     else s.otherObservations.push(x);
    }else if(table==='RRT_sessions'){
     s.rrtEvents.push({segmentId:unique,supportSessionId:row.support_session_id||'',modality:row.modality||'',start:t('actual_start_local'),end:t('actual_end_local'),timingQuality:q,prescribedStart:t('prescribed_start_local'),prescribedEnd:t('prescribed_end_local'),settingsBasis:row.settings_basis||'',bloodFlowMlMin:n('blood_flow_mL_min'),dialysateMlH:n('dialysate_mL_h'),replacementPreMlH:n('replacement_pre_mL_h'),replacementPostMlH:n('replacement_post_mL_h'),replacementMlH:n('replacement_total_mL_h'),netUltrafiltrationMlH:n('net_UF_mL_h'),effluentMlH:n('total_effluent_mL_h'),effluentBasis:row.effluent_basis||'',effluentDefinition:row.effluent_definition||'',deliveredEffluentMl:n('delivered_effluent_mL'),filterDevice:row.filter_device||'',filterSurfaceM2:n('filter_surface_m2'),filterChangeAtStart:flag(row.filter_change_at_start),filterChangeTime:t('filter_change_time_local'),downtimeBeforeMin:n('downtime_before_min'),sourceRecord:row.source_record||'',notes:row.notes||'',ongoing:flag(row.ongoing)});
    }else if(table==='ECMO_runs'){
     s.ecmoEvents.push({segmentId:unique,ecmoRunId:row.ecmo_run_id||'',modality:row.mode||'',start:t('actual_start_local'),end:t('actual_end_local'),timingQuality:q,flowLMin:n('blood_flow_L_min'),flowBasis:row.flow_basis||'',circuitType:row.circuit_type||'',oxygenatorType:row.oxygenator_type||'',circuitChangeAtStart:flag(row.circuit_change_at_start),circuitChangeTime:t('circuit_change_time_local'),oxygenatorChangeAtStart:flag(row.oxygenator_change_at_start),oxygenatorChangeTime:t('oxygenator_change_time_local'),sourceRecord:row.source_record||'',notes:row.notes||'',ongoing:flag(row.ongoing)});
    }
   }
  }
  for(const r of records){
   const s=r.sharedResearch;r.doses.sort((a,b)=>(parseTime(a.start)??Infinity)-(parseTime(b.start)??Infinity));r.doses.forEach((d,i)=>d.sequence=i+1);
   if(s.unknownDoseEvents.length){r.regimen.historyComplete='unknown';warnings.push(r.id+': có sự kiện chưa xác nhận thực truyền.');}
   // AUC does not treat interrupted segments as separate complete doses.
   const doseIds=r.doses.map(d=>d.doseEventId).filter(Boolean);
   if(new Set(doseIds).size!==doseIds.length){r.eligibility.missedOrDelayed='yes';warnings.push(r.id+': có liều nhiều đoạn; cần rà soát điều kiện AUC.');}
   const t0=parseTime(s.sourceTherapyStart);
   for(const [variable,unit,k] of [['weight','kg','weightKg'],['height','cm','heightCm']]){
    const a=s.covariates.filter(x=>x.variable===variable&&x.rawUnit===unit&&numeric(x.rawValue)>0&&parseTime(x.time)!==null&&t0!==null&&parseTime(x.time)<=t0).sort((a,b)=>parseTime(b.time)-parseTime(a.time));
    if(a.length)r.patient[k]=a[0].rawValue;
   }
   // Do not infer missing negative flags or AUC eligibility. Keep all samples for manual promotion.
   r.status='draft';r.reviewedBy='';r.reviewedAt='';
   for(const key of ['doses','creatinines'])if(r[key].length>500)throw Error(r.id+' vượt 500 dòng '+key);
   for(const key of ['concentrations','rrtEvents','ecmoEvents','covariates','wardEvents','omittedDoses','unknownDoseEvents','otherObservations'])if(s[key].length>500)throw Error(r.id+' vượt 500 dòng '+key);
  }
  warnings.unshift('Hồ sơ nhập ở trạng thái nháp, chưa phân luồng AUC. Chưa chọn cặp TDM và chưa xác nhận mốc đợt, giờ có kết quả hay trạng thái drug-free. Đối chiếu trước khi phân tích; không ghi đè mã đã có.');
 }catch(e){errors.push(String(e.message||e));return {records:[],errors,warnings};}
 return {records,errors,warnings};
}
export async function importTemplateFiles(files,existing=[]){
 const tables={};try{
  for(const file of files){const base=file.name.replace(/\.csv$/i,'').replace(/-MINH-HOA$/i,'');if(/MINH.HOA/i.test(file.name))throw Error('Không nhập dữ liệu minh họa vào hồ sơ thật.');const key=SIX.find(k=>k.toLowerCase()===base.toLowerCase());if(!key){if(base.toLowerCase()==='study_inventory')continue;throw Error('Tên bảng không nhận diện: '+file.name);}
   if(tables[key])throw Error('Chọn trùng bảng '+key);const parsed=parseCsv(await file.text());for(const col of TEMPLATE_COLUMNS[key])if(!parsed.headers.includes(col))throw Error('Bảng '+key+' thiếu cột '+col);tables[key]=parsed.rows;
  }
  return importTemplateTables(tables,existing);
 }catch(e){return {records:[],errors:[String(e.message||e)],warnings:[]};}
}
export function promoteSample(record,index,role){
 if(!['peak','trough'].includes(role))throw Error('Vai trò TDM không hợp lệ.');
 const s=record.sharedResearch||{},x=s.concentrations?.[index];
 if(!x||x.type!==role)throw Error('Cần xác nhận loại mẫu phù hợp.');
 record.tdm??={};
 if(has(record.tdm[role+'Time'])||has(record.tdm[role+'MgL']))throw Error('Vị trí TDM đã có mẫu. Không ghi đè; đối chiếu trước.');
 if(!has(x.time)||!has(x.valueMgL)||x.qualifier!=='quantified'||x.resultStatus!=='final'||x.timingQuality!=='actual'||!['peripheral','central_venous','systemic_arterial'].includes(x.drawSite))throw Error('Chỉ chuyển mẫu định lượng cuối, giờ thực và vị trí hệ thống đã xác minh.');
 record.tdm[role+'Time']=x.time;record.tdm[role+'MgL']=x.valueMgL;
 s[role+'Meta']={...x};delete s[role+'Meta'].time;delete s[role+'Meta'].valueMgL;delete s[role+'Meta'].type;
 s.concentrations.splice(index,1);
 s.firstPairReviewed=''; // No automatic confirmation that the selected peak/trough form a valid interval.
 return record;
}
